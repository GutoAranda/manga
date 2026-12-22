import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { cleanDay, cleanProfile, cleanWeights, cleanKit, cleanShop, docId, readCopy, copyPending, waitingCopy, waitUntil, COPY_WAIT_DAYS, tripKey, tripSpent, tripDone, setTripSpent, keepSpentOnBought, parseMoney, realTrips, reservedFor, MAX_MONEY } from './docs.js';

const item = (o) => ({ id: 'i1', name: 'Arroz fictício', qty: '1 kg', cat: 'm', done: false, src: 'plano', when: '2026-12-26', ...o });

test('lista de compras: item no formato de hoje passa igual; `spent` é opcional', () => {
  const a = item({});
  assert.deepEqual(cleanShop({ items: [a] }).items, [a]);
  assert.equal('spent' in cleanShop({ items: [a] }).items[0], false);
  assert.equal(cleanShop({ items: [item({ done: true, spent: 243.9 })] }).items[0].spent, 243.9);
  const manual = { id: 'm1', name: 'Papel-toalha', qty: '', cat: 'o', done: false, src: 'manual' };
  assert.deepEqual(cleanShop({ items: [manual] }).items, [manual]); // sem data continua sem data
});

test('lista de compras: `spent` fora do combinado é ignorado, sem derrubar o item', () => {
  for (const spent of ['243,90', -1, NaN, Infinity, MAX_MONEY + 1, null, {}, '<img>']) {
    const [i] = cleanShop({ items: [item({ done: true, spent })] }).items;
    assert.equal('spent' in i, false, String(spent)); assert.equal(i.name, 'Arroz fictício');
  }
  assert.equal(cleanShop({ items: [item({ spent: 0.1 + 0.2 })] }).items[0].spent, 0.3);
});

test('o que vem de fora perde tudo que poderia virar HTML em atributo ou número', () => {
  const [i] = cleanShop({ items: [{ id: '"><img src=x onerror=alert(1)>', name: 'x', qty: 7, cat: '<b>', done: 'sim', src: '?', when: '"><svg>' }, 'lixo', null] }).items;
  assert.equal(i.id, 'imgsrcxonerroralert1'); assert.equal(i.cat, 'o'); assert.equal(i.done, true); assert.equal(i.src, 'manual'); assert.equal('when' in i, false); assert.equal(i.qty, '7');
  const d = cleanDay({ entries: [{ id: 'a"b', meal: '<x>', name: 'n', g: '<img>', por: 5, kcal: '120', p: 'x', rid: 'r-"1', pn: '2' }], water: '<s>' });
  assert.deepEqual(d.entries[0], { kcal: 120, p: 0, c: 0, f: 0, fib: 0, na: 0, id: 'ab', meal: '', name: 'n', g: 0, por: '5', rid: 'r-1', pn: 2 });
  assert.equal(d.water, 0); assert.deepEqual(d.plan, []);
  const k = cleanKit({ stock: [{ id: 's"1', rid: 'r-x', name: 'n', left: '<i>', made: 'ontem', loc: '?', per: { kcal: 'x' } }], recipes: [{ id: 'u-1', name: 'r', y: '<b>', ing: [['Arroz', '<i>'], 'x'], custom: 1 }], products: [{ id: 'p-1', name: '', ean: '789<1>', k: '10' }], rt: { cook: [0, 9, '<x>', 3, 3], shop: [], av: { meal: 0, '<x>': 1 } } });
  assert.deepEqual(k.stock[0], { id: 's1', rid: 'r-x', name: 'n', left: 0, made: '2000-01-01', loc: 'gel', per: { g: 0, kcal: 0, p: 0, c: 0, f: 0, fib: 0, na: 0 } });
  assert.deepEqual(k.recipes[0], { id: 'u-1', name: 'r', y: 1, ing: [['Arroz', 0]], custom: 1 });
  assert.equal(k.products[0].ean, '7891'); assert.equal(k.products[0].name, 'Produto'); assert.equal(k.products[0].pg, 100);
  assert.deepEqual(k.rt, { cook: [0, 3], av: { meal: false } });
  assert.equal(cleanProfile('x'), null);
  const p = cleanProfile({ started: 1, sex: '<m>', age: '<b>', w: '70', t: { kcal: '<x>' } });
  assert.deepEqual(p, { started: true, age: 0, w: 70 });
  assert.deepEqual(cleanWeights({ log: { '2026-12-01': 71.5, '<x>': 70, '2026-12-02': '<b>' } }), { '2026-12-01': 71.5 });
});

