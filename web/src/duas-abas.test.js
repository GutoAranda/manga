// C9: duas abas do Manga na mesma conta não perdem o que foi feito em nenhuma. Regras puras (docs.js).
// No navegador, com duas abas de verdade: scripts/duas-abas.cjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ASK_MAX, COPY_WAIT_DAYS, TAB_COPY, adoptDoc, cleanDoc, leftByButton, mergeTabs, pendingElsewhere, readCopy, retratoDaSaida, sameDoc, semOsAceitos, separaPelaHora, tabCopies, tabCopy, textoDoDoc, tripSpent, waitingCopy } from './docs.js';

const DIA = 864e5, AGORA = Date.UTC(2026, 11, 22), HOJE = 'd-2026-12-22';
const it = (id, o = {}) => ({ id, name: `Item fictício ${id}`, qty: '', cat: 'o', done: false, src: 'manual', ...o });
const shop = (...items) => ({ items });
const ids = (d) => d.items.map((i) => i.id);

test('C9: item novo de cada aba entra; o apagado não volta; o marcado segue marcado', () => {
  const base = shop(it('1'), it('2'), it('3'));
  const a = shop(it('1', { done: true }), it('2'), it('3'), it('a')), b = shop(it('1'), it('3'), it('b'));
  const m = mergeTabs('shop', base, a, b);
  assert.deepEqual(ids(m), ['1', '3', 'a', 'b']); assert.equal(m.items[0].done, true);
  assert.deepEqual(ids(mergeTabs('shop', base, b, a)).sort(), ['1', '3', 'a', 'b'], 'a ordem das abas não muda o que fica');
  assert.deepEqual(ids(mergeTabs('shop', base, shop(it('1')), shop(it('1'), it('2', { done: true }), it('3')))), ['1', '2'], 'apagado numa e alterado na outra: fica');
  assert.equal(mergeTabs('shop', base, shop(it('1', { name: 'de a' })), shop(it('1', { name: 'de b' }))).items[0].name, 'de a', 'alterado nas duas: vale a primeira');
  assert.deepEqual(ids(mergeTabs('shop', null, shop(it('1')), shop(it('2')))), ['1', '2'], 'sem base, soma: nada é tratado como apagado');
});

test('C9: invariante, em 400 sorteios: nada que uma aba criou some, nada que só uma apagou volta', () => {
  let s = 7; const r = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
  for (let v = 0; v < 400; v++) {
    const base = Array.from({ length: r(6) }, (_, i) => it(`x${i}`));
    const lado = (n) => { const fora = new Set(), l = base.filter((i) => { if (r(4)) return true; fora.add(i.id); return false; }).map((i) => (r(3) ? i : { ...i, name: `mudado ${n}` })); const novos = Array.from({ length: r(3) }, (_, i) => it(`${n}${i}`)); return { doc: shop(...l, ...novos), fora, novos: novos.map((i) => i.id), mudou: new Set(l.filter((i) => i.name === `mudado ${n}`).map((i) => i.id)) }; };
    const a = lado('a'), b = lado('b'), fica = ids(mergeTabs('shop', shop(...base), a.doc, b.doc));
    assert.equal(new Set(fica).size, fica.length); for (const id of [...a.novos, ...b.novos]) assert.ok(fica.includes(id));
    for (const { id } of base) assert.equal(fica.includes(id), !((a.fora.has(id) && !b.mudou.has(id)) || (b.fora.has(id) && !a.mudou.has(id))), id);
  }
});

test('C9: pesos por dia, dia por refeição, água, cozinha e metas', () => {
  assert.deepEqual(mergeTabs('weights', { log: { '2026-12-01': 70, '2026-12-02': 71 } }, { log: { '2026-12-01': 70, '2026-12-02': 71, '2026-12-22': 72 } }, { log: { '2026-12-01': 69 } }), { log: { '2026-12-01': 69, '2026-12-22': 72 } });
  const e = (id) => ({ id, meal: 'cafe', name: id, por: '', g: 1, kcal: 1, p: 0, c: 0, f: 0, fib: 0, na: 0 }), d = (x, p, water) => ({ entries: x.map(e), plan: p.map(e), water });
  const m = mergeTabs(HOJE, d([], ['p'], 250), d(['p'], [], 250), d(['n'], ['p'], 500)); // "comi" numa aba, água na outra
  assert.deepEqual([m.entries.map((x) => x.id), m.plan.length, m.water], [['p', 'n'], 0, 500]);
  assert.equal(mergeTabs(HOJE, null, d(['n'], [], 0), d([], [], 500)).water, 500, 'sem base, água zerada não apaga a da conta');
  const k = mergeTabs('kitchen', { recipes: [], stock: [], products: [] }, { recipes: [{ id: 'r1', name: 'R', y: 1, ing: [] }], stock: [], products: [] }, { recipes: [], stock: [], products: [{ id: 'p1', name: 'P' }], rt: { cook: [1] } });
  assert.deepEqual([k.recipes.length, k.products.length, k.rt.cook], [1, 1, [1]]);
  assert.deepEqual(mergeTabs('profile', { started: true, w: 70, h: 170 }, { started: true, w: 71, h: 170 }, { started: true, w: 70, h: 171 }), { started: true, w: 71, h: 171 });
});

