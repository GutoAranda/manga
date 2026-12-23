// PUB-5: os campos que a versão publicada passou a gravar (plano, refeições, período de compras, metas à mão, fotos
// excluídas, medidas do corpo) passam pelo conferente, pela cópia, pela soma entre aparelhos e pela saída. Dados fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanDoc, cleanKit, cleanProfile, cleanDay, readCopy, waitingCopy, tabCopy, tabCopies, TAB_COPY, mergeTabs, mergeLate, adoptDoc, keepNew, isModel, cleanShop, tripSpent, COPY_WAIT_DAYS } from './docs.js';
import { cleanBodyList, cleanBodyQueue, queueFate, takeSent, unaccepted, looseWeights } from './corpo-copia.js';
import { photoBlob } from './corpo.js';

const J = (o) => JSON.parse(JSON.stringify(o)), DIA = 864e5, AGORA = Date.parse('2026-12-23T12:00:00Z'), HOJE = 'd-2026-12-23';
const it = (n, x = {}) => ({ meal: 'm-ceia', name: `Prato fictício ${n}`, g: 100, por: '100 g', kcal: 100, p: 5, c: 10, f: 2, fib: 1, na: 3, ...x });
const PLANO = { id: 'pl1', start: '2026-12-21', weeks: 8, sem: { 0: [it(0)], 3: [it(3), it(4, { rid: 'r-feijao', pn: 2 })] }, cooked: false };
const KIT = { recipes: [], stock: [], products: [], rt: { cook: [0], shop: [6], av: { prep: true }, buy: 28 },
  meals: [{ id: 'cafe', name: 'Café da manhã', time: '07:30', short: 'Café' }, { id: 'm-ceia', name: 'Ceia', time: '' }], plano: PLANO, fdel: [1796739761396], corpo: 1 };
const PERFIL = { started: true, sex: 'f', age: 30, h: 165, w: 65, act: 1.375, goal: 0, t: { kcal: 1900, p: 120, c: 200, f: 60, fib: 27, water: 2250, base: 2000, floored: false }, manual: true };
const MODELO = (n) => it(n, { id: `t20261223-${n}` });
const DOCS = { kitchen: KIT, profile: PERFIL, [HOJE]: { entries: [it(9, { id: 'e9' })], plan: [MODELO(0), MODELO(1)], water: 250, pm: 'pl1' }, 'd-2026-12-24': { entries: [], plan: [], water: 0, pm: 'pl1' } };

test('PUB-5: cada documento com os campos novos passa pelo conferente sem perder nem mudar nada, quantas vezes for', () => {
  for (const [id, d] of Object.entries(DOCS)) { const antes = J(d); assert.deepEqual(cleanDoc(id, d), d, id); assert.deepEqual(cleanDoc(id, cleanDoc(id, J(d))), d, id); assert.deepEqual(d, antes); }
  for (const buy of [7, 14, 28]) assert.equal(cleanKit({ rt: { buy } }).rt.buy, buy);
  assert.equal(cleanProfile({ ...PERFIL, manual: false }).manual, false);
});

test('PUB-5: a cópia do aparelho, a cópia que espera a conta e a fila da aba levam os campos novos', () => {
  const o = { uid: 'u-a', pend: ['kitchen', 'profile', HOJE], profile: PERFIL, days: { '2026-12-23': DOCS[HOJE], '2026-12-24': DOCS['d-2026-12-24'] }, weights: {}, kit: KIT, shop: { items: [] }, corpo: [{ date: '2026-12-20', weight_kg: 70 }] };
  const r = readCopy(JSON.stringify(o), 'u-a', AGORA);
  assert.deepEqual(r.copy.kit, KIT); assert.deepEqual(r.copy.profile, PERFIL); assert.deepEqual(r.copy.days, o.days); assert.equal(r.corpo[0].weight_kg, 70);
  // Saiu por fora com isso por enviar: volta igual quando a mesma conta entra. As medidas que a conta já tem não ficam.
  const w = J(waitingCopy(J(o), AGORA)); assert.equal('corpo' in w, false);
  const v = readCopy(JSON.stringify(w), 'u-a', AGORA + DIA).copy; assert.deepEqual([v.kit, v.profile, v.days['2026-12-23']], [KIT, PERFIL, DOCS[HOJE]]);
  const fila = J(tabCopy('u-a', Object.keys(DOCS), (id) => DOCS[id], AGORA, (id) => DOCS[id])), { keep } = tabCopies([[`${TAB_COPY}1`, fila]], 'u-a', AGORA);
  for (const id of Object.keys(DOCS)) { assert.deepEqual(cleanDoc(id, keep[0].docs[id]), DOCS[id], id); assert.deepEqual(keep[0].base[id], DOCS[id], `base ${id}`); assert.deepEqual(adoptDoc(id, null, DOCS[id], false), DOCS[id]); }
});

