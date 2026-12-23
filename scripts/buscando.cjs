// Item 15: com a conta sem responder, o Manga diz "Buscando seus dados…" em vez de abrir vazio ou com o dia de exemplo.
// Conta e dados FICTÍCIOS, Supabase de mentira (servidor-de-mentira.cjs): nada sai para a internet. Precisa do Playwright.
// Uso: node scripts/buscando.cjs [pasta para as capturas]   (monta o app, serve numa porta livre e encerra tudo no fim)
const { chromium } = require('playwright');
const assert = require('assert'); const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { execSync } = require('child_process');
const { criar, contaExemplo } = require('./servidor-de-mentira.cjs');
const RAIZ = path.join(__dirname, '..'), OUT = process.argv[2];
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png' };
const TAM = { cel: [390, 844], tab: [820, 1180], pc: [1280, 800] }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'manga-busca-')); let falhas = 0;
  execSync(`npx vite build web --outDir ${dist} --emptyOutDir`, { cwd: RAIZ, stdio: 'pipe', env: { ...process.env, VITE_SUPABASE_URL: 'https://projeto-ficticio.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'chave-ficticia' } });
  const web = http.createServer((req, res) => { const arq = path.join(dist, new URL(req.url, 'http://x').pathname); const f = fs.existsSync(arq) && fs.statSync(arq).isFile() ? arq : path.join(dist, 'index.html'); res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
  await new Promise((r) => web.listen(0, '127.0.0.1', r)); const SITE = `http://localhost:${web.address().port}/`, browser = await chromium.launch();
  async function caso(nome, fn, { tam = 'cel', tema = 'light', cheia = true } = {}) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: TAM[tam][0], height: TAM[tam][1] }, colorScheme: tema }), srv = criar(), erros = []; if (cheia) contaExemplo(srv, 'u-a');
    const conta = { modo: 'responde', soltar: [] }; // 'segura': a leitura da conta espera soltar(); 'cai': falha como rede caída
    await ctx.route('**/*', async (r) => { if (r.request().method() === 'GET' && r.request().url().includes('/rest/v1/manga_docs')) { if (conta.modo === 'cai') return r.abort('internetdisconnected'); if (conta.modo === 'segura') await new Promise((f) => conta.soltar.push(f)); } return srv.handler(r); });
    const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(String(e)));
    const entrar = async () => { await p.goto(SITE); await p.waitForSelector('#lg-e'); await p.fill('#lg-e', 'a@exemplo.test'); await p.fill('#lg-p', 'senha-ficticia'); await p.click('form[data-f=login] button[type=submit]'); await p.waitForSelector('#nav button'); await sleep(400); };
    const texto = () => p.innerText('#scroll'), ir = async (v) => { await p.evaluate((x) => { location.hash = x; }, v); await sleep(200); };
    const solta = async () => { conta.modo = 'responde'; conta.soltar.splice(0).forEach((f) => f()); await sleep(900); };
    const foto = async (n) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, `buscando-${n}-${tam}-${tema}.png`) }); } };
    try { await fn({ p, srv, conta, entrar, texto, ir, solta, foto }); assert.deepEqual(erros, []); console.log(`ok      ${nome}`); } catch (e) { falhas++; console.log(`FALHOU  ${nome}\n        ${String(e.message || e).slice(0, 500)}`); }
    await ctx.close();
  }
  const BUSCA = /Buscando seus dados…/, EXEMPLO = /dados de exemplo/;
  try {
    for (const tam of Object.keys(TAM)) for (const tema of ['light', 'dark']) await caso(`conta lenta, ${tam} ${tema}: as seis telas dizem que está buscando; depois vêm os dados`, async (k) => {
      k.conta.modo = 'segura'; await k.entrar(); for (const v of ['hoje', 'semana', 'cozinha', 'compras', 'voce', 'ajustes']) { await k.ir(v); assert.match(await k.texto(), BUSCA, v); assert.doesNotMatch(await k.texto(), EXEMPLO); if (['hoje', 'compras'].includes(v)) await k.foto(v); }
      assert.ok(await k.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sem rolagem para o lado'); await k.ir('compras'); await k.solta(); const t = await k.texto(); assert.doesNotMatch(t, BUSCA); assert.match(t, /Frango de mentira/); }, { tam, tema });
    await caso('conta sem nada: busca, abre vazio e nunca mostra dia de exemplo', async (k) => { k.conta.modo = 'segura'; await k.entrar(); assert.match(await k.texto(), BUSCA); await k.solta(); const t = await k.texto(); assert.doesNotMatch(t, BUSCA); assert.doesNotMatch(t, EXEMPLO); assert.equal([...k.srv.manga['u-a'].keys()].filter((x) => x.startsWith('d-') || x === 'profile').length, 0, 'nenhum dia nem perfil inventado'); }, { cheia: false });
    for (const tema of ['light', 'dark']) await caso(`sem rede, ${tema}: diz que não deu e "Tentar de novo" traz os dados`, async (k) => { k.conta.modo = 'cai'; await k.entrar(); await k.p.waitForSelector('[data-a=buscaconta]'); assert.match(await k.texto(), /Não deu para buscar seus dados/); assert.doesNotMatch(await k.texto(), EXEMPLO); await k.foto('falhou'); k.conta.modo = 'responde'; await k.p.click('[data-a=buscaconta]'); await sleep(900); assert.doesNotMatch(await k.texto(), /buscar seus dados|Buscando/); await k.ir('compras'); assert.match(await k.texto(), /Frango de mentira/); }, { tema });
    await caso('o que a pessoa registra enquanto busca é somado ao que a conta tem', async (k) => { k.conta.modo = 'segura'; await k.entrar(); await k.ir('compras'); await k.p.fill('#shop-new', 'Item durante a busca'); await k.p.press('#shop-new', 'Enter'); await sleep(300); await k.solta(); await sleep(900); const n = k.srv.manga['u-a'].get('shop').items.map((i) => i.name); assert.equal(n.length, 8); assert.ok(n.includes('Item durante a busca')); });
    await caso('aparelho que já tem os dados: abre com eles, sem o aviso', async (k) => { await k.entrar(); await sleep(900); k.conta.modo = 'segura'; await k.p.goto(`${SITE}#compras`); await k.p.reload(); await k.p.waitForSelector('#nav button'); await sleep(400); const t = await k.texto(); assert.doesNotMatch(t, BUSCA); assert.match(t, /Frango de mentira/); });
  } finally { await browser.close(); web.close(); web.closeAllConnections?.(); fs.rmSync(dist, { recursive: true, force: true }); }
  console.log(falhas ? `\n${falhas} caso(s) falharam` : '\ntodos os casos passaram'); process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error('FALHOU', e); process.exit(1); });
