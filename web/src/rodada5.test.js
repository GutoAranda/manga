// Rodada 5 (ordem R5-07): regras levadas do Real para o Manga. Dados fictícios.
// O app.js depende do navegador e não roda em teste de unidade: aqui a regra é travada no texto dele; o comportamento
// na tela é conferido pelos roteiros de scripts/ (enderecos-estranhos.cjs, troca-de-conta.cjs, abre-sem-rede.cjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');

test('R5-07a: nome de tela e de ação que vem de fora só vale se for chave própria do mapa', () => {
  // Os quatro nomes que todo objeto tem. Antes, VIEWS['constructor'] era "verdadeiro" e a tela desenhava "[object Object]".
  const VIEWS = { hoje: 1, semana: 1, cozinha: 1, compras: 1, voce: 1 };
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
  for (const nome of ['trips', 'have', 'm', 'buy', 'gel', 'seen']) assert.match(app, new RegExp(`\\b${nome}=Object\\.create\\(null\\)`), nome);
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
