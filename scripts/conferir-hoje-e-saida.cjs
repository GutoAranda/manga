// MANGA-1 e MANGA-2, na tela: o cartão das calorias de Hoje se lê nos dois temas (contraste medido no navegador, anel
// inclusive), e depois de sair a barra de baixo some e não há como registrar. Em 390, 820 e 1280, claro e escuro (o do
// aparelho e o escolhido no app). Conta e dados FICTÍCIOS, Supabase de mentira: nada sai para a internet.
// Uso: node scripts/conferir-hoje-e-saida.cjs [pasta para as capturas]   (monta o app, serve numa porta livre e encerra tudo no fim)
//      RAIZ=<outra pasta> node scripts/conferir-hoje-e-saida.cjs   (confere outra versão do código)
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'); const { execSync } = require('child_process');
const { criar, contaExemplo } = require('./servidor-de-mentira.cjs');
const RAIZ = process.env.RAIZ || path.join(__dirname, '..'), OUT = process.argv[2], TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
const medir = () => { // razão de contraste do texto (e do anel) sobre o primeiro fundo opaco atrás dele
  const cor = (s) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = s; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
  const lum = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const fundo = (e) => { for (; e; e = e.parentElement) { const c = cor(getComputedStyle(e).backgroundColor); if (c[3] === 255) return c; } return [255, 255, 255]; }, cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const h = document.querySelector('.hero4'), txt = [...h.querySelectorAll('*')].filter((e) => !e.closest('svg') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())), arcos = [...h.querySelectorAll('svg circle')].flatMap((e) => (/url/.test(getComputedStyle(e).stroke) ? [...h.querySelectorAll('stop')].map((s) => getComputedStyle(s).stopColor) : [getComputedStyle(e).stroke])).map((c) => cr(cor(c), fundo(h))); /* anel em degradê: vale a ponta mais forte; o número está escrito dentro dele */
  return { textos: txt.map((e) => [e.textContent.trim().slice(0, 40), cr(cor(getComputedStyle(e).color), fundo(e))]), anel: Math.max(...arcos), largo: document.documentElement.scrollWidth - innerWidth };
};
(async () => {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'manga-hoje-')); execSync(`npx vite build web --outDir ${dist} --emptyOutDir`, { cwd: RAIZ, stdio: 'pipe', env: { ...process.env, VITE_SUPABASE_URL: 'https://projeto-ficticio.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'chave-ficticia' } });
  const web = http.createServer((req, res) => { const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); let a = path.join(dist, rel === '/' ? 'index.html' : rel); if (!a.startsWith(dist) || !fs.existsSync(a) || fs.statSync(a).isDirectory()) a = path.join(dist, 'index.html'); res.writeHead(200, { 'content-type': TIPOS[path.extname(a)] || 'application/octet-stream' }); fs.createReadStream(a).pipe(res); });
  await new Promise((r) => web.listen(0, '127.0.0.1', r)); const SITE = `http://localhost:${web.address().port}/`, b = await chromium.launch(); let ruim = 0; const diz = (ok, t) => { if (!ok) ruim++; console.log(`${ok ? 'ok    ' : 'ERRADO'} ${t}`); };
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  try {
    for (const [w, h, n] of [[390, 844, 'cel'], [820, 1180, 'tab'], [1280, 800, 'pc']]) for (const tema of ['claro', 'escuro', 'escuro escolhido']) {
      const srv = criar(); const { hoje } = contaExemplo(srv); srv.manga['u-a'].set(`d-${hoje}`, { entries: [{ id: 'e1', meal: 'cafe', name: 'Pão fictício', por: '1 un', g: 100, kcal: 900, p: 30, c: 120, f: 25, fib: 5, na: 300 }], plan: [], water: 500 }); /* com 900 kcal, o anel tem arco */ const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, colorScheme: tema === 'escuro' ? 'dark' : 'light' }); await ctx.route('**/*', srv.handler);
      if (tema === 'escuro escolhido') await ctx.addInitScript(() => localStorage.setItem('manga.theme', 'dark'));
      const p = await ctx.newPage(), q = `${w} ${tema}`; p.setDefaultTimeout(8000); p.on('pageerror', (e) => diz(false, `${q}: erro na página ${e.message}`));
      const foto = async (nome) => { if (OUT && tema !== 'escuro escolhido') { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(350); await p.screenshot({ path: path.join(OUT, `${nome}-${n}-${tema}.png`) }); } };
      await p.goto(SITE); await p.waitForSelector('#lg-e'); diz(!(await p.locator('#nav').isVisible()), `${q}: na primeira entrada, sem barra`);
      await p.fill('#lg-e', 'a@exemplo.test'); await p.fill('#lg-p', 'x'); await p.click('.login button[type=submit]'); await p.waitForSelector('.hero4'); await p.waitForFunction(() => !document.querySelector('#busca')); await p.waitForTimeout(500);
      if (tema === 'escuro escolhido' && (await p.evaluate(() => document.documentElement.dataset.theme)) !== 'dark') await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
      const m = await p.evaluate(medir), min = Math.min(...m.textos.map((x) => x[1])); diz(m.textos.length >= 4 && min >= 4.5, `${q}: calorias, contraste dos ${m.textos.length} textos: ${m.textos.map((x) => x[1]).join(', ')} (mínimo 4,5)`); diz(m.anel >= 3, `${q}: anel ${m.anel} (mínimo 3)`); diz(m.largo <= 0, `${q}: sem rolagem para o lado`); diz(await p.locator('#nav').isVisible(), `${q}: dentro, a barra aparece`); await foto('hoje');
      await p.evaluate(() => { location.hash = 'ajustes'; }); await p.click('[data-a=logout]'); await p.waitForSelector('#lg-e'); await p.waitForTimeout(300);
      diz(!(await p.locator('#nav').isVisible()), `${q}: depois de sair, sem barra`); await foto('entrada');
      await p.evaluate(() => { document.querySelector('#nav .fab')?.click(); document.querySelector('#nav [data-v]')?.click(); }); await p.waitForTimeout(300); // toque que já estava a caminho, ou leitor de tela
      diz(await p.locator('#lg-e').isVisible() && !(await p.locator('#sheet').isVisible()), `${q}: sem conta, "Registrar" não abre`); diz(await p.evaluate(() => Object.keys(localStorage).filter((k) => k === 'manga:v1' || k.startsWith('manga:pend:')).length) === 0, `${q}: nada guardado no aparelho`);
      await p.evaluate(() => { location.hash = 'hoje'; }); await p.reload(); await p.waitForSelector('#lg-e'); await p.fill('#lg-e', 'a@exemplo.test'); await p.fill('#lg-p', 'x'); await p.click('.login button[type=submit]'); await p.waitForSelector('.hero4'); await p.click('#nav .fab'); diz(await p.locator('#sheet').isVisible(), `${q}: entrou de novo, "Registrar" abre`); await ctx.close();
    }
  } finally { await b.close(); web.close(); web.closeAllConnections?.(); fs.rmSync(dist, { recursive: true, force: true }); }
  console.log(ruim ? `FALHOU: ${ruim}` : 'PASSOU'); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
