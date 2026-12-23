// Rodada 5 (ordem R5-07): regras levadas do Real para o Manga. Dados fictícios.
// O app.js depende do navegador e não roda em teste de unidade: aqui a regra é travada no texto dele; o comportamento
// na tela é conferido pelos roteiros de scripts/ (enderecos-estranhos.cjs, troca-de-conta.cjs, abre-sem-rede.cjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');

test('R5-07a: nome de tela e de ação que vem de fora só vale se for chave própria do mapa', () => {
  // Os quatro nomes que todo objeto tem. Antes, VIEWS['constructor'] era "verdadeiro" e a tela desenhava "[object Object]".
  const VIEWS = { hoje: 1, semana: 1, cozinha: 1, compras: 1, voce: 1, ajustes: 1 };
  const isView = new Function('VIEWS', `${/const isView=[^;]+;/.exec(app)[0]} return isView;`)(VIEWS);
  for (const v of ['constructor', '__proto__', 'valueOf', 'toString', 'hasOwnProperty', '', 'Hoje', undefined, null, 5]) assert.equal(isView(v), false, String(v));
  for (const v of Object.keys(VIEWS)) assert.equal(isView(v), true, v);
  // Nenhuma leitura de VIEWS ou ACT com chave de fora escapa da conferência.
  const leituras = [...app.matchAll(/\b(VIEWS|ACT)\[([^\]]+)\]/g)].map((m) => ({ mapa: m[1], chave: m[2], antes: app.slice(Math.max(0, m.index - 60), m.index) }));
  assert.ok(leituras.length >= 2, 'achou as leituras');
  for (const l of leituras) assert.ok(new RegExp(`(isView\\(${l.chave.replace(/[.$]/g, '\\$&')}\\)\\?|Object\\.hasOwn\\(${l.mapa},${l.chave.replace(/[.$]/g, '\\$&')}\\)\\?)$`).test(l.antes), `${l.mapa}[${l.chave}] sem conferir a chave própria`);
  // Tabelas de alimentos lidas com nome ou número que vem dos dados (receita, resposta da identificação de foto).
  assert.match(app, /Object\.hasOwn\(FM,n\)\?FM\[n\]/); assert.match(app, /Object\.hasOwn\(FID,i\.taco_id\)\?FID\[i\.taco_id\]/);
  // Mapas montados com chave vinda dos dados (id de receita, nome de alimento) nascem sem protótipo.
  for (const nome of ['have', 'm', 'buy', 'gel', 'seen', 'src', 'ref']) assert.match(app, new RegExp(`\\b${nome}=Object\\.create\\(null\\)`), nome);
});