test('C9: dinheiro: o valor pago da ida nunca fica em dois itens da mesma data (o Real soma os dois)', () => {
  const w = '2026-12-22', x = (id, o) => it(id, { when: w, done: true, ...o });
  // Numa aba o valor passou do item 1 para o 2; na outra, o valor do item 1 foi corrigido.
  const m = mergeTabs('shop', shop(x('1', { spent: 243.9 }), x('2')), shop(x('1', { done: false }), x('2', { spent: 243.9 })), shop(x('1', { spent: 250 }), x('2')));
  assert.equal(m.items.filter((i) => 'spent' in i).length, 1); assert.equal(tripSpent(m.items), 243.9);
  const n = mergeTabs('shop', shop(x('1'), x('2')), shop(x('1', { spent: 100 }), x('2')), shop(x('1'), x('2', { spent: 90 })));
  assert.equal(tripSpent(n.items), 100, 'valor digitado nas duas abas: vale um, nunca a soma');
  const o = mergeTabs('shop', shop(x('1')), shop(x('1', { spent: 10.1 })), shop(x('1'), it('3', { when: '2026-12-25', done: true, spent: 20.2 })));
  assert.equal(tripSpent(o.items), 30.3, 'idas de datas diferentes não se misturam');
});

test('C9: entrada torta não derruba, não apaga e não contamina', () => {
  const bom = shop(it('1'));
  for (const lixo of [null, undefined, 7, 'x', []]) { assert.deepEqual(ids(mergeTabs('shop', lixo, bom, bom)), ['1']); assert.deepEqual(ids(mergeTabs('shop', bom, bom, lixo)), ['1']); assert.deepEqual(ids(mergeTabs('shop', bom, lixo, bom)), ['1']); }
  assert.equal(mergeTabs('avisos', null, {}, {}), null); assert.equal(mergeTabs('__proto__', null, {}, {}), null);
  mergeTabs('weights', null, JSON.parse('{"log":{"__proto__":{"x":1}}}'), { log: {} }); assert.equal(({}).x, undefined);
  assert.equal(mergeTabs('shop', null, shop(it('1'), it('1', { name: 'outro' })), shop()).items.length, 2, 'id repetido não engole item');
  assert.equal(sameDoc({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 }), true, 'a ordem dos campos (que o banco muda) não conta como mudança');
  const base = shop(it('1')), antes = JSON.stringify(base); mergeTabs('shop', base, shop(), base); assert.equal(JSON.stringify(base), antes);
});

test('C9: a fila de cada aba no aparelho: grava só o que falta, com a base; de outra conta, vencida ou torta é apagada', () => {
  const c = tabCopy('u-a', ['shop', 'avisos', 'weights', 'xss<'], (id) => (id === 'shop' ? shop(it('1'), it('n')) : null), AGORA, () => shop(it('1')));
  assert.deepEqual([c.pend, Object.keys(c.docs), Object.keys(c.base), c.at], [['shop'], ['shop'], ['shop'], AGORA]);
  assert.equal(tabCopy('u-a', ['avisos'], () => ({}), AGORA), null); assert.equal(tabCopy('', ['shop'], () => shop(), AGORA), null);
  const k = (n, o) => [TAB_COPY + n, o], lista = [k('boa', c), k('outra', { ...c, uid: 'u-b' }), k('velha', { ...c, at: AGORA - (COPY_WAIT_DAYS + 1) * DIA }), k('torta', 'x'), k('nula', null), k('semdocs', { ...c, docs: [] }), ['real:pend:x', c], null];
  const r = tabCopies(lista, 'u-a', AGORA); assert.deepEqual(r.keep.map((x) => x.key), [`${TAB_COPY}boa`]); assert.deepEqual(r.drop.map((x) => x.slice(TAB_COPY.length)), ['outra', 'velha', 'torta', 'nula', 'semdocs'], 'a chave do vizinho não entra nem para apagar');
  // Adoção: só a mudança da outra aba entra. Esta aba marcou o item 1 e já enviou; a outra, parada, só incluiu o "n".
  const m = adoptDoc('shop', shop(it('1', { done: true })), c.docs.shop, false, r.keep[0].base.shop);
  assert.deepEqual(m.items.map((i) => [i.id, i.done]), [['1', true], ['n', false]]);
  assert.deepEqual(ids(adoptDoc('shop', null, c.docs.shop, false)), ['1', 'n']); assert.deepEqual(adoptDoc('shop', shop(), 'x', false), shop());
});