test('documentos no formato que o app grava passam sem perder nada', () => {
  const e = { id: 'mb1x2', meal: 'almoco', name: 'Marmita', g: 0, por: '1 porção', kcal: 480.5, p: 40.1, c: 50, f: 9.9, fib: 6, na: 300, rid: 'r-marmita', pn: 1 };
  const f = { id: 'mb1x3', meal: 'cafe', name: 'Pão', g: 50, por: '1 unidade', kcal: 150, p: 4, c: 29, f: 1.5, fib: 1.2, na: 320, fn: 'Pão, trigo, francês', taco: 53, estq: 1 };
  const d = { entries: [e, f], plan: [e], water: 750 };
  assert.deepEqual(cleanDay(d), d);
  const prof = { started: true, sex: 'f', age: 30, h: 165, w: 65, act: 1.375, goal: -500, tdee: null, t: { kcal: 2000, p: 104, c: 261, f: 60, fib: 28, water: 2250, base: 2000, floored: false } };
  const semTdee = { ...prof }; delete semTdee.tdee; // tdee nulo é o mesmo que ausente
  assert.deepEqual(cleanProfile(prof), semTdee); assert.equal(cleanProfile({ ...prof, tdee: 2350 }).tdee, 2350);
  assert.deepEqual(cleanProfile({ started: true }), { started: true });
  const kit = { recipes: [{ id: 'u-abc', name: 'Sopa', y: 4, ing: [['Cenoura, crua', 200]], custom: 1 }], stock: [{ id: 's1', rid: 'r-feijao', name: 'Feijão', left: 5, made: '2026-12-20', loc: 'frz', per: { g: 120, kcal: 100, p: 6, c: 17, f: 1, fib: 8, na: 2 } }], products: [{ id: 'p-1', name: 'Iogurte imaginário', k: 60, p: 4, c: 5, f: 3, fb: 0, na: 50, pg: 170, pk: 170, ean: '7890000000000' }], rt: { cook: [0], shop: [6], av: { meal: true, day: false } } };
  assert.deepEqual(cleanKit(kit), kit);
});

test('ids de documento: só os que o Manga grava', () => {
  for (const id of ['profile', 'weights', 'kitchen', 'shop', 'avisos', 'd-2026-12-22']) assert.equal(docId(id), true, id);
  for (const id of ['plan', 'd-hoje', 'd-2026-12-22x', '', null, 5, '__proto__']) assert.equal(docId(id), false, String(id));
});

test('cópia do aparelho: só a conta dona lê; de outra conta ou sem dono é descartada', () => {
  const dados = { profile: { started: true }, days: { '2026-12-22': { entries: [], plan: [], water: 500 }, lixo: {} }, weights: { '2026-12-22': 70 }, kit: {}, shop: { items: [item({})] } };
  const dela = readCopy(JSON.stringify({ uid: 'u-a', pend: ['shop', 'avisos', 'x', 'd-2026-12-22'], ...dados }), 'u-a');
  assert.deepEqual(dela.pend, ['shop', 'avisos', 'd-2026-12-22']);
  assert.deepEqual(Object.keys(dela.copy.days), ['2026-12-22']); assert.equal(dela.copy.weights['2026-12-22'], 70); assert.equal(dela.copy.shop.items.length, 1);
  assert.deepEqual(readCopy(JSON.stringify({ uid: 'u-a', pend: ['shop'], ...dados }), 'u-b'), { drop: 'outra' });
  assert.deepEqual(readCopy(JSON.stringify(dados), 'u-a'), { drop: 'semdono', had: true }); // cópia de versão antiga
  assert.deepEqual(readCopy(JSON.stringify({ profile: null, days: {}, weights: {}, kit: {}, shop: { items: [] } }), 'u-a'), { drop: 'semdono', had: false });
  assert.deepEqual(readCopy('{não é json', 'u-a'), { drop: 'ruim' });
  assert.deepEqual(readCopy('[1]', 'u-a'), { drop: 'ruim' });
  assert.deepEqual(readCopy(null, 'u-a'), {});
  assert.deepEqual(readCopy(JSON.stringify({ uid: 'u-a', ...dados }), '').drop, 'outra');
});

