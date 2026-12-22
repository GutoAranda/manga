// Uso: npm run build && npx vite preview web --port 4881 &  depois  node scripts/caches-vizinhos.cjs 4881
// Prova que o guardião de arquivos (sw.js) do Manga, ao ativar, só apaga cache com o prefixo "manga-":
// os caches do Real e do Aranda, que dividem o mesmo endereço, sobrevivem.
const { chromium } = require('playwright');
const assert = require('assert');
const PORT = process.argv[2] || 4881, URL0 = `http://localhost:${PORT}/`;
(async () => {
  const browser = await chromium.launch(); const ctx = await browser.newContext();
  await ctx.route('**/*', (r) => (/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(r.request().url()) ? r.continue() : r.abort()));
  const page = await ctx.newPage();
  await page.goto(`${URL0}manifest.webmanifest`); // página sem o app: ainda não há guardião registrado
  await page.evaluate(async () => { for (const k of ['real-x', 'aranda-x', 'real-v3', 'treinos-v1', 'manga-velho', 'outro']) { const c = await caches.open(k); await c.put('./marca', new Response(k)); } });
  await page.goto(URL0);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
  const keys = (await page.evaluate(() => caches.keys())).sort();
  console.log('caches depois de ativar:', keys.join(', '));
  for (const k of ['real-x', 'aranda-x', 'real-v3', 'treinos-v1', 'outro']) assert.ok(keys.includes(k), `apagou o cache do vizinho: ${k}`);
  assert.equal(keys.includes('manga-velho'), false, 'não limpou a versão antiga do próprio Manga');
  assert.ok(keys.includes('manga-v1'));
  assert.equal(await page.evaluate(async () => (await (await caches.open('real-x')).match('./marca')).text()), 'real-x');
  await browser.close(); console.log('ok: real-x e aranda-x sobrevivem; manga-velho saiu; manga-v1 ficou.');
})().catch((e) => { console.error('FALHOU:', e); process.exit(1); });