test('C9: aviso de saída: conta o que está fora desta aba, sem somar em dobro nem acreditar em resposta forjada', () => {
  const copia = { uid: 'u-a', pend: ['shop', 'weights', 'avisos', '<b>'] };
  assert.equal(pendingElsewhere(copia, 'u-a', ['shop'], []), 1); assert.equal(pendingElsewhere(copia, 'u-b', [], []), 0); assert.equal(pendingElsewhere(copia, 'u-a', [], [1]), 2);
  assert.equal(pendingElsewhere(null, 'u-a', [], [Infinity, -1, '3', 2, 1]), 3); assert.equal(pendingElsewhere(null, 'u-a', [], [1e9, 1e9]), ASK_MAX);
});

test('C9: a marca de "saiu pelo botão" vale só para a aba que já estava dentro, na mesma conta', () => {
  const m = { uid: 'u-a', t: 100 };
  assert.deepEqual([leftByButton(m, 'u-a', 50, 999), leftByButton(m, 'u-a', 150, 999), leftByButton(m, 'u-b', 50, 999), leftByButton(m, 'u-a', 50, 90), leftByButton('x', 'u-a', 50, 999), leftByButton(m, '', 50, 999)], [true, false, false, false, false, false]);
});

test('C9: a cópia do aparelho leva a base do que está por enviar e o que a pessoa mandou apagar; cópia antiga segue valendo', () => {
  const o = { uid: 'u-a', pend: ['shop', 'weights'], base: { shop: shop(it('1')), profile: { started: true } }, wiped: ['weights', 'kitchen'], days: {}, weights: {}, shop: shop(it('1'), it('2')) };
  const w = waitingCopy(o, AGORA); assert.deepEqual([Object.keys(w.base), w.wiped], [['shop'], ['weights']], 'enxuta: só dos documentos que esperam');
  const r = readCopy(JSON.stringify(w), 'u-a', AGORA); assert.deepEqual([ids(r.base.shop), r.wiped], [['1'], ['weights']]);
  assert.equal(readCopy(JSON.stringify({ uid: 'u-a', pend: ['shop'], shop: shop() }), 'u-a').base, undefined);
});

test('C9: o app não grava mais documento inteiro por cima da conta, e apaga as filas de todas as abas ao sair', () => {
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  assert.match(app, /if\(id==='avisos'\)await c\.doc\(id\)\.set\(clone\(body\(id\)\)\);else await sendDoc\(c,id\)/);
  assert.match(app, /\.update\(\{data:b,[^}]*\}\)\.eq\('user_id',uid\)\.eq\('id',id\)\.eq\('updated_at',seen\)/, 'gravação só se a conta está como foi lida');
  assert.match(app, /if\(byButton\)wipeAccepted\(docs\);else dropIdleCopy\(\)/, 'só o que foi visto no aviso (LEO-17)');
});