test('cópia com alteração por enviar: precisa de dono; "avisos" sozinho não conta', () => {
  assert.equal(copyPending(JSON.stringify({ uid: 'u-a', pend: ['shop', 'avisos'] })), true);
  assert.equal(copyPending(JSON.stringify({ uid: 'u-a', pend: ['avisos'] })), false);
  assert.equal(copyPending(JSON.stringify({ uid: 'u-a', pend: [] })), false);
  assert.equal(copyPending(JSON.stringify({ pend: ['shop'] })), false); // sem dono não dá para saber em que conta gravar
  assert.equal(copyPending(JSON.stringify({ uid: 'u-a', pend: ['qualquer'] })), false);
  assert.equal(copyPending(null), false); assert.equal(copyPending('{'), false);
});

// R5-07b. Dados fictícios. A regra é a do Real (logic.js, waitingCopy), com os documentos do Manga.
const DIA = 864e5, AGORA = Date.UTC(2026, 11, 22, 12);
const inteira = () => ({ uid: 'u-a', pend: ['shop', 'avisos', 'd-2026-12-22', 'x', 'shop'],
  profile: { started: true, sex: 'f', age: 30, h: 165, w: 65 }, weights: { '2026-12-20': 70.1, '2026-12-22': 69.9 },
  days: { '2026-12-21': { entries: [{ id: 'e1', meal: 'cafe', name: 'Pão fictício', g: 50, kcal: 150 }], plan: [], water: 500 }, '2026-12-22': { entries: [{ id: 'e2', meal: 'almoco', name: 'Almoço pendente', g: 300, kcal: 600 }], plan: [], water: 250 } },
  kit: { recipes: [{ id: 'u-1', name: 'Receita inventada', y: 2, ing: [] }], stock: [], products: [] }, shop: { items: [item({ name: 'Item pendente fictício' })] } });

test('R5-07b: sem sessão, fica no aparelho só o que falta enviar, com dono e data', () => {
  const o = inteira(), antes = JSON.stringify(o), w = waitingCopy(o, AGORA);
  assert.equal(JSON.stringify(o), antes, 'não altera a cópia recebida');
  assert.deepEqual(Object.keys(w).sort(), ['at', 'days', 'pend', 'shop', 'uid', 'wait']);
  assert.deepEqual([w.uid, w.pend, w.wait, w.at], ['u-a', ['shop', 'd-2026-12-22'], 1, AGORA]); // "avisos", id estranho e repetido saem
  assert.deepEqual(Object.keys(w.days), ['2026-12-22']); assert.equal(w.shop.items[0].name, 'Item pendente fictício');
  const txt = JSON.stringify(w);
  for (const some of ['Pão fictício', '70.1', '69.9', 'Receita inventada', '"age"', '"sex"', 'profile', 'weights', 'kit']) assert.equal(txt.includes(some), false, `${some} não fica no aparelho`);
  // Cada documento, sozinho, leva só o próprio conteúdo.
  for (const [id, campo] of [['profile', 'profile'], ['weights', 'weights'], ['kitchen', 'kit'], ['shop', 'shop']]) {
    const um = waitingCopy({ ...inteira(), pend: [id] }, AGORA);
    assert.deepEqual(Object.keys(um).sort(), ['at', 'days', 'pend', 'uid', 'wait', campo].sort(), id); assert.deepEqual(um.days, {});
  }
  // Pedido de apagar que não chegou à conta (documento pendente sem conteúdo): fica só o id.
  const apagar = waitingCopy({ uid: 'u-a', pend: ['profile', 'd-2026-12-21', 'shop'], profile: null, days: {}, weights: {}, kit: {}, shop: { items: [] } }, AGORA);
  assert.deepEqual(apagar.pend, ['profile', 'd-2026-12-21', 'shop']); assert.equal('profile' in apagar, false); assert.deepEqual(apagar.days, {});
  // Nada a esperar: sem dono, sem pendência, só "avisos", formato estranho.
  for (const nada of [null, 5, 'x', [], {}, { pend: ['shop'] }, { uid: '', pend: ['shop'] }, { uid: 'u-a' }, { uid: 'u-a', pend: 'shop' }, { uid: 'u-a', pend: [] }, { uid: 'u-a', pend: ['avisos'] }, { uid: 'u-a', pend: ['constructor', '__proto__', 'd-hoje'] }]) assert.equal(waitingCopy(nada, AGORA), null, JSON.stringify(nada));
  // Dia com nome interno não puxa nada do protótipo.
  assert.deepEqual(waitingCopy({ uid: 'u-a', pend: ['d-2026-12-22'], days: Object.create({ '2026-12-22': { entries: [1] } }) }, AGORA).days, {});
});

