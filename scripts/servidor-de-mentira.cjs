// Supabase de mentira, em memória, para os roteiros de conferência (nenhuma requisição sai para a internet).
// Contas e dados são fictícios. Uso: const srv = criar(); await ctx.route('**/*', srv.handler);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const CONTAS = { 'a@exemplo.test': 'u-a', 'b@exemplo.test': 'u-b' };
const sessao = (uid) => ({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: `r-${uid}`, user: { id: uid, aud: 'authenticated', role: 'authenticated', email: Object.keys(CONTAS).find((e) => CONTAS[e] === uid) } });
const quem = (req) => { try { return JSON.parse(Buffer.from((req.headers().authorization || '').split('.')[1], 'base64url').toString()).sub; } catch (e) { return null; } };

const versoes = new WeakMap(); let passo = 0; // tabela -> Map(id -> { data, em })
const versao = (t, k) => { if (!versoes.has(t)) versoes.set(t, new Map()); const v = versoes.get(t), data = t.get(k), tem = v.get(k); if (tem && tem.data === data) return tem.em; const em = `2026-01-01T00:00:00.${String(++passo).padStart(6, '0')}+00:00`; v.set(k, { data, em }); return em; };
function criar() {
  const srv = {
    manga: { 'u-a': new Map(), 'u-b': new Map() }, // manga_docs de cada conta: id -> data
    real: { 'u-a': new Map(), 'u-b': new Map() }, // real_docs de cada conta (o Manga só lê)
    corpo: { 'u-a': { measurements: new Map(), day_extras: new Map() }, 'u-b': { measurements: new Map(), day_extras: new Map() } }, // medidas do corpo, as mesmas do Aranda: data -> linha
    fotos: { 'u-a': new Map(), 'u-b': new Map() }, // fotos do corpo: nome -> arquivo
    semRede: false, // gravação em manga_docs falha como rede caída
    realFora: false, // a leitura de real_docs falha (tabela ausente)
    semTrava: [], // consultas que chegaram sem user_id = dono da sessão
    escritasNoReal: [], // qualquer coisa que não seja GET em real_docs
    paraFora: [], // pedidos a outros endereços
    saidas: [], // pedidos de saída (a consulta diz o alcance: scope=local)
    gravacoes: [], // ids gravados ou apagados em manga_docs, na ordem
  };
  srv.handler = async (route) => {
    const req = route.request(), url = new URL(req.url());
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (url.pathname.startsWith('/auth/v1/token')) { const b = req.postDataJSON() || {}; const uid = CONTAS[b.email] || String(b.refresh_token || '').slice(2); return srv.manga[uid] ? json(200, sessao(uid)) : json(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'x' }); }
    if (url.pathname.startsWith('/auth/v1/logout')) srv.saidas.push(url.search);
    if (url.pathname.startsWith('/auth/v1/logout')) return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' }, body: '' });
    const uid = quem(req);
    if (url.pathname.startsWith('/auth/v1/')) return json(200, sessao(uid).user);
    if (!srv.manga[uid]) return json(401, { message: 'sem sessão' });
    const q = url.searchParams, eq = (k) => ((q.get(k) || '').startsWith('eq.') ? q.get(k).slice(3) : null), id = eq('id');
    if (url.pathname === '/rest/v1/real_docs') {
      if (req.method() !== 'GET') { srv.escritasNoReal.push(`${req.method()} ${url.search}`); return json(403, { message: 'só leitura' }); }
      if (srv.realFora) return json(404, { code: '42P01', message: 'relation "real_docs" does not exist' });
      if (eq('user_id') !== uid) srv.semTrava.push(`GET real_docs ${url.search}`);
      const rows = [...srv.real[uid].entries()].filter(([k]) => !id || k === id).map(([k, data]) => ({ id: k, data }));
      return (req.headers().accept || '').includes('vnd.pgrst.object') ? (rows.length === 1 ? json(200, rows[0]) : json(406, { code: 'PGRST116', message: 'sem linha' })) : json(200, rows);
    }
    const tab = /^\/rest\/v1\/(measurements|day_extras|user_settings)$/.exec(url.pathname)?.[1];
    if (tab) { // como o banco: cada conta só enxerga as próprias linhas
      const um = (req.headers().accept || '').includes('vnd.pgrst.object'), linhas = tab === 'user_settings' ? [] : srv.corpo[uid][tab], date = eq('date');
      if (req.method() === 'GET') { const l = [...linhas.values()].filter((x) => !date || x.date === date).sort((a, b) => (a.date < b.date ? -1 : 1)); return um ? (l.length === 1 ? json(200, l[0]) : json(406, { code: 'PGRST116', message: 'sem linha', details: 'The result contains 0 rows' })) : json(200, l); }
      if (srv.semRede) return route.abort('internetdisconnected');
      if (req.method() === 'POST') { const b = req.postDataJSON(); if (b.user_id !== uid) { srv.semTrava.push(`POST ${tab} com user_id ${b.user_id}`); return json(403, { message: 'sem acesso' }); } linhas.set(b.date, { ...linhas.get(b.date), ...b }); srv.gravacoes.push(`${uid}:${tab}:${b.date}`); return json(201, []); }
      if (req.method() === 'DELETE') { linhas.delete(date); srv.gravacoes.push(`${uid}:-${tab}:${date}`); return json(200, []); }
    }
    if (url.pathname.startsWith('/storage/v1/object/')) {
      if (srv.semRede) return route.abort('internetdisconnected');
      const f = srv.fotos[uid], nome = decodeURIComponent(url.pathname.split('/').pop());
      if (url.pathname.includes('/object/list/')) return json(200, [...f.keys()].map((name) => ({ name, id: name })));
      if (req.method() === 'POST' || req.method() === 'PUT') { f.set(nome, req.postDataBuffer()); return json(200, { Key: nome, Id: nome }); }
      if (req.method() === 'DELETE') { (req.postDataJSON()?.prefixes || []).forEach((p) => f.delete(p.split('/').pop())); return json(200, []); }
      return f.has(nome) ? route.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: Buffer.from(f.get(nome)) }) : json(404, { message: 'x' });
    }
    if (url.pathname !== '/rest/v1/manga_docs') { srv.paraFora.push(`${req.method()} ${url.href}`); return route.abort(); }
    const table = srv.manga[uid];
    // Como o PostgREST: `updated_at` por linha (muda a cada gravação, também quando o roteiro mexe direto na conta) e gravação condicional.
    const linha = (k) => ({ id: k, data: table.get(k), updated_at: versao(table, k) }), visto = eq('updated_at'), casa = () => table.has(id) && (!visto || versao(table, id) === visto);
    const carimba = (k, data, quando) => { versao(table, k); table.set(k, data); versoes.get(table).set(k, { data, em: String(quando || new Date().toISOString()).replace('Z', '+00:00') }); };
    if (req.method() === 'GET') { if (eq('user_id') !== uid) srv.semTrava.push(`GET manga_docs ${url.search}`); return json(200, [...table.keys()].filter((k) => !id || k === id).map(linha)); }
    if (srv.semRede) return route.abort('internetdisconnected');
    if (req.method() === 'POST') { const b = req.postDataJSON(); if (b.user_id !== uid) srv.semTrava.push(`POST ${b.id} com user_id ${b.user_id}`); if (table.has(b.id) && !(req.headers().prefer || '').includes('merge-duplicates')) return json(409, { code: '23505', message: 'duplicate key' }); carimba(b.id, b.data, b.updated_at); srv.gravacoes.push(`${uid}:${b.id}`); return json(201, []); }
    if (req.method() === 'PATCH') { if (eq('user_id') !== uid) srv.semTrava.push(`PATCH manga_docs ${url.search}`); if (!casa()) return json(200, []); const b = req.postDataJSON(); carimba(id, b.data, b.updated_at); srv.gravacoes.push(`${uid}:${id}`); return json(200, [{ id }]); }
    if (req.method() === 'DELETE') { if (eq('user_id') !== uid) srv.semTrava.push(`DELETE manga_docs ${url.search}`); if (!casa()) return json(200, []); table.delete(id); srv.gravacoes.push(`${uid}:-${id}`); return json(200, [{ id }]); }
    return route.abort();
  };
  return srv;
}

