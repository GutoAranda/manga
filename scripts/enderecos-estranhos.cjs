// Endereço estranho (link ou favorito malformado) não derruba a tela: cai em Hoje, e o endereço é acertado para #hoje.
// Uso: build com projeto fictício (ver servidor-de-mentira.cjs) e
//   npx vite preview web --outDir <pasta> --port 4881 &   depois   node scripts/enderecos-estranhos.cjs 4881
// Conta fictícia, Supabase de mentira. Confere os quatro nomes que todo objeto tem (#constructor, #__proto__, #valueOf,
// #toString) e mais alguns, de três jeitos: abrindo o app já nesse endereço, mudando o endereço com o app aberto e
// tocando num botão com ação de nome interno. Falha se a tela mostrar "[object Object]", código, ou der erro no console.
const { chromium } = require('playwright');
const assert = require('assert');
const { criar, contaExemplo } = require('./servidor-de-mentira.cjs');
const PORT = process.argv[2] || 4881, URL0 = `http://localhost:${PORT}/`;
const ESTRANHOS = ['constructor', '__proto__', 'valueOf', 'toString', 'hasOwnProperty', 'isPrototypeOf', 'nao-existe', '%', '/hoje', 'Hoje'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const srv = criar(); contaExemplo(srv, 'u-a');
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await ctx.route('**/*', srv.handler);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const estado = () => page.evaluate(() => ({ hash: location.hash, marcada: document.querySelector('#nav [aria-current=page]')?.dataset.v ?? null, texto: document.querySelector('#scroll').innerText, titulo: document.querySelector('#scroll .h1, #scroll h1')?.textContent ?? '' }));
  const confere = async (como, nome) => {
    const e = await estado();
    assert.equal(/\[object |function |=>|undefined|NaN/.test(e.texto), false, `${como} #${nome}: a tela mostra código ou valor quebrado: ${e.texto.slice(0, 80)}`);
    assert.equal(e.marcada, 'hoje', `${como} #${nome}: a aba marcada é Hoje (veio ${e.marcada})`);
    assert.equal(e.hash, '#hoje', `${como} #${nome}: o endereço foi acertado (ficou ${e.hash})`);
    assert.deepEqual(errs, [], `${como} #${nome}: sem erro no console`);
  };
  let n = 0; const ok = (t) => console.log(`ok ${++n}. ${t}`);

  // Na tela de entrada, o endereço não desenha nada do app.
  await page.goto(`${URL0}#constructor`); await page.waitForSelector('#lg-e');
  await page.evaluate(() => { location.hash = 'semana'; }); await sleep(200);
  assert.ok(await page.$('#lg-e'), 'a tela de entrada continua lá'); assert.equal(await page.evaluate(() => document.querySelector('#nav').hidden), true);
  ok('sem sessão, mudar o endereço não tira a tela de entrada nem mostra a barra do app');
  await page.evaluate(() => { location.hash = 'constructor'; }); await sleep(200);

  await page.fill('#lg-e', 'a@exemplo.test'); await page.fill('#lg-p', 'senha-ficticia'); await page.click('form[data-f=login] button[type=submit]');
  await page.waitForSelector('#nav button'); await sleep(900);
  await confere('entrou em', 'constructor'); const hoje = (await estado()).texto;
  assert.ok(hoje.length > 40, 'a tela Hoje tem conteúdo');
  ok('entrar com o endereço em #constructor: cai em Hoje e o endereço vira #hoje');

  for (const nome of ESTRANHOS) {
    // (1) abrir o app já nesse endereço, com a sessão de pé (como quem toca num favorito)
    await page.goto('about:blank'); await page.goto(`${URL0}#${nome}`); await page.waitForSelector('#nav button'); await sleep(500);
    await confere('abrir em', nome); assert.equal((await estado()).texto, hoje, `abrir em #${nome}: é a mesma tela Hoje`);
    // (2) mudar o endereço com o app aberto em outra tela
    await page.click('#nav [data-v=compras]'); await sleep(200); assert.equal((await estado()).marcada, 'compras');
    await page.evaluate((x) => { location.hash = x; }, nome); await sleep(300);
    await confere('mudar para', nome);
    ok(`#${nome}: abrindo direto e mudando com o app aberto, cai em Hoje sem erro`);
  }
  // (3) ação com nome interno (botão forjado): nada acontece, nada quebra.
  for (const a of ['constructor', '__proto__', 'valueOf', 'toString']) {
    await page.evaluate((x) => { const b = document.createElement('button'); b.dataset.a = x; b.id = 'forjado'; document.querySelector('#scroll').append(b); b.click(); b.remove(); }, a);
    await page.evaluate((x) => { const b = document.createElement('button'); b.dataset.a = 'go'; b.dataset.v = x; document.querySelector('#scroll').append(b); b.click(); }, a); await sleep(150);
    await confere('ação', a);
  }
  ok('botão com ação ou destino de nome interno (constructor, __proto__, valueOf, toString): nada quebra e a tela é Hoje');
  // As telas de verdade continuam abrindo pelo endereço.
  for (const v of ['semana', 'cozinha', 'compras', 'voce', 'ajustes', 'hoje']) { await page.evaluate((x) => { location.hash = x; }, v); await sleep(250); const e = await estado(); assert.equal(e.hash, `#${v}`); if (v !== 'ajustes') assert.equal(e.marcada, v); }
  assert.deepEqual(errs, []);
  ok('as seis telas de verdade seguem abrindo pelo endereço');
  await browser.close(); console.log(`\n${n} conferências passaram.`);
})().catch((e) => { console.error('FALHOU:', e); process.exit(1); });