test('R5-07c: o guardião de arquivos só guarda como página a resposta que é HTML', async () => {
  // Roda o sw.js de verdade com um navegador de mentira: Cache Storage em memória e uma rede que responde o que o teste manda.
  const vm = await import('node:vm');
  const guardado = new Map(), ouvintes = {}, rede = new Map();
  const cache = { put: async (k, r) => { guardado.set(typeof k === 'string' ? k : k.url, r); }, match: async (k) => guardado.get(typeof k === 'string' ? k : k.url)?.clone(), addAll: async () => {} };
  const resp = (tipo, corpo, status = 200) => new Response(corpo, { status, headers: tipo ? { 'content-type': tipo } : {} });
  const self = { location: { origin: 'https://site.exemplo' }, registration: { scope: 'https://site.exemplo/manga/' }, skipWaiting() {}, clients: { claim: async () => {} }, addEventListener: (t, fn) => { ouvintes[t] = fn; } };
  vm.runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), { self, caches: { open: async () => cache, keys: async () => [], delete: async () => true, match: async () => undefined }, fetch: async (req) => { const r = rede.get(typeof req === 'string' ? req : req.url); if (!r) throw new Error('sem rede'); return r(); }, URL, Response, Promise, setTimeout, Error, Set, RegExp });
  const navegar = async (url) => { let saida; ouvintes.fetch({ request: { url, method: 'GET', mode: 'navigate' }, respondWith: (p) => { saida = p; } }); const r = await saida; await new Promise((ok) => setTimeout(ok, 5)); return r; };
  const texto = async () => (guardado.get('./') ? guardado.get('./').clone().text() : null);
  const PAGINA = '<!doctype html><title>Manga</title>';

  rede.set('https://site.exemplo/manga/', () => resp('text/html; charset=utf-8', PAGINA));
  rede.set('https://site.exemplo/manga/manifest.webmanifest', () => resp('application/manifest+json', '{"name":"Manga"}'));
  rede.set('https://site.exemplo/manga/icon.svg', () => resp('image/svg+xml', '<svg/>'));
  rede.set('https://site.exemplo/manga/sem-tipo', () => resp('', 'bytes'));
  rede.set('https://site.exemplo/manga/falta', () => resp('text/html', '<h1>404</h1>', 404));

  assert.equal(await (await navegar('https://site.exemplo/manga/')).text(), PAGINA);
  assert.equal(await texto(), PAGINA, 'a página HTML é guardada');
  // Abrir o manifesto, um ícone ou um arquivo sem tipo como se fosse página: a resposta segue para quem pediu, mas NÃO
  // toma o lugar da página guardada (antes tomava, e o app abria sem rede mostrando o JSON do manifesto).
  for (const [u, corpo] of [['manifest.webmanifest', '{"name":"Manga"}'], ['icon.svg', '<svg/>'], ['sem-tipo', 'bytes'], ['falta', '<h1>404</h1>']]) {
    assert.equal(await (await navegar(`https://site.exemplo/manga/${u}`)).text(), corpo, u);
    assert.equal(await texto(), PAGINA, `${u} não trocou a página guardada`);
  }
  // Sem rede, qualquer navegação dentro da pasta recebe a página guardada, que continua sendo a do app.
  rede.clear();
  for (const u of ['', '#constructor', 'manifest.webmanifest']) assert.equal(await (await navegar(`https://site.exemplo/manga/${u}`)).text(), PAGINA, `sem rede: ${u || 'raiz'}`);
  // Fora da pasta do Manga (Real, Aranda), o guardião não responde.
  let respondeu = false; ouvintes.fetch({ request: { url: 'https://site.exemplo/real/', method: 'GET', mode: 'navigate' }, respondWith: () => { respondeu = true; } });
  assert.equal(respondeu, false);
});