test('LEO-17: a saída pelo botão apaga só o que estava no aviso; item, dia, peso e pedido de apagar que vieram depois ficam', () => {
  const doc = (...x) => shop(...x), fila = (n, docs, base) => [TAB_COPY + n, { uid: 'u-a', at: AGORA, pend: Object.keys(docs), docs, ...(base ? { base } : {}) }];
  const copia = (o) => ({ uid: 'u-a', pend: [], days: {}, weights: {}, kit: {}, shop: doc(it('conta')), ...o });
  // O aviso mostrou a lista com o item "visto". Durante a saída, a outra aba incluiu "novo" e um peso.
  const antes = copia({ pend: ['shop', 'avisos'], shop: doc(it('visto')) }), visto = retratoDaSaida(antes, [fila('b', { shop: doc(it('visto')) }, { shop: doc() })], 'u-a', AGORA);
  assert.equal(new Set(visto.map(String)).size, 1, 'o mesmo documento na cópia inteira e na fila da aba tem o mesmo texto');
  const limpo = semOsAceitos(antes, [fila('b', { shop: doc(it('visto')) })], visto, AGORA); assert.deepEqual(limpo, { copy: null, items: [[`${TAB_COPY}b`, null]] }, 'nada mudou: some tudo');
  const depois = copia({ pend: ['shop', 'weights'], shop: doc(it('visto')), weights: { '2026-12-22': 70 }, base: { shop: doc(), weights: { log: {} } } });
  const r = semOsAceitos(depois, [fila('b', { shop: doc(it('visto'), it('novo')), [HOJE]: { entries: [], plan: [], water: 250 } }), fila('c', { shop: doc(it('visto')), weights: { log: { '2026-12-22': 70 } } }, { shop: doc(), weights: { log: {} } })], visto, AGORA);
  assert.deepEqual([r.copy.pend, r.copy.weights, r.copy.shop, Object.keys(r.copy.base), r.copy.wait], [['weights'], { '2026-12-22': 70 }, undefined, ['weights'], 1], 'da cópia sai a lista vista e fica o peso novo');
  assert.deepEqual(r.items.map(([k, v]) => [k, v.pend, Object.keys(v.base)]), [[`${TAB_COPY}c`, ['weights'], ['weights']]], 'fila com lista e dia novos fica como está; a da outra aba perde só a lista vista');
  // Pedido de apagar feito durante a saída: não é a mesma coisa que o documento que o aviso mostrou.
  const apaga = copia({ pend: ['shop'], shop: doc(it('visto')), base: {}, wiped: ['shop'] }); assert.deepEqual(semOsAceitos(apaga, [], visto, AGORA).copy.wiped, ['shop']);
  assert.equal(semOsAceitos(apaga, [], retratoDaSaida(apaga, [], 'u-a', AGORA), AGORA).copy, null);
  // Sem nada no aviso, tudo o que aparecer depois fica; de outra conta não entra no retrato; torta e vencida saem.
  assert.deepEqual(retratoDaSaida(antes, [], 'u-b', AGORA), []); assert.deepEqual(retratoDaSaida(null, null, '', AGORA), []);
  assert.deepEqual(semOsAceitos(depois, [[`${TAB_COPY}x`, 'torta']], [], AGORA).items, [[`${TAB_COPY}x`, null]]); assert.deepEqual(semOsAceitos(depois, [], [], AGORA).copy.pend, ['shop', 'weights']);
  assert.equal(textoDoDoc(HOJE, null), textoDoDoc(HOJE, { entries: [], plan: [], water: 0 }), 'dia vazio é o mesmo na memória e na cópia'); assert.ok(cleanDoc('shop', doc()));
});
test('LEO-17: a aba que sai porque outra apertou Sair separa a própria fila pela hora do aviso; sem hora, fica', () => {
  const at = new Map([['shop', 100], ['weights', 201], ['profile', 200]]);
  assert.deepEqual(separaPelaHora(['shop', 'weights', 'profile', HOJE], at, 200), { antes: ['shop', 'profile'], depois: ['weights', HOJE] });
  assert.deepEqual(separaPelaHora(['shop'], at, undefined), { antes: [], depois: ['shop'] }); assert.deepEqual(separaPelaHora([], null, 1), { antes: [], depois: [] });
});

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
const temas = css.slice(0, css.indexOf('*{box-sizing')); // só os três blocos de cores do tema
test('MANGA-1: calorias do dia legíveis nos dois temas: fundo do cartão, texto e anel com a cor de texto do tema (4,5:1 ou mais)', () => {
  const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }, cores = (n) => [...temas.matchAll(new RegExp(`(?:^\\s+|;)--${n}:(#[0-9A-F]{6});`, 'gm'))].map((m) => m[1]);
  const [sf, ink, mut] = ['sf', 'ink', 'mut'].map(cores); assert.deepEqual([sf.length, ink.length, mut.length], [3, 3, 3], 'claro, escuro do aparelho e escuro escolhido');
  sf.forEach((f, i) => { assert.ok(cr(f, ink[i]) >= 4.5, `texto ${ink[i]} sobre ${f}`); assert.ok(cr(f, mut[i]) >= 4.5, `apoio ${mut[i]} sobre ${f}`); });
  assert.doesNotMatch(css, /hero4\{[^}]*(?:background|[;{]color|--hero-ink):/, 'o cartão não troca o fundo nem a cor sozinho');
});
test('MANGA-2: o que está escondido fica escondido, e sem conta a tela de entrada não registra nada', () => {
  assert.match(css, /^\[hidden\]\{display:none!important\}/m);
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  assert.match(app, /const FORA=new Set\(\['waitask','waitkeep','waitdrop'\]\);/); assert.match(app, /\(!started&&!FORA\.has\(b\.dataset\.a\)\)/); assert.match(app, /if\(!started&&f!=='login'\)return/);
});
