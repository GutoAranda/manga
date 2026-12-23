// PUB-5, na tela: plano, refeições, período de compras, metas à mão e medidas do corpo com DOIS aparelhos na mesma conta, com
// a saída e com a versão anterior do app no mesmo aparelho. Conta e dados FICTÍCIOS, Supabase de mentira: nada sai para a internet.
// Uso: node scripts/campos-novos.cjs [pasta para as capturas]   (monta o app, serve numa porta livre e encerra tudo no fim)
//      ANTERIOR=<pasta com o código da versão no ar> node scripts/campos-novos.cjs   (confere também a ida e a volta entre versões)
const { chromium } = require('playwright'); const assert = require('assert'); const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'); const { execSync } = require('child_process');
const { criar, contaExemplo, dia } = require('./servidor-de-mentira.cjs');
const RAIZ = path.join(__dirname, '..'), OUT = process.argv[2], ANT = process.env.ANTERIOR, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const it = (n, kcal, meal, x = {}) => ({ meal, name: n, g: 150, por: '150 g', kcal, p: 12, c: 30, f: 6, fib: 3, na: 90, ...x });
const wd = (n) => new Date(`${dia(n)}T12:00:00`).getDay();
/** A conta como a versão no ar a deixa: plano em curso, cinco refeições, compras para 28 dias, metas à mão, medidas. */
function semear(srv) {
  contaExemplo(srv); const m = srv.manga['u-a'], sem = {};
  for (let i = 0; i < 7; i++) sem[i] = [it('Iogurte imaginário com aveia', 310, 'cafe'), it('Arroz, feijão e frango fictícios', 620, 'almoco'), it('Sopa de mentira', 280, 'm-ceia')];
  m.set('profile', { ...m.get('profile'), t: { kcal: 1900, p: 120, c: 200, f: 60, fib: 27, water: 2250, base: 2000, floored: false }, manual: true });
  m.set('kitchen', { recipes: [], stock: [], products: [], corpo: 1, fdel: [11], rt: { cook: [0], shop: [6], av: { prep: true }, buy: 28 }, plano: { id: 'pl1', start: dia(-7), weeks: 8, sem, cooked: false },
    meals: [{ id: 'cafe', name: 'Café da manhã', time: '07:30', short: 'Café' }, { id: 'almoco', name: 'Almoço', time: '12:30' }, { id: 'lanche', name: 'Lanches', time: '16:00', short: 'Lanche' }, { id: 'jantar', name: 'Jantar', time: '19:30' }, { id: 'm-ceia', name: 'Ceia', time: '22:00' }] });
  m.set(`d-${dia(0)}`, { entries: [it('Iogurte imaginário com aveia', 310, 'cafe', { id: 'e1' })], plan: sem[wd(0)].slice(1).map((e, i) => ({ ...e, id: `t${dia(0).replace(/-/g, '')}-${i + 1}` })), water: 750, pm: 'pl1' });
  const c = srv.corpo['u-a']; [[-28, 71.2, 86], [-14, 70.6, 85], [-3, 70.1, 84.5]].forEach(([n, w, cm]) => { const date = dia(n); c.measurements.set(date, { user_id: 'u-a', date, weight_kg: w, body_fat: 22, waist_cm: cm }); c.day_extras.set(date, { user_id: 'u-a', date, data: { signals: ['sono'], body: { chest_cm: 98 } } }); });
  m.set('weights', { log: Object.fromEntries([...c.measurements.values()].map((r) => [r.date, r.weight_kg])) });
}
(async () => {
  const pastas = [], montar = (raiz) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'manga-campos-')); pastas.push(d); execSync(`npx vite build web --outDir ${d} --emptyOutDir`, { cwd: raiz, stdio: 'pipe', env: { ...process.env, VITE_SUPABASE_URL: 'https://projeto-ficticio.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'chave-ficticia' } }); return d; };
  const nova = montar(RAIZ), velha = ANT ? montar(ANT) : null; let dist = nova, falhas = 0;
  const web = http.createServer((req, res) => { const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); let a = path.join(dist, rel === '/' ? 'index.html' : rel); if (!a.startsWith(dist) || !fs.existsSync(a) || fs.statSync(a).isDirectory()) a = path.join(dist, 'index.html'); res.writeHead(200, { 'content-type': TIPOS[path.extname(a)] || 'application/octet-stream' }); fs.createReadStream(a).pipe(res); });
  await new Promise((r) => web.listen(0, '127.0.0.1', r)); const SITE = `http://localhost:${web.address().port}/`, b = await chromium.launch(), erros = [];
  const aparelho = async (srv, o = {}) => { const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, ...o }); await ctx.route('**/*', srv.handler); const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => erros.push(String(e))); await p.goto(SITE); await entrar(p); return p; };
  const entrar = async (p, conta = 'a') => { await p.waitForSelector('#lg-e'); await p.fill('#lg-e', `${conta}@exemplo.test`); await p.fill('#lg-p', 'x'); await p.click('.login button[type=submit]'); await p.waitForSelector('#nav button'); await sleep(1300); };
  const ir = async (p, v) => { await p.evaluate((x) => { location.hash = x; }, v); await sleep(250); }, tela = (p) => p.innerText('#scroll'), volta = async (p) => { await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(900); };
  const pesar = async (p, kg) => { await ir(p, 'voce'); await p.fill('#w-new', kg); await p.press('#w-new', 'Enter'); await sleep(1100); }, chaves = (p) => p.evaluate(() => Object.keys(localStorage).filter((k) => /^manga:(v1|pend|corpo)/.test(k)).sort());
  const cair = async (p) => { await p.evaluate(() => localStorage.removeItem(Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)))); await p.reload(); await p.waitForSelector('#lg-e'); await sleep(300); };
  const caso = async (nome, fn) => { const srv = criar(); semear(srv); dist = nova; try { await fn(srv, srv.manga['u-a'], srv.corpo['u-a'].measurements); assert.deepEqual(erros.splice(0), []); assert.deepEqual(srv.semTrava.filter((x) => x !== 'GET manga_docs ?select=id%2Cdata'), []); /* essa leitura sem o dono é da versão no ar */ if (!/no ar/.test(nome)) assert.deepEqual(srv.semTrava, []); assert.deepEqual(srv.escritasNoReal, []); assert.deepEqual(srv.paraFora, []); console.log(`ok      ${nome}`); } catch (e) { falhas++; erros.length = 0; console.log(`FALHOU  ${nome}\n        ${String(e.message || e).slice(0, 700)}`); } for (const c of b.contexts()) await c.close(); };
  const intactos = (m, antes) => { const k = m.get('kitchen'); for (const f of ['meals', 'plano', 'fdel', 'corpo']) assert.deepEqual(k[f], antes[f], f); assert.equal(m.get('profile').manual, true); assert.equal(m.get('profile').t.kcal, 1900); };
  const H = `d-${dia(0)}`;
  try {
    await caso('abrir, olhar todas as telas e fechar não muda nenhum campo novo na conta', async (srv, m) => {
      const antes = structuredClone(m.get('kitchen')), d = structuredClone(m.get(H)), p = await aparelho(srv); for (const v of ['hoje', 'semana', 'cozinha', 'compras', 'voce', 'ajustes']) await ir(p, v);
      await ir(p, 'hoje'); assert.match(await tela(p), /Ceia/); assert.match(await tela(p), /1\.900/); await sleep(700); intactos(m, antes); assert.deepEqual(m.get('kitchen'), antes); assert.deepEqual(m.get(H), d);
    });
    await caso('dois aparelhos: um come do plano, o outro bebe água e muda as compras; nada some, dobra nem volta', async (srv, m) => {
      const antes = structuredClone(m.get('kitchen')), A = await aparelho(srv), B = await aparelho(srv);
      await A.click(`[data-a=ate][data-id="${m.get(H).plan[0].id}"]`); await sleep(900); await B.click('[data-a=water][data-n="250"]'); await sleep(900);
      await A.evaluate(() => { const e = document.createElement('button'); e.dataset.a = 'buyn'; e.dataset.n = '14'; document.querySelector('#scroll').append(e); e.click(); }); await sleep(900);
      await B.evaluate(() => { const e = document.createElement('button'); e.dataset.a = 'rt'; e.dataset.t = 'cook'; e.dataset.i = '3'; document.querySelector('#scroll').append(e); e.click(); }); await sleep(1100);
      const d = m.get(H); assert.deepEqual([d.entries.length, d.plan.length, d.water, d.pm], [2, 1, 1000, 'pl1']); const rt = m.get('kitchen').rt; assert.deepEqual([rt.buy, [...rt.cook].sort()], [14, [0, 3]]); intactos(m, antes);
      await volta(A); await volta(B); await ir(A, 'hoje'); await ir(B, 'hoje'); assert.equal(await tela(A), await tela(B), 'as duas telas de Hoje ficam iguais');
    });
    await caso('dois aparelhos, um sem rede: o peso anotado sobe depois e o do outro fica', async (srv, m, med) => {
      const A = await aparelho(srv), B = await aparelho(srv); srv.semRede = true; await pesar(A, '69,8'); assert.equal(med.has(dia(0)), false); srv.semRede = false; med.set(dia(-1), { user_id: 'u-a', date: dia(-1), weight_kg: 70.2 });
      await A.reload(); await A.waitForSelector('#nav button'); await sleep(1800); assert.equal(med.get(dia(0)).weight_kg, 69.8); const log = m.get('weights').log; assert.deepEqual([log[dia(0)], log[dia(-1)], Object.keys(log).length], [69.8, 70.2, 5]);
      await B.reload(); await B.waitForSelector('#nav button'); await sleep(1300); await ir(B, 'voce'); assert.equal(await B.inputValue('#w-new'), '69,8');
    });
    await caso('sair com medida por enviar: avisa; saindo mesmo assim, nada do corpo fica no aparelho', async (srv, m, med) => {
      const p = await aparelho(srv); srv.semRede = true; await pesar(p, '69,8'); await ir(p, 'ajustes'); await p.click('[data-a=logout]'); await p.waitForSelector('[data-a=logoutgo]'); await p.click('[data-a=logoutgo]'); await p.waitForSelector('#lg-e'); await sleep(900);
      assert.deepEqual(await chaves(p), []); srv.semRede = false; await entrar(p); assert.equal(med.has(dia(0)), false);
    });
    await caso('a sessão cai com medida por enviar: só ela espera; a mesma conta volta e ela sobe', async (srv, m, med) => {
      const p = await aparelho(srv); srv.semRede = true; await pesar(p, '69,8'); await cair(p); const g = await p.evaluate(() => JSON.stringify(localStorage)); assert.doesNotMatch(g, /waist_cm|Iogurte|"plano"/, 'o que a conta já tem não fica'); assert.ok(await p.$('#lg-wait')); srv.semRede = false; await entrar(p); assert.equal(med.get(dia(0)).weight_kg, 69.8);
    });
    await caso('a sessão cai com medida por enviar e entra OUTRA conta: a medida não vai para ela', async (srv) => {
      const p = await aparelho(srv); srv.semRede = true; await pesar(p, '69,8'); await cair(p); srv.semRede = false; await entrar(p, 'b'); await sleep(600); assert.equal(srv.corpo['u-b'].measurements.size, 0); assert.doesNotMatch(await p.evaluate(() => JSON.stringify(localStorage)), /69\.8/); await ir(p, 'voce'); assert.equal(await p.inputValue('#w-new'), '');
    });
    await caso('foto do corpo chega à conta, com a política de segurança da página ligada', async (srv, m, med) => {
      const p = await aparelho(srv); await ir(p, 'voce'); await p.click('[data-a=corpo]'); for (let i = 0; i < 20 && !(await p.$('input[data-bp]')); i++) await p.click('#b-next, [data-a=bnext]');
      const png = Buffer.from(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 40; c.getContext('2d').fillRect(0, 0, 40, 40); return c.toDataURL('image/png').split(',')[1]; }), 'base64');
      await p.setInputFiles('input[data-bp]', { name: 'ficticia.png', mimeType: 'image/png', buffer: png }); await sleep(400); for (let i = 0; i < 6 && !(await p.$('[data-a=bsave]')); i++) await p.click('[data-a=bnext]'); await p.click('[data-a=bsave]'); await sleep(2500);
      assert.equal(srv.fotos['u-a'].size, 1, 'uma foto na conta'); const [f] = [...srv.fotos['u-a'].values()]; assert.ok(f.includes(Buffer.from([255, 216, 255])), 'é um JPEG');
    });
    if (velha) await caso('versão no ar e esta, no mesmo aparelho, ida e volta: o que uma grava a outra lê, sem perda', async (srv, m, med) => {
      dist = velha; const p = await aparelho(srv), antes = structuredClone(m.get('kitchen')); await p.click('[data-a=water][data-n="250"]'); await pesar(p, '69,8'); await sleep(600);
      dist = nova; await p.reload(); await p.waitForSelector('#nav button'); await sleep(1500); await ir(p, 'hoje'); assert.match(await tela(p), /Ceia/); assert.match(await tela(p), /1\.900/); await p.click(`[data-a=ate][data-id="${m.get(H).plan[0].id}"]`); await ir(p, 'voce'); assert.equal(await p.inputValue('#w-new'), '69,8'); await sleep(900); intactos(m, antes); assert.equal(m.get(H).water, 1000);
      dist = velha; await p.reload(); await p.waitForSelector('#nav button'); await sleep(1500); await ir(p, 'hoje'); const t = await tela(p); assert.match(t, /Ceia/); assert.match(t, /1\.900/); await p.click('[data-a=water][data-n="250"]'); await sleep(900); intactos(m, antes); const d = m.get(H); assert.deepEqual([d.water, d.entries.length, d.plan.length, d.pm], [1250, 2, 1, 'pl1']); assert.equal(med.get(dia(0)).weight_kg, 69.8); assert.equal(Object.keys(m.get('weights').log).length, 4);
    });
    if (velha) await caso('medida que a versão no ar deixou sem enviar neste aparelho sobe por esta', async (srv, m, med) => {
      dist = velha; const p = await aparelho(srv); srv.semRede = true; await pesar(p, '69,8'); dist = nova; srv.semRede = false; await p.reload(); await p.waitForSelector('#nav button'); await sleep(1800); assert.equal(med.get(dia(0))?.weight_kg, 69.8); assert.equal(m.get('weights').log[dia(0)], 69.8);
    });
    if (OUT) { fs.mkdirSync(OUT, { recursive: true });
      for (const [q, d] of [['depois', nova], ['antes', velha]]) if (d) for (const [w, h] of [[390, 844], [820, 1180], [1280, 800]]) for (const tema of ['claro', 'escuro']) {
        dist = d; const srv = criar(); semear(srv); const p = await aparelho(srv, { viewport: { width: w, height: h }, colorScheme: tema === 'escuro' ? 'dark' : 'light' });
        const foto = async (n) => { await p.evaluate(() => document.fonts.ready); await sleep(300); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${n} ${w}: rola para o lado`); await p.screenshot({ path: path.join(OUT, `${n}-${w}-${tema}-${q}.png`) }); };
        for (const [n, v] of [['hoje', 'hoje'], ['plano', 'semana'], ['corpo', 'voce']]) { await ir(p, v); await foto(n); }
        srv.semRede = true; await pesar(p, '69,8'); await ir(p, 'ajustes'); if (q === 'depois') await p.click('[data-a=logout]').then(() => p.waitForSelector('[data-a=logoutgo]', { timeout: 15000 })); await foto('saida'); await p.context().close();
      } assert.deepEqual(erros, []); console.log(`capturas em ${OUT}`); }
  } finally { await b.close(); web.close(); web.closeAllConnections?.(); pastas.forEach((d) => fs.rmSync(d, { recursive: true, force: true })); }
  console.log(falhas ? `\n${falhas} caso(s) falharam` : '\ntodos os casos passaram'); process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error('FALHOU', e); process.exit(1); });
