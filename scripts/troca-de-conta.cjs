// Uso: npm run build && npx vite preview web --port 4881 &  depois  node scripts/troca-de-conta.cjs 4881
// Duas contas fictícias (A e B) no MESMO navegador, contra um Supabase de mentira, em memória (servidor-de-mentira.cjs).
// Prova: a cópia do aparelho (manga:v1) é da conta que a gravou; sair limpa; nada de A aparece ou é gravado em B; cópia
// sem dono (versão antiga) é descartada com aviso; saída vinda de outro app guarda o que não foi enviado para a mesma
// conta; o Manga não toca nas chaves dos vizinhos; real_docs só é lido; o valor pago da ida fica em um item só; ida sem
// valor não grava nada; e texto hostil vindo da conta não vira HTML. Nenhuma requisição sai para a internet.
const { chromium } = require('playwright');
const assert = require('assert');
const { criar, contaExemplo } = require('./servidor-de-mentira.cjs');
const PORT = process.argv[2] || 4881, URL0 = `http://localhost:${PORT}/`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const srv = criar(); const { hoje, depois } = contaExemplo(srv, 'u-a');
  // Conta B: dados hostis, como se alguém tivesse gravado direto na conta. Nada disto pode virar HTML.
  const XSS = '"><img src=x onerror="window.__xss=1">';
  srv.manga['u-b'].set('profile', { started: true, age: XSS, w: XSS });
  srv.manga['u-b'].set('shop', { items: [{ id: XSS, name: `Item de B ${XSS}`, qty: XSS, cat: XSS, done: false, src: 'manual', when: XSS }, { id: 'b2', name: 'Sabão fictício de B', qty: '', cat: 'o', done: false, src: 'manual' }] });
  srv.manga['u-b'].set('kitchen', { recipes: [{ id: XSS, name: XSS, y: XSS, ing: [[XSS, XSS]], custom: 1 }], stock: [{ id: XSS, rid: XSS, name: XSS, left: 2, made: XSS, loc: XSS, per: { kcal: XSS } }], products: [{ id: XSS, name: XSS, ean: XSS, k: XSS }] });
  srv.manga['u-b'].set(`d-${hoje}`, { entries: [{ id: XSS, meal: 'cafe', name: XSS, por: XSS, g: XSS, kcal: 100 }], plan: [{ id: XSS, meal: 'almoco', name: XSS, por: XSS, kcal: XSS }], water: XSS });
  srv.manga['u-b'].set(XSS, { entries: [] });
  srv.real['u-b'].set('plan', { items: [{ id: XSS, src: 'manga', ref: XSS, v: XSS }] });

  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await ctx.route('**/*', srv.handler);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text())) errs.push(m.text()); });
  const entrar = async (email) => { await page.waitForSelector('#lg-e'); await page.fill('#lg-e', email); await page.fill('#lg-p', 'senha-ficticia'); await page.click('form[data-f=login] button[type=submit]'); await page.waitForSelector('#nav button'); await sleep(900); };
  const ir = async (v) => { await page.evaluate((x) => { location.hash = x; }, v); await sleep(300); };
  const sair = async () => { await ir('voce'); await page.click('[data-a=logout]'); };
  const copia = () => page.evaluate(() => JSON.parse(localStorage.getItem('manga:v1') || 'null'));
  const tela = () => page.evaluate(() => document.querySelector('#scroll').innerText.replace(/\u00a0/g, ' '));
  const shopA = () => srv.manga['u-a'].get('shop').items;
  let n = 0; const ok = (t) => console.log(`ok ${++n}. ${t}`);

  await page.goto(URL0);
  // Sentinelas dos vizinhos: o Manga não pode tocar nelas em momento nenhum.
  await page.evaluate(() => { localStorage.setItem('real:v1', '{"uid":"u-a","pend":["plan"],"sentinela":1}'); localStorage.setItem('treinos.theme', 'dark'); localStorage.setItem('real.theme', 'light'); });

  await entrar('a@exemplo.test'); await ir('compras');
  let c = await copia(); assert.equal(c.uid, 'u-a'); assert.ok((await tela()).includes('Arroz fictício'));
  ok('A entra: vê a própria lista e a cópia do aparelho leva o id da conta');
  assert.ok((await tela()).includes('Reservado para esta ida: R$ 260,00')); assert.ok((await tela()).includes('R$ 310,50'));
  assert.equal(JSON.stringify(c).includes('310.5'), false); assert.equal(JSON.stringify(c).includes('Presente fictício'), false);
  ok('a reserva do Real aparece por ida e não é guardada na cópia do Manga');

  const antes = srv.gravacoes.length, shopAntes = JSON.stringify(shopA());
  await page.click('[data-f=tripspent] button[type=submit]'); await sleep(900);
  assert.equal(srv.gravacoes.length, antes); assert.equal(JSON.stringify(shopA()), shopAntes);
  ok('ida concluída sem valor: nada é gravado, o documento shop fica como era');
  await page.fill('[data-f=tripspent] input', 'abc'); await page.click('[data-f=tripspent] button[type=submit]'); await sleep(300);
  assert.equal(srv.gravacoes.length, antes); assert.ok(await page.$('[data-f=tripspent]'));
  ok('valor que não é número é recusado e nada é gravado');
  await page.fill('[data-f=tripspent] input', '243,90'); await page.click('[data-f=tripspent] button[type=submit]'); await sleep(1100);
  assert.deepEqual(shopA().filter((i) => 'spent' in i).map((i) => [i.when, i.done, i.spent]), [[hoje, true, 243.9]]);
  assert.deepEqual(shopA().map((i) => i.name), JSON.parse(shopAntes).map((i) => i.name)); assert.deepEqual((await copia()).pend, []);
  ok('"Quanto custou?" grava `spent` em um item comprado da ida, e só nele; o resto do documento não muda');
  await page.click('.ck.done'); await sleep(1100); // desmarca um item da ida de hoje
  assert.equal(shopA().filter((i) => i.when === hoje && !i.done && 'spent' in i).length, 0); assert.equal(shopA().filter((i) => 'spent' in i).length, 1);
  await page.click(`.ck:not(.done)[data-id=${shopA().find((i) => i.when === hoje && !i.done).id}]`); await sleep(1100);
  ok('desmarcar um item não deixa `spent` em item por comprar');
  assert.deepEqual(srv.escritasNoReal, []);
  ok('nenhuma escrita em real_docs');

  await sair(); await page.waitForSelector('#lg-e');
  assert.equal(await copia(), null); assert.equal((await tela()).includes('fictício'), false); assert.ok(srv.saidas.at(-1).includes('scope=local'));
  ok('Sair: a cópia do aparelho some, a tela de entrada não mostra dado e a saída é só deste aparelho (scope=local)');

  await entrar('b@exemplo.test'); await ir('compras');
  let t = await tela(); assert.equal(t.includes('Arroz fictício'), false); assert.ok(t.includes('Sabão fictício de B'));
  c = await copia(); assert.equal(c.uid, 'u-b'); assert.equal(JSON.stringify(c).includes('Arroz fictício'), false);
  ok('B entra no mesmo navegador: não vê nada de A, e a cópia passa a ser de B');
  for (const v of ['hoje', 'semana', 'cozinha', 'compras', 'voce']) { await ir(v); assert.equal(await page.evaluate(() => window.__xss), undefined, v); assert.equal(await page.evaluate(() => document.querySelectorAll('#scroll img, #scroll [onerror]').length), 0, v); }
  await ir('compras'); assert.ok((await tela()).includes('Item de B "><img'));
  ok('texto hostil vindo da conta (ids, nomes, números, datas) aparece como texto e nunca vira HTML, nas cinco telas');
  await sair(); await page.waitForSelector('#lg-e');

  // Cópia de versão antiga: sem dono. É descartada, com aviso, e nada dela sobe para a conta que entrar.
  await page.evaluate(() => localStorage.setItem('manga:v1', JSON.stringify({ profile: { started: true }, days: {}, weights: { '2026-12-01': 88.8 }, kit: { recipes: [], stock: [], products: [] }, shop: { items: [{ id: 'z1', name: 'Item sem dono', qty: '', cat: 'o', done: false, src: 'manual' }] } })));
  await page.reload(); await page.waitForSelector('#lg-e'); await sleep(300);
  assert.equal(await copia(), null);
  ok('cópia antiga sem dono, aberta sem sessão: apagada antes de qualquer conta entrar');
  await entrar('b@exemplo.test'); // agora com a sessão de pé, como quem atualiza o app sem ter saído
  await page.evaluate(() => localStorage.setItem('manga:v1', JSON.stringify({ profile: { started: true }, days: {}, weights: { '2026-12-01': 88.8 }, kit: { recipes: [], stock: [], products: [] }, shop: { items: [{ id: 'z1', name: 'Item sem dono', qty: '', cat: 'o', done: false, src: 'manual' }] } })));
  const gB = srv.gravacoes.length; await page.reload(); await page.waitForSelector('#nav button'); await sleep(900);
  assert.ok((await page.evaluate(() => document.querySelector('#toast').textContent)).includes('não dizia de que conta era'));
  await ir('compras'); assert.equal((await tela()).includes('Item sem dono'), false);
  assert.equal(JSON.stringify([...srv.manga['u-b'].values()]).includes('Item sem dono'), false); assert.equal(JSON.stringify([...srv.manga['u-b'].values()]).includes('88.8'), false);
  assert.equal(srv.gravacoes.slice(gB).filter((g) => !g.endsWith(':avisos')).length, 0);
  ok('cópia antiga sem dono, aberta com sessão: descartada com aviso; não aparece nem é gravada na conta que entrou');
  await sair(); await page.waitForSelector('#lg-e');

  // Saída vinda de outro app do mesmo endereço (Aranda ou Real), com alteração por enviar.
  await entrar('a@exemplo.test'); await ir('compras'); srv.semRede = true;
  await page.fill('#shop-new', 'Item pendente fictício'); await page.click('form[data-f=shopadd] button[type=submit]'); await sleep(900);
  c = await copia(); assert.ok(c.pend.includes('shop'));
  const fora = await ctx.newPage(); await fora.goto(`${URL0}manifest.webmanifest`);
  const sairPorFora = () => fora.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); localStorage.removeItem(k); const ch = new BroadcastChannel(k); ch.postMessage({ event: 'SIGNED_OUT', session: null }); ch.close(); });
  await sairPorFora(); await page.waitForSelector('#lg-e');
  c = await copia(); assert.equal(c.uid, 'u-a'); assert.ok(c.pend.includes('shop')); assert.equal((await tela()).includes('fictício'), false);
  ok('saída por outro app com alteração por enviar: a cópia fica, com dono e pendência, e a tela de entrada não mostra dado');
  srv.semRede = false; await page.reload(); await entrar('a@exemplo.test'); await sleep(900);
  assert.ok(shopA().some((i) => i.name === 'Item pendente fictício')); assert.deepEqual((await copia()).pend, []);
  ok('a mesma conta volta: o que faltava é enviado');

  srv.semRede = true; await ir('compras');
  await page.fill('#shop-new', 'Segredo de A'); await page.click('form[data-f=shopadd] button[type=submit]'); await sleep(900);
  await sairPorFora(); await page.waitForSelector('#lg-e'); srv.semRede = false;
  assert.ok((await copia()).pend.includes('shop'));
  await entrar('b@exemplo.test'); await ir('compras');
  assert.equal((await tela()).includes('Segredo de A'), false); assert.equal(JSON.stringify([...srv.manga['u-b'].values()]).includes('Segredo de A'), false); assert.equal((await copia()).uid, 'u-b');
  assert.equal(shopA().some((i) => i.name === 'Segredo de A'), false);
  ok('outra conta entra no lugar: a cópia pendente de A é descartada, sem aparecer nem ser gravada em B (o que A não enviou se perde)');

  // Sair pelo botão com alteração por enviar: pergunta antes.
  srv.semRede = true; await page.fill('#shop-new', 'Pendente de B'); await page.click('form[data-f=shopadd] button[type=submit]'); await sleep(900);
  await sair(); await sleep(500);
  assert.equal(await page.$('#lg-e'), null); assert.equal(await page.evaluate(() => document.querySelector('[data-a=logout]').textContent), 'Sair mesmo assim'); assert.ok((await copia()).pend.includes('shop'));
  ok('Sair com alteração não enviada: avisa e espera a confirmação; nada é apagado');
  await page.click('[data-a=logout]'); await page.waitForSelector('#lg-e'); assert.equal(await copia(), null); srv.semRede = false;
  ok('"Sair mesmo assim": sai e apaga a cópia');

  // Abrir sem sessão: cópia sem pendência some; com pendência, espera a mesma conta.
  await page.evaluate(() => localStorage.setItem('manga:v1', JSON.stringify({ uid: 'u-a', pend: [], profile: { started: true }, days: {}, weights: {}, kit: {}, shop: { items: [] } })));
  await page.reload(); await page.waitForSelector('#lg-e'); await sleep(300); assert.equal(await copia(), null);
  await page.evaluate(() => localStorage.setItem('manga:v1', JSON.stringify({ uid: 'u-a', pend: ['weights'], profile: { started: true }, days: {}, weights: { '2026-12-02': 77.7 }, kit: {}, shop: { items: [] } })));
  await page.reload(); await page.waitForSelector('#lg-e'); await sleep(300); assert.equal((await copia()).uid, 'u-a');
  ok('abrir sem sessão: cópia sem nada por enviar é apagada; com pendência, fica esperando a mesma conta');
  await entrar('a@exemplo.test'); await sleep(600); assert.equal(srv.manga['u-a'].get('weights').log['2026-12-02'], 77.7);
  ok('e a pendência guardada sobe quando a mesma conta entra');

  // O Real fora do ar (ou sem a tabela): a lista segue como sempre foi.
  srv.realFora = true; await page.reload(); await page.waitForSelector('#nav button'); await sleep(900); await ir('compras'); await sleep(500);
  t = await tela(); assert.ok(t.includes('Arroz fictício')); assert.equal(t.includes('Reservado'), false);
  ok('sem conseguir ler o Real, a lista de compras funciona igual, sem a linha da reserva');

  const viz = await page.evaluate(() => [localStorage.getItem('real:v1'), localStorage.getItem('treinos.theme'), localStorage.getItem('real.theme')]);
  assert.deepEqual(viz, ['{"uid":"u-a","pend":["plan"],"sentinela":1}', 'dark', 'light']);
  ok('as chaves dos vizinhos (real:v1, treinos.theme, real.theme) saíram intactas de todas as entradas e saídas');
  assert.deepEqual(srv.semTrava, []); assert.deepEqual(srv.escritasNoReal, []); assert.deepEqual(srv.paraFora, []);
  ok('toda consulta levou o id da conta; nenhuma escrita em real_docs; nenhum pedido a outro endereço');
  assert.deepEqual(errs, []);
  ok('nenhum erro no console');
  await browser.close(); console.log(`\n${n} conferências passaram.`);
})().catch((e) => { console.error('FALHOU:', e); process.exit(1); });