/** Datas no fuso do aparelho, como o app. */
const pad = (n) => String(n).padStart(2, '0');
const dia = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

/** Conta A fictícia: metas, uma ida ao mercado de hoje já toda comprada e outra daqui a 3 dias, com reserva no Real. */
function contaExemplo(srv, uid = 'u-a') {
  const hoje = dia(0), depois = dia(3);
  srv.manga[uid].set('profile', { started: true, sex: 'f', age: 30, h: 165, w: 65, act: 1.375, goal: 0, tdee: null, t: { kcal: 2000, p: 104, c: 261, f: 60, fib: 28, water: 2250, base: 2000, floored: false } });
  srv.manga[uid].set('shop', { items: [
    { id: 's1', name: 'Arroz fictício', qty: '1 kg', cat: 'm', done: true, src: 'plano', when: hoje },
    { id: 's2', name: 'Feijão inventado', qty: '500 g', cat: 'm', done: true, src: 'plano', when: hoje },
    { id: 's3', name: 'Banana de exemplo', qty: '6 un (420 g)', cat: 'h', done: true, src: 'plano', when: hoje },
    { id: 's4', name: 'Frango de mentira', qty: '1,2 kg', cat: 'a', done: false, src: 'plano', when: depois },
    { id: 's5', name: 'Brócolis de teste', qty: '640 g', cat: 'h', done: false, src: 'plano', when: depois },
    { id: 's6', name: 'Iogurte imaginário', qty: '680 g', cat: 'l', done: true, src: 'plano', when: depois },
    { id: 's7', name: 'Papel-toalha', qty: '', cat: 'o', done: false, src: 'manual' },
  ] });
  srv.real[uid].set('plan', { items: [
    { id: 'p1', src: 'manga', ref: hoje, name: 'Ida ao mercado', d: hoje, v: 260, g: 'mercado', n: 3, done: true },
    { id: 'p2', src: 'manga', ref: depois, name: 'Ida ao mercado', d: depois, v: 310.5, g: 'mercado', n: 3, done: false },
    { id: 'p3', src: 'livre', name: 'Presente fictício', d: depois, v: 80, g: 'lazer' },
  ] });
  return { hoje, depois };
}

module.exports = { criar, contaExemplo, dia, CONTAS };