test('PUB-5: dois aparelhos mudam campos diferentes da cozinha, em qualquer ordem, e tudo fica', () => {
  const a = J(KIT), b = J(KIT); a.rt.buy = 7; a.meals.push({ id: 'm-lanche2', name: 'Lanche da noite', time: '21:00' }); a.fdel.push(5);
  b.rt.cook = [3]; b.plano.cooked = true; b.fdel.push(6); b.meals[1].name = 'Ceia leve'; b.stock.push({ id: 's1', rid: 'r-x', name: 'Sopa fictícia', left: 2, made: '2026-12-22', loc: 'gel', per: {} });
  for (const m of [mergeTabs('kitchen', KIT, a, b), mergeTabs('kitchen', KIT, b, a)]) {
    assert.equal(m.rt.buy, 7); assert.deepEqual(m.rt.cook, [3]); assert.equal(m.plano.cooked, true); assert.deepEqual(m.plano.sem, PLANO.sem); assert.equal(m.corpo, 1);
    assert.deepEqual([...m.fdel].sort((x, y) => x - y), [5, 6, 1796739761396]); assert.equal(m.stock.length, 1);
    assert.deepEqual(m.meals.map((x) => x.name).sort(), ['Café da manhã', 'Ceia leve', 'Lanche da noite']);
  }
  // Refeição apagada num aparelho não volta pelo outro; foto excluída nunca volta.
  const sem = J(KIT); sem.meals.pop(); assert.deepEqual(mergeTabs('kitchen', KIT, sem, b).meals.map((x) => x.id).includes('m-ceia'), true, 'alterada no outro: fica');
  assert.deepEqual(mergeTabs('kitchen', KIT, sem, KIT).meals.map((x) => x.id), ['cafe']);
  assert.deepEqual(mergeTabs('kitchen', KIT, { ...J(KIT), fdel: [] }, KIT).fdel, KIT.fdel);
});

test('PUB-5: plano trocado ou apagado num aparelho vale sobre o "já cozinhei" do outro; nunca mistura dois planos', () => {
  const novo = { id: 'pl2', start: '2026-12-23', weeks: 4, sem: { 1: [it(7)] } }, coz = { ...J(KIT), plano: { ...PLANO, cooked: true } }, semPlano = J(KIT); delete semPlano.plano;
  for (const troca of [(x, y) => mergeTabs('kitchen', KIT, x, y), (x, y) => mergeTabs('kitchen', KIT, y, x)]) {
    assert.deepEqual(troca({ ...J(KIT), plano: novo }, coz).plano, novo); assert.equal('plano' in troca(semPlano, coz), false);
  }
  assert.deepEqual(mergeTabs('kitchen', KIT, { ...J(KIT), plano: novo }, { ...J(KIT), plano: { ...novo, id: 'pl3', weeks: 12 } }).plano, novo, 'trocado nos dois: vale um inteiro');
  assert.deepEqual(mergeTabs('kitchen', null, semPlano, KIT).plano, PLANO, 'sem base, nada é tratado como apagado');
});

test('PUB-5: o dia que os dois aparelhos copiaram do plano não dobra, e o que foi comido ou tirado num não volta pelo outro', () => {
  const base = { entries: [], plan: [], water: 0 }, inteiro = { ...base, plan: [MODELO(0), MODELO(1)], pm: 'pl1' };
  const comeu = { entries: [MODELO(0)], plan: [MODELO(1)], water: 0, pm: 'pl1' };
  assert.ok(isModel('t20261223-0') && !isModel('t2026-1') && !isModel(null));
  for (const b of [null, base]) for (const m of [mergeTabs(HOJE, b, comeu, { ...inteiro, water: 250 }), mergeTabs(HOJE, b, { ...inteiro, water: 250 }, comeu)]) {
    assert.deepEqual(m.plan.map((e) => e.id), ['t20261223-1']); assert.deepEqual(m.entries.map((e) => e.id), ['t20261223-0']); assert.equal(m.water, 250); assert.equal(m.pm, 'pl1');
  }
  // Tirou tudo: o dia continua marcado, senão o plano entraria de novo.
  const vazio = mergeTabs(HOJE, inteiro, { ...base, pm: 'pl1' }, inteiro); assert.deepEqual([vazio.plan.length, vazio.pm], [0, 'pl1']);
  // Planejado à mão nos dois: os dois ficam.
  assert.deepEqual(mergeTabs(HOJE, null, { ...base, plan: [it(1, { id: 'x1' })] }, { ...base, plan: [it(2, { id: 'x2' })] }).plan.length, 2);
});

