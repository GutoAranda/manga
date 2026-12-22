// O guardião de arquivos do Manga (web/public/sw.js): abrir o manifesto não troca a página guardada, e o app abre sem rede.
// Uso: build com projeto fictício (ver servidor-de-mentira.cjs), depois
//   npx vite preview web --outDir <pasta> --port 4881 &                   node scripts/abre-sem-rede.cjs 4881
//   npx vite preview web --outDir <pasta> --base /manga/ --port 4882 &    node scripts/abre-sem-rede.cjs 4882 /manga/
// R5-07c: navegar até manifest.webmanifest (ou icon.svg) também é "navegar"; antes, o guardião guardava o JSON no lugar da
// página e, sem rede, o app abria mostrando texto. Sem conta: a tela conferida é a de entrada. Nada sai para a internet.
// O Manga guarda o JS e o CSS na segunda carga (não na instalação, como o Real): o roteiro recarrega uma vez com rede
// antes de cortar, e informa no fim se UMA visita já bastaria.
const { chromium } = require('playwright');
const assert = require('assert');
const PORT = process.argv[2] || 4881, BASE = process.argv[3] || '/', SITE = `http://localhost:${PORT}${BASE}`;
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.route((u) => !/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(u.href), (r) => r.abort());
  const page = await ctx.newPage(); const errs = [], csp = []; page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text()); });
  let n = 0; const ok = (t) => console.log(`ok ${++n}. ${t}`);
  await page.goto(SITE); await page.waitForSelector('#lg-e');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })); });
  const sw = await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; return { scope: r.scope, caches: (await caches.keys()).filter((k) => k.startsWith('manga-')) }; });
  assert.equal(sw.scope, SITE, 'o guardião vale só para a pasta do Manga'); assert.equal(sw.caches.length, 1, `um cache do Manga: ${sw.caches}`);
  // Uma visita basta? Só informa (ver o cabeçalho).
  await ctx.setOffline(true); await page.reload().catch(() => {});
  const umaVisita = await page.waitForSelector('#lg-e', { timeout: 4000 }).then(() => true, () => false);
  await ctx.setOffline(false); await page.goto(SITE); await page.waitForSelector('#lg-e'); await page.reload(); await page.waitForSelector('#lg-e'); await page.waitForTimeout(500);
  const paginaGuardada = () => page.evaluate(async (k) => { const r = await (await caches.open(k)).match('./', { ignoreVary: true }); return r ? { tipo: r.headers.get('content-type'), inicio: (await r.text()).slice(0, 15).toLowerCase() } : null; }, sw.caches[0]);
  const antes = await paginaGuardada(); assert.ok(/^text\/html/.test(antes.tipo) && antes.inicio.startsWith('<!doctype html'), `a página guardada é HTML: ${JSON.stringify(antes)}`);
  ok(`a página guardada é a do app (${antes.tipo})`);
  for (const arq of ['manifest.webmanifest', 'icon.svg', 'icon-192.png']) {
    const r = await page.goto(`${SITE}${arq}`); assert.equal(r.status(), 200, `${arq} foi entregue`); await page.waitForTimeout(300);
    assert.deepEqual(await paginaGuardada(), antes, `navegar até ${arq} não trocou a página guardada`);
  }
  assert.match(await (await page.goto(`${SITE}manifest.webmanifest`)).text(), /"name"/);
  ok('navegar até manifest.webmanifest, icon.svg e icon-192.png: o arquivo é entregue e a página guardada continua a do app');
  // Sem rede, logo depois de abrir o manifesto: o app mostra a tela (de entrada), não texto.
  await ctx.setOffline(true);
  await page.goto(SITE).catch(() => {}); await page.waitForSelector('#lg-e', { timeout: 8000 });
  assert.equal(await page.evaluate(() => document.contentType), 'text/html'); assert.ok(await page.$('form[data-f=login] button[type=submit]'));
  ok('sem rede, depois de ter aberto o manifesto: o app abre na tela de entrada (HTML), não em texto');
  await page.goto(`${SITE}manifest.webmanifest`).catch(() => {}); await page.waitForSelector('#lg-e', { timeout: 8000 });
  ok('sem rede, o endereço do manifesto também cai na tela do app');
  assert.deepEqual(errs, [], 'sem erro de página'); assert.deepEqual(csp, [], 'a política de conteúdo não barrou nada');
  ok('nenhum erro de página e nada barrado pela política de conteúdo');
  console.log(`\n${n} conferências passaram. Pasta ${BASE}, cache ${sw.caches[0]}. Informação: com UMA visita só, o Manga ${umaVisita ? 'já abre' : 'NÃO abre'} sem rede.`);
  await browser.close();
})().catch((e) => { console.error('FALHOU', e); process.exit(1); });