test('R5-07b: a espera tem prazo (30 dias), reler não renova a data, e cópia vencida não é lida', () => {
  assert.equal(COPY_WAIT_DAYS, 30);
  const w = waitingCopy(inteira(), AGORA);
  assert.equal(waitUntil(w), new Date(AGORA + 30 * DIA).toLocaleDateString('sv')); // AAAA-MM-DD no fuso do aparelho
  // Reler (cada abertura do app sem sessão) mantém a data do começo da espera e não muda mais nada.
  const de_novo = waitingCopy(w, AGORA + 10 * DIA); assert.deepEqual(de_novo, w);
  assert.deepEqual(waitingCopy(w, AGORA + 30 * DIA), w, 'no trigésimo dia ainda espera');
  assert.equal(waitingCopy(w, AGORA + 30 * DIA + 1), null, 'passou do prazo: descartada');
  assert.equal(copyPending(JSON.stringify(w), AGORA + 29 * DIA), true); assert.equal(copyPending(JSON.stringify(w), AGORA + 31 * DIA), false);
  // Data impossível (no futuro, zero, texto) não estica o prazo: a espera conta de agora.
  for (const at of [AGORA + 5 * DIA, 0, -1, '2026', null, NaN]) assert.equal(waitingCopy({ ...w, at }, AGORA).at, AGORA, String(at));
  // Cópia inteira (app em uso) não tem prazo: a marca `wait` só existe na cópia enxuta.
  assert.equal(waitingCopy({ ...inteira(), at: 1 }, AGORA).at, AGORA);
  // Leitura pela conta dona: dentro do prazo volta só o pendente; vencida é descartada sem ser lida; de outra conta, descartada.
  const lida = readCopy(JSON.stringify(w), 'u-a', AGORA + DIA);
  assert.deepEqual(lida.pend, ['shop', 'd-2026-12-22']); assert.equal(lida.copy.profile, null); assert.deepEqual(lida.copy.weights, {}); assert.deepEqual(Object.keys(lida.copy.days), ['2026-12-22']);
  assert.deepEqual(readCopy(JSON.stringify(w), 'u-a', AGORA + 31 * DIA), { drop: 'vencida' });
  assert.deepEqual(readCopy(JSON.stringify(w), 'u-b', AGORA + DIA), { drop: 'outra' });
  assert.equal(readCopy(JSON.stringify({ ...inteira(), at: 1 }), 'u-a', AGORA).drop, undefined, 'cópia inteira não vence');
});