test('PUB-5: metas à mão andam junto com a marca: nunca sobra marca de um aparelho com números do outro', () => {
  const calc = { ...PERFIL, manual: false, t: { ...PERFIL.t, kcal: 2100 } }, outro = { ...calc, w: 64 }, mao = { ...PERFIL };
  for (const m of [mergeTabs('profile', calc, mao, outro), mergeTabs('profile', calc, outro, mao)]) { assert.equal(m.manual, true); assert.deepEqual(m.t, PERFIL.t); assert.equal(m.w, 64); assert.equal('metas' in m, false); }
  assert.deepEqual(mergeTabs('profile', PERFIL, PERFIL, PERFIL), PERFIL);
});

test('PUB-5: registro feito antes de a conta responder soma com os campos novos que a conta já tem', () => {
  const m = mergeLate('kitchen', KIT, { recipes: [], stock: [], products: [], rt: { buy: 7 }, fdel: [9] });
  assert.deepEqual([m.rt.buy, m.rt.cook, m.plano, m.meals, m.corpo], [7, [0], PLANO, KIT.meals, 1]); assert.deepEqual(m.fdel, [...KIT.fdel, 9]);
  assert.equal(mergeLate(HOJE, DOCS[HOJE], { entries: [], plan: [], water: 500 }).pm, 'pl1'); assert.equal(mergeLate('profile', PERFIL, { started: true }).manual, true);
});

test('PUB-5: pendência de cópia antiga, que não conhecia os campos, não os apaga da conta; o que ela mudou vale', () => {
  const velho = { recipes: [{ id: 'u-1', name: 'Receita fictícia', y: 2, ing: [['Arroz', 100]], custom: 1 }], stock: [], products: [], rt: { cook: [2], shop: [6] } };
  const k = keepNew('kitchen', KIT, velho); assert.deepEqual([k.plano, k.meals, k.fdel, k.corpo, k.rt.buy, k.rt.cook, k.recipes.length], [PLANO, KIT.meals, KIT.fdel, 1, 28, [2], 1]);
  const p = { ...PERFIL, w: 64 }; delete p.manual; assert.equal(keepNew('profile', PERFIL, p).manual, true);
  assert.equal('manual' in keepNew('profile', PERFIL, { ...p, t: { ...p.t, kcal: 2000 } }), false, 'metas recalculadas na versão antiga deixam de ser "à mão"');
  assert.equal(keepNew(HOJE, DOCS[HOJE], { entries: [], plan: [], water: 1 }).pm, 'pl1');
  assert.deepEqual(keepNew('kitchen', null, velho), cleanDoc('kitchen', velho)); assert.deepEqual(keepNew('kitchen', KIT, null), KIT);
});

test('PUB-5: documento sem os campos novos (versão antiga) segue lido e somado igual, sem campo inventado', () => {
  const v = { recipes: [], stock: [], products: [], rt: { cook: [0] } }; assert.deepEqual(cleanKit(v), v); assert.deepEqual(mergeTabs('kitchen', v, v, v), v);
  assert.deepEqual(cleanDay({ entries: [], plan: [], water: 0 }), { entries: [], plan: [], water: 0 });
  assert.deepEqual(cleanKit({ ...v, plano: { start: '2026-12-01' } }).plano, { start: '2026-12-01' }, 'plano só com a data de início');
});

test('PUB-5: entrada hostil em cada campo novo', () => {
  const X = '"><img src=x onerror=alert(1)>', k = cleanKit({ rt: { buy: X }, fdel: [X, -1, 1.5, null, 7, 7, '8'], corpo: 0,
    meals: [null, 'x', { id: X, name: X, time: X, short: 5 }, { id: 'a', name: '  ' }, { id: '', name: 'x' }, { id: 'b', name: 'Y'.repeat(99), time: '24:00' }],
    plano: { id: X, start: '2026-13-40', weeks: 1e9, cooked: X, sem: { 0: X, 1: [null, { id: 'z', name: X, kcal: X, meal: X }], 9: [it(1)] } } });
  assert.equal('buy' in k.rt, false); assert.deepEqual(k.fdel, [7]); assert.equal('corpo' in k, false);
  assert.equal(k.meals.length, 2); for (const m of k.meals) { assert.match(m.id, /^[\w-]+$/); assert.equal(m.time, ''); assert.ok(m.name.length <= 40); assert.equal('short' in m, false); }
  assert.match(k.plano.id, /^[\w-]+$/); assert.equal('start' in k.plano, false); assert.equal(k.plano.weeks, 52); assert.equal(k.plano.cooked, true);
  assert.deepEqual(Object.keys(k.plano.sem), ['1']); assert.match(k.plano.sem[1][0].meal, /^[\w-]*$/); assert.equal(k.plano.sem[1][0].kcal, 0); assert.equal('id' in k.plano.sem[1][0], false);
  for (const lixo of [null, 7, 'x', [], [[]]]) { const r = cleanKit({ meals: lixo, plano: lixo, fdel: lixo, rt: lixo }); assert.equal('plano' in r || 'meals' in r || 'fdel' in r, false, JSON.stringify(lixo)); }
  assert.equal('pm' in cleanDay({ pm: { a: 1 } }), false); assert.equal('manual' in cleanProfile({ started: true, manual: 'sim' }), false);
});

