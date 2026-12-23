// C9: duas abas do Manga abertas na mesma conta não podem perder o que foi feito em nenhuma delas.
// Duas abas de verdade (duas páginas do mesmo navegador, mesmo aparelho). Conta e dados FICTÍCIOS, Supabase de mentira
// (servidor-de-mentira.cjs): nada sai para a internet. Precisa do Playwright.
// Uso: node scripts/duas-abas.cjs            (monta o app desta pasta, serve numa porta livre e encerra tudo no fim)
//      RAIZ=<outra pasta> node scripts/duas-abas.cjs   (confere outra versão do código, por exemplo a anterior à correção)
// Sai com 1 se algum cenário falhar; os outros rodam mesmo assim.
const { chromium } = require('playwright');
const assert = require('assert'); const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { execSync } = require('child_process');
const { criar, contaExemplo, dia } = require('./servidor-de-mentira.cjs');
const RAIZ = process.env.RAIZ || path.join(__dirname, '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FALHAS = [];

(async () => {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'manga-abas-'));
  execSync(`npx vite build web --outDir ${dist} --emptyOutDir`, { cwd: RAIZ, stdio: 'pipe', env: { ...process.env, VITE_SUPABASE_URL: 'https://projeto-ficticio.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'chave-ficticia' } });
  const web = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); let arq = path.join(dist, rel === '/' ? 'index.html' : rel);
    if (!arq.startsWith(dist) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) arq = path.join(dist, 'index.html');
    res.writeHead(200, { 'content-type': TIPOS[path.extname(arq)] || 'application/octet-stream' }); fs.createReadStream(arq).pipe(res);
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const SITE = `http://localhost:${web.address().port}/`, browser = await chromium.launch(), hoje = dia(0);

  async function cenario(nome, fn) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }), srv = criar(), erros = [];
    contaExemplo(srv, 'u-a'); await ctx.route('**/*', srv.handler);
    const nova = async (tela) => { const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(String(e))); await p.goto(`${SITE}#${tela}`); return p; };
    const abrir = async (tela = 'compras', espera = '#shop-new') => { const p = await nova(tela); await p.waitForSelector(espera); await sleep(900); return p; };
    const porta = await nova('hoje'); await porta.waitForSelector('#lg-e'); await porta.fill('#lg-e', 'a@exemplo.test'); await porta.fill('#lg-p', 'senha-ficticia'); await porta.click('form[data-f=login] button[type=submit]'); await porta.waitForSelector('#nav button'); await sleep(900); await porta.close();
    const compra = async (p, nomeDoItem) => { await p.fill('#shop-new', nomeDoItem); await p.press('#shop-new', 'Enter'); await sleep(300); };
    const itens = () => srv.manga['u-a'].get('shop').items.map((i) => i.name);
    const naTela = (p) => p.evaluate(() => document.querySelector('#scroll').innerText);
    const foco = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    const chaves = (p) => p.evaluate(() => Object.keys(localStorage).filter((k) => k === 'manga:v1' || k.startsWith('manga:pend:')));
    const sair = async (p) => { await p.evaluate(() => { location.hash = 'ajustes'; }); await p.waitForSelector('[data-a=logout]'); await p.click('[data-a=logout]'); await sleep(1300); return p.evaluate(() => (document.querySelector('#lg-e') ? 'SAIU' : document.querySelector('#sheet')?.innerText || null)); };
    const ate = async (cond, msg, ms = 9000) => { const fim = Date.now() + ms; for (;;) { if (await cond()) return; if (Date.now() > fim) assert.fail(msg()); await sleep(150); } };
    try {
      await fn({ ctx, srv, abrir, compra, itens, naTela, foco, chaves, sair, ate }); assert.deepEqual(erros, [], 'sem erro de página');
      assert.deepEqual(srv.semTrava, [], 'toda consulta leva o dono da conta'); assert.deepEqual(srv.escritasNoReal, [], 'o Real só é lido'); console.log(`ok      ${nome}`);
    } catch (e) { FALHAS.push(nome); console.log(`FALHOU  ${nome}\n        ${String(e.message || e).split('\n').slice(0, 12).join('\n        ')}`); }
    await ctx.close();
  }
  const tem = (lista, ...nomes) => nomes.every((n) => lista.includes(n));

  try {
    await cenario('1. com rede: um item em cada aba; os dois ficam na conta', async (k) => {
      const A = await k.abrir(), B = await k.abrir(); await k.compra(A, 'Item da aba A'); await sleep(1200); await k.compra(B, 'Item da aba B'); await sleep(1500);
      assert.ok(tem(k.itens(), 'Item da aba A', 'Item da aba B'), `na conta: ${k.itens().join(' | ')}`); assert.equal(k.itens().length, 9, 'sem duplicar');
    });
    await cenario('2. com rede: o que uma aba grava aparece na outra', async (k) => {
      const A = await k.abrir(), B = await k.abrir(); await k.compra(A, 'Item da aba A'); await k.ate(async () => (await k.naTela(B)).includes('Item da aba A'), () => 'a aba B não mostra o item da A');
    });
    await cenario('3. sem rede: um item em cada aba, as duas fecham; ao reabrir com rede, os dois chegam à conta', async (k) => {
      const A = await k.abrir(), B = await k.abrir(); k.srv.semRede = true; await k.compra(A, 'Item da aba A'); await k.compra(B, 'Item da aba B'); await sleep(900);
      await A.close(); await B.close(); k.srv.semRede = false; const C = await k.abrir();
      await k.ate(() => tem(k.itens(), 'Item da aba A', 'Item da aba B'), () => `na conta: ${k.itens().join(' | ')}`); assert.equal(k.itens().length, 9); assert.equal((await k.chaves(C)).length, 1, 'nenhuma fila sobrando');
    });
    await cenario('4. apagado numa aba não volta pela outra, e marcado numa não é desmarcado pela outra', async (k) => {
      const A = await k.abrir(), B = await k.abrir(); await A.click('.ck[data-id=s4]'); await sleep(1200); await k.compra(B, 'Item da aba B'); await sleep(1500);
      const s = k.srv.manga['u-a'].get('shop').items; assert.equal(s.find((i) => i.id === 's4').done, true, 'segue marcado'); assert.ok(tem(k.itens(), 'Item da aba B'));
      // Apagado numa aba (gravado direto na conta, como outro aparelho faria): a aba parada não traz de volta.
      k.srv.manga['u-a'].set('shop', { items: s.filter((i) => i.id !== 's5') }); await k.compra(A, 'Item da aba A'); await sleep(1500);
      assert.equal(k.itens().includes('Brócolis de teste'), false, 'o apagado não voltou'); assert.ok(tem(k.itens(), 'Item da aba A', 'Item da aba B'));
    });
    await cenario('5. a outra aba tem alteração por enviar: Sair avisa e ninguém sai; com a rede de volta, ela chega à conta', async (k) => {
      const A = await k.abrir(), B = await k.abrir(); k.srv.semRede = true; await k.compra(B, 'Por enviar na aba B'); await sleep(900);
      const r = await k.sair(A); assert.ok(/outra aba/.test(r || ''), `resposta ao Sair: ${r}`); assert.ok((await k.naTela(B)).includes('Por enviar na aba B'));
      k.srv.semRede = false; await k.ate(() => tem(k.itens(), 'Por enviar na aba B'), () => `na conta: ${k.itens().join(' | ')}`);
    });
    await cenario('6. a aba com alteração por enviar já fechou: Sair ainda avisa', async (k) => {
      const A = await k.abrir(), B = await k.abrir(); k.srv.semRede = true; await k.compra(B, 'Por enviar na aba B'); await sleep(900); await B.close();
      const r = await k.sair(A); assert.ok(/ainda não foram para a conta/.test(r || ''), `resposta ao Sair: ${r}`);
    });
    await cenario('7. "Sair mesmo assim": as duas abas vão para a entrada e nada da conta fica no aparelho', async (k) => {
      const A = await k.abrir(), B = await k.abrir(); k.srv.semRede = true; await k.compra(B, 'Por enviar na aba B'); await sleep(900);
      assert.notEqual(await k.sair(A), 'SAIU', 'avisou antes'); await A.click('[data-a=logoutgo]'); await A.waitForSelector('#lg-e'); await B.waitForSelector('#lg-e'); await sleep(800);
      assert.deepEqual(await k.chaves(A), []); k.srv.semRede = false; await sleep(1500); assert.equal(k.itens().includes('Por enviar na aba B'), false);
    });
    await cenario('8. outra alteração aparece depois do aviso: "Sair mesmo assim" avisa de novo em vez de sair', async (k) => {
      const A = await k.abrir(), B = await k.abrir(); k.srv.semRede = true; await k.compra(B, 'Primeira por enviar'); await sleep(900); assert.notEqual(await k.sair(A), 'SAIU');
      await B.evaluate(() => { location.hash = 'hoje'; }); await B.waitForSelector('[data-a=water]'); await B.click('[data-a=water]:not([disabled])'); await sleep(900);
      await A.click('[data-a=logoutgo]'); await sleep(1300); assert.equal(await A.locator('#lg-e').count(), 0, 'não saiu'); assert.ok(/Apareceu mais/.test(await A.evaluate(() => document.querySelector('#sheet').innerText)));
    });
    await cenario('9. sem rede desde a abertura: um item em cada aba; a rede volta com as duas abertas', async (k) => {
      let fora = false; await k.ctx.route('**/rest/v1/**', (r) => (fora ? r.abort('internetdisconnected') : r.fallback()));
      await (await k.abrir()).close(); fora = true; const A = await k.abrir(), B = await k.abrir();
      await k.compra(A, 'Item da aba A'); await k.compra(B, 'Item da aba B'); fora = false; await k.foco(A); await sleep(1500); await k.foco(B); await sleep(1500);
      await k.ate(() => tem(k.itens(), 'Item da aba A', 'Item da aba B'), () => `na conta: ${k.itens().join(' | ')}`); assert.equal(k.itens().length, 9);
    });
    await cenario('10. a sessão cai por outro app com as duas abas devendo: a mesma conta volta e as duas alterações chegam', async (k) => {
      const A = await k.abrir(), B = await k.abrir(); k.srv.semRede = true; await k.compra(A, 'Item da aba A'); await k.compra(B, 'Item da aba B'); await sleep(900);
      await A.evaluate(() => { const c = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); localStorage.removeItem(c); }); await B.close(); await A.reload(); await A.waitForSelector('#lg-wait'); k.srv.semRede = false;
      await A.fill('#lg-e', 'a@exemplo.test'); await A.fill('#lg-p', 'senha-ficticia'); await A.click('form[data-f=login] button[type=submit]'); await A.waitForSelector('#nav button');
      await k.ate(() => tem(k.itens(), 'Item da aba A', 'Item da aba B'), () => `na conta: ${k.itens().join(' | ')}`); assert.equal(k.itens().length, 9);
    });
    await cenario('11. "Apagar todos os meus dados" numa aba: a outra, aberta, não traz os dados de volta', async (k) => {
      k.srv.manga['u-a'].set(`d-${hoje}`, { entries: [{ id: 'e1', meal: 'cafe', name: 'Pão fictício', por: '1 un', g: 50, kcal: 100, p: 1, c: 1, f: 1, fib: 1, na: 1 }], plan: [], water: 0 });
      const A = await k.abrir('ajustes', '[data-k=dados]'), B = await k.abrir(); await A.click('[data-k=dados]'); await A.click('[data-a=wipe]'); await A.click('[data-a=wipe]'); await sleep(2000);
      await k.compra(B, 'Item depois de apagar'); await sleep(1500); assert.deepEqual(k.itens(), ['Item depois de apagar']); assert.equal(k.srv.manga['u-a'].has(`d-${hoje}`), false); assert.equal(k.srv.manga['u-a'].has('profile'), false);
    });
  } finally { await browser.close(); web.close(); fs.rmSync(dist, { recursive: true, force: true }); }
  console.log(FALHAS.length ? `\n${FALHAS.length} cenário(s) com perda de dado ou aviso faltando` : '\ntodos os cenários passaram');
  process.exit(FALHAS.length ? 1 : 0);
})().catch((e) => { console.error('FALHOU', e); process.exit(1); });