// R5-07d (achado do Léo, perda de dado de saúde): alteração feita antes de a conta responder, num documento que o aparelho
// não tinha inteiro (cópia enxuta ou aparelho sem cópia), é somada ao documento da conta, não gravada por cima.
// De ponta a ponta: entregas/rodada-5/seguranca-privacidade/R5-07-manga-conta-lenta.cjs do Real, com e sem PRIMEIRO=1.
test('R5-07d: mergeLate soma o que foi registrado antes de a conta responder; nada da conta se perde', async () => {
  const { mergeLate, readCopy } = await import('./docs.js');
  // Pesos: a conta tem 10, a pessoa registrou 1 (o de hoje). Ficam 11. Antes sobrava 1.
  const log = {}; for (let i = 1; i <= 10; i++) log[`2026-10-${String(i).padStart(2, '0')}`] = 70 + i / 10;
  const w = mergeLate('weights', { log }, { log: { '2026-12-22': 71.5 } });
  assert.equal(Object.keys(w.log).length, 11); assert.equal(w.log['2026-12-22'], 71.5); assert.equal(w.log['2026-10-03'], 70.3);
  assert.equal(mergeLate('weights', { log }, { log: { '2026-10-03': 69 } }).log['2026-10-03'], 69, 'mesmo dia: vale o do aparelho');
  // Compras: 7 na conta, 1 nova. Ficam 8. Item com o mesmo id: vale o do aparelho, sem duplicar.
  const items = Array.from({ length: 7 }, (_, i) => ({ id: `i${i}`, name: `Item fictício ${i}`, done: false }));
  const sh = mergeLate('shop', { items }, { items: [{ id: 'novo', name: 'Item novo fictício', done: false }] });
  assert.equal(sh.items.length, 8); assert.deepEqual(sh.items.map((i) => i.id), ['i0', 'i1', 'i2', 'i3', 'i4', 'i5', 'i6', 'novo']);
  assert.equal(mergeLate('shop', { items }, { items: [{ id: 'i2', name: 'Item fictício 2', done: true }] }).items.length, 7);
  assert.equal(mergeLate('shop', { items }, { items: [{ id: 'i2', name: 'Item fictício 2', done: true }] }).items.find((i) => i.id === 'i2').done, true);
  // Cozinha: 2 receitas viram 3 (caso 4 do Léo). Metas: sair do dia de exemplo não volta as metas ao padrão (caso 2).
  const kit = { recipes: [{ id: 'r1' }, { id: 'r2' }], stock: [{ id: 's1' }], products: [] };
  const k = mergeLate('kitchen', kit, { recipes: [{ id: 'r3' }], stock: [], products: [{ id: 'p1' }] });
  assert.deepEqual([k.recipes.length, k.stock.length, k.products.length], [3, 1, 1]);
  assert.deepEqual(mergeLate('profile', { started: true, t: { kcal: 2000 }, sex: 'f' }, { started: true }), { started: true, t: { kcal: 2000 }, sex: 'f' });
  assert.equal(mergeLate('profile', { started: true, t: { kcal: 2000 } }, { started: true, t: { kcal: 1800 } }).t.kcal, 1800, '"Calcular as minhas" feito antes de a conta responder vale');
  // Dia: refeições e plano juntados por id; a água do aparelho vale se houver.
  const d = mergeLate('d-2026-12-22', { entries: [{ id: 'a' }], plan: [{ id: 'p' }], water: 500 }, { entries: [{ id: 'b' }], plan: [], water: 0 });
  assert.deepEqual([d.entries.map((e) => e.id), d.plan.length, d.water], [['a', 'b'], 1, 500]);
  assert.equal(mergeLate('d-2026-12-22', { entries: [], plan: [], water: 500 }, { entries: [], plan: [], water: 750 }).water, 750);
  // Invariante: nenhum id da conta some, para qualquer coisa que venha do aparelho.
  for (const local of [{ items: [] }, { items: null }, { items: 'x' }, {}, { items: [null, 7, 'x', { name: 'sem id' }, { name: 'sem id 2' }] }]) {
    const r = mergeLate('shop', { items }, local); for (const i of items) assert.ok(r.items.some((x) => x.id === i.id), JSON.stringify(local));
  }
  assert.equal(mergeLate('shop', { items }, { items: [{ name: 'sem id' }, { name: 'sem id 2' }] }).items.length, 9, 'item sem id não engole outro');
  // Bordas e entrada hostil: aparelho sem nada devolve a conta (não apaga); conta sem nada devolve o aparelho; não altera as entradas.
  for (const lixo of [null, undefined, 7, 'x', []]) { assert.deepEqual(mergeLate('weights', { log }, lixo), { log }); assert.deepEqual(mergeLate('shop', lixo, { items: [] }), { items: [] }); }
  assert.equal(mergeLate('profile', null, null), null); assert.equal(mergeLate('weights', [], 'x'), null);
  assert.deepEqual(mergeLate('weights', { log: 'x' }, { log: null }), { log: {} });
  const sujo = mergeLate('weights', { log: JSON.parse('{"__proto__":{"x":1},"2026-10-01":70}') }, { log: { '2026-12-22': 71 } });
  assert.equal(({}).x, undefined, 'chave __proto__ vinda da conta não contamina'); assert.equal(sujo.log['2026-12-22'], 71);
  assert.equal(Object.keys(log).length, 10); assert.equal(items.length, 7);
  // A cópia lida diz se era enxuta (wait): é o que decide quais documentos a memória tem inteiros.
  assert.equal(readCopy(JSON.stringify({ uid: 'u-a', pend: [], profile: null, days: {}, weights: {} }), 'u-a').wait, false);
  assert.equal(readCopy(JSON.stringify({ uid: 'u-a', pend: ['d-2026-12-22'], wait: 1, at: Date.now(), days: { '2026-12-22': { entries: [], plan: [], water: 250 } } }), 'u-a').wait, true);
});
test('R5-07d: o app (app.js) soma o documento que abriu vazio em vez de gravar por cima, e só o que não veio inteiro do aparelho', () => {
  assert.match(app, /if\(WHOLE!=='all'&&!WHOLE\.has\(t\)&&t!=='avisos'\)b=mergeLate\(t,body\(t\),b\)/);
  assert.match(app, /WHOLE=r\.wait\?new Set\(r\.pend\):'all'/, 'cópia inteira: tudo; cópia enxuta: só os pendentes');
  assert.match(app, /function loadLocal\(uid\)\{WHOLE=new Set\(\)/, 'aparelho sem cópia: nada');
  assert.match(app, /touched\.clear\(\);WHOLE='all'/, 'depois que a conta responde, a memória tem tudo');
});
