// Capturas das telas Compras e Ajustes com conta fictícia e Supabase de mentira (nenhum dado real, nada sai para a internet).
// Uso: npm run build && npx vite preview web --port 4881 &  depois  node scripts/capturar.cjs 4881 depois [pasta]
// Três tamanhos (celular 390, tablet 820, PC 1280) e dois temas. O prefixo ("antes" ou "depois") entra no nome do arquivo.
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const { criar, contaExemplo } = require('./servidor-de-mentira.cjs');
const PORT = process.argv[2] || 4881, PRE = process.argv[3] || 'depois', OUT = process.argv[4] || path.join(__dirname, '..', 'shots');
const TAM = { cel: [390, 844], tab: [820, 1180], pc: [1280, 800] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(); const feitas = []; const errs = [];
  for (const [tn, [w, h]] of Object.entries(TAM)) for (const tema of ['light', 'dark']) {
    const srv = criar(); contaExemplo(srv);
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: tema });
    await ctx.route('**/*', srv.handler);
    const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(`${tn}/${tema}: ${e}`)); page.on('console', (m) => { if (m.type() === 'error') errs.push(`${tn}/${tema}: ${m.text()}`); });
    const shot = async (nome) => { const f = path.join(OUT, `manga-${PRE}-${tn}-${tema}-${nome}.png`); await page.screenshot({ path: f }); feitas.push(path.basename(f)); };
    await page.goto(`http://localhost:${PORT}/`); await page.waitForSelector('#lg-e');
    await page.fill('#lg-e', 'a@exemplo.test'); await page.fill('#lg-p', 'senha-ficticia'); await page.click('form[data-f=login] button[type=submit]');
    await page.waitForSelector('#nav button'); await sleep(900);
    await page.click('#nav [data-v=compras]'); await sleep(500); await shot('compras');
    if (await page.$('[data-f=tripspent] input')) {
      await page.fill('[data-f=tripspent] input', '243,90'); await page.click('[data-f=tripspent] button[type=submit]'); await sleep(400); await shot('compras-com-valor');
    }
    await page.evaluate(() => { location.hash = 'ajustes'; }); await sleep(400);
    await page.evaluate(() => { const s = document.querySelector('#scroll'); s.scrollTop = s.scrollHeight; }); await sleep(300); await shot('ajustes-fim');
    await ctx.close();
  }
  await browser.close();
  console.log(`${feitas.length} capturas em ${OUT}`); feitas.forEach((f) => console.log('  ' + f));
  if (errs.length) { console.error('Erros no console:\n' + errs.join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