test('PUB-5: a lista de 28 dias que o Real lê guarda a data e o valor pago em um item só', () => {
  const items = [0, 6, 13, 20, 27].flatMap((n) => { const when = new Date(Date.UTC(2026, 11, 23 + n)).toISOString().slice(0, 10); return ['a', 'b'].map((x) => ({ id: `${x}${n}`, name: `Item fictício ${x}${n}`, qty: '1 kg', cat: 'm', done: true, src: 'plano', when, ...(x === 'a' ? { spent: 10.1 } : {}) })); });
  assert.deepEqual(cleanShop({ items }).items, items); const m = mergeTabs('shop', { items }, { items: items.map((i) => (i.id === 'b0' ? { ...i, spent: 10.1 } : i)) }, { items });
  const datas = [...new Set(m.items.map((i) => i.when))]; assert.equal(datas.length, 5);
  assert.equal(Math.round(datas.reduce((s, w) => s + tripSpent(m.items.filter((i) => i.when === w)), 0) * 100), 5050); assert.equal(m.items.filter((i) => 'spent' in i).length, 5);
});

test('PUB-5: fila das medidas: dono, prazo, entrada hostil, e só sai o que foi enviado ou aceito', () => {
  const q = [{ date: '2026-12-20', vals: { weight_kg: 70 } }, { date: '2026-12-21', vals: { waist_cm: 84.5 } }]; assert.deepEqual(cleanBodyQueue(q), q);
  assert.deepEqual(cleanBodyQueue([null, 5, { date: 'x', vals: { weight_kg: 1 } }, { date: '2026-12-20', vals: { weight_kg: '<b>', outra: 3 } }, { date: '2026-12-20' }]), []); for (const l of [null, {}, 'x', 7]) { assert.deepEqual(cleanBodyQueue(l), []); assert.deepEqual(cleanBodyList(l), []); }
  const [r] = cleanBodyList([{ date: '2026-12-20', weight_kg: 70, x: '<b>', waist_cm: {} }, { date: '<b>' }]); assert.equal(r.weight_kg, 70); assert.equal(r.waist_cm, null); assert.equal('x' in r, false);
  const f = (o, u, d = 0) => queueFate(o, u, AGORA + d * DIA, COPY_WAIT_DAYS);
  assert.deepEqual([f(null, 'u-a'), f({ uid: 'u-a' }, 'u-a'), f({ uid: 'u-a', at: AGORA }, 'u-b'), f({ uid: 'u-a', at: AGORA }, null), f({ uid: 'u-a', at: AGORA }, 'u-a', 30), f({ uid: 'u-a', at: AGORA }, 'u-a', 31)], ['fica', 'fica', 'outra', 'fica', 'fica', 'vencida']);
  assert.deepEqual(takeSent(q, q[0]), [q[1]]); assert.deepEqual(takeSent(q, { date: '2026-12-20', vals: { weight_kg: 71 } }), q, 'corrigido no meio do envio: fica');
  // Peso que só está na pendência deste aparelho entra na fila; o que a conta tem, o de antes (apagado em outro aparelho) e o que já está na fila, não.
  assert.deepEqual(looseWeights({ '2026-12-01': 71, '2026-12-02': 72, '2026-12-03': 73, '2026-12-20': 70 }, { '2026-12-01': 71 }, { '2026-12-02': 72 }, q), [{ date: '2026-12-03', vals: { weight_kg: 73 } }]); assert.deepEqual(looseWeights(null, null, null, []), []);
  assert.deepEqual(unaccepted(q, [q[0]]), [q[1]]); assert.deepEqual(unaccepted(q, null), q);
});

test('PUB-5: a foto sobe sem pedir endereço "data:", que a política da página recusa', async () => {
  const b = photoBlob(`data:image/jpeg;base64,${Buffer.from([255, 216, 0, 1]).toString('base64')}`); assert.equal(b.type, 'image/jpeg'); assert.deepEqual([...new Uint8Array(await b.arrayBuffer())], [255, 216, 0, 1]);
  assert.doesNotMatch(readFileSync(new URL('./corpo.js', import.meta.url), 'utf8'), /fetch\(data/);
});