test('R5-07b: o prazo é uma constante só, marcada como suposição à espera do dono', () => {
  const src = readFileSync(new URL('./docs.js', import.meta.url), 'utf8'), app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  assert.match(src, /export const COPY_WAIT_DAYS = 30; \/\/ suposição: aguardando decisão do dono/);
  assert.equal([...src.matchAll(/\b30\b/g)].length, 1, 'o número 30 aparece uma vez só em docs.js');
  assert.equal(/\b30 dias\b/.test(app), false, 'a tela escreve o prazo a partir da constante');
  // Dia de exemplo nunca entra com pendência guardada (senão o exemplo seria gravado na conta no lugar do pendente).
  assert.match(app, /if\(!touched\.size&&!S\.profile&&/);
});

test('ida ao mercado: data vencida conta como hoje; sem data fica à parte', () => {
  assert.equal(tripKey(item({ when: '2026-12-20' }), '2026-12-22'), '2026-12-22');
  assert.equal(tripKey(item({ when: '2026-12-26' }), '2026-12-22'), '2026-12-26');
  assert.equal(tripKey({ id: 'm', done: false }, '2026-12-22'), '');
});

test('ida ao mercado: o valor pago fica em um item comprado só, e sem valor nada muda', () => {
  const ida = [item({ id: 'a', done: true }), item({ id: 'b', done: true }), item({ id: 'c', done: true })];
  const antes = JSON.stringify(ida);
  assert.equal(tripDone(ida), true); assert.equal(tripSpent(ida), null);
  assert.equal(setTripSpent(ida, null), false); assert.equal(JSON.stringify(ida), antes); // ida sem valor: documento igual ao de hoje
  assert.equal(setTripSpent(ida, 243.9), true);
  assert.deepEqual(ida.map((i) => i.spent), [243.9, undefined, undefined]); assert.equal(tripSpent(ida), 243.9);
  assert.equal(setTripSpent(ida, 243.9), false); // mesmo valor: não regrava
  assert.equal(setTripSpent(ida, 200), true); assert.equal(tripSpent(ida), 200); assert.equal(ida.filter((i) => 'spent' in i).length, 1);
  assert.equal(setTripSpent(ida, 0), true); assert.equal(tripSpent(ida), 0); // zero é valor (ganhou a compra)
  assert.equal(setTripSpent(ida, null), true); assert.equal(JSON.stringify(ida), antes); // apagar volta ao formato antigo
  assert.equal(setTripSpent(ida, -5), false); assert.equal(setTripSpent(ida, NaN), false); assert.equal(tripSpent(ida), null);
});

test('ida ao mercado: com datas vencidas juntas, o valor vai para a data mais recente', () => {
  const ida = [item({ id: 'a', done: true, when: '2026-12-19' }), item({ id: 'b', done: true, when: '2026-12-22' })];
  setTripSpent(ida, 50); assert.deepEqual(ida.map((i) => i.spent), [undefined, 50]);
});

test('ida ao mercado: desmarcar o item que guarda o valor passa o valor para outro comprado, ou tira', () => {
  const ida = [item({ id: 'a', done: true, spent: 80 }), item({ id: 'b', done: true })];
  assert.equal(keepSpentOnBought(ida), false);
  ida[0].done = false; assert.equal(tripDone(ida), false);
  assert.equal(keepSpentOnBought(ida), true); assert.deepEqual(ida.map((i) => i.spent), [undefined, 80]);
  ida[1].done = false; assert.equal(keepSpentOnBought(ida), true); assert.equal(tripSpent(ida), null);
  assert.equal(tripDone([]), false);
});

test('ida ao mercado: soma em centavos, sem erro de ponto flutuante', () => {
  assert.equal(tripSpent([item({ spent: 0.1 }), item({ spent: 0.2 }), item({ spent: 'x' }), item({})]), 0.3);
});

test('valor digitado: aceita o jeito brasileiro e recusa o que não é valor', () => {
  assert.equal(parseMoney(''), null); assert.equal(parseMoney('   '), null); assert.equal(parseMoney(undefined), null);
  assert.equal(parseMoney('243,90'), 243.9); assert.equal(parseMoney('R$ 1.234,56'), 1234.56); assert.equal(parseMoney('243.9'), 243.9);
  assert.equal(parseMoney('1.234'), 1234); assert.equal(parseMoney('0'), 0); assert.equal(parseMoney('12,345'), 12.35); assert.equal(parseMoney('9999999,99'), MAX_MONEY);
  for (const s of ['abc', '-5', '1,2,3', '1.2.3', '10000000', '1e3', ',5', '<b>']) assert.ok(Number.isNaN(parseMoney(s)), s);
});

test('reserva do Real: só itens do Manga com data e valor válidos; só leitura do formato combinado', () => {
  const plan = { u: 1, del: {}, items: [
    { id: 'p1', src: 'manga', ref: '2026-12-22', v: 260, done: true },
    { id: 'p2', src: 'manga', ref: '2026-12-26', v: 310.5, entry: 'e9' },
    { id: 'p3', src: 'livre', name: 'Presente fictício', d: '2026-12-26', v: 80 },
    { id: 'p4', src: 'aranda', ref: '77', v: 40 },
    { id: 'p5', src: 'manga', ref: '2026-12-27', v: 100, skip: true },
    { id: 'p6', src: 'manga', ref: '<img>', v: 100 }, { id: 'p7', src: 'manga', ref: '2026-12-28', v: '<b>' }, null, 'x',
  ] };
  assert.deepEqual(realTrips(plan), { '2026-12-22': { v: 260, launched: false }, '2026-12-26': { v: 310.5, launched: true } });
  assert.deepEqual(realTrips(null), {}); assert.deepEqual(realTrips({ items: 'x' }), {}); assert.deepEqual(realTrips(undefined), {});
  const t = realTrips(plan);
  assert.deepEqual(reservedFor(t, [item({ when: '2026-12-22' })]), { v: 260, launched: false });
  assert.deepEqual(reservedFor(t, [item({ when: '2026-12-22' }), item({ when: '2026-12-26' })]), { v: 570.5, launched: false });
  assert.deepEqual(reservedFor(t, [item({ when: '2026-12-26' })]), { v: 310.5, launched: true });
  assert.equal(reservedFor(t, [item({ when: '2026-12-30' })]), null);
  assert.equal(reservedFor(null, [item({})]), null); // não deu para ler o Real: a tela fica como sempre foi
});
