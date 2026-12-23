// Regras de dados do Manga que não dependem da tela: o formato de cada documento, a cópia guardada no aparelho,
// a ida ao mercado (valor pago) e a leitura do que o Real reservou. Tudo função pura, com teste em docs.test.js.

import { cleanBodyList } from './corpo-copia.js';

export const MAX_MONEY = 9999999.99;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const isDate = (s) => typeof s === 'string' && DATE.test(s);
const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const arr = (v) => (Array.isArray(v) ? v : []);
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
const numv = (v, min = 0, max = 1e7) => { const x = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : 0; };
/** Identificador: só letras, números e - _ . : (é o que o app gera). Entra em atributo de HTML, então nada além disso passa. */
const idv = (v) => str(v, 64).replace(/[^A-Za-z0-9_.:-]/g, '');
const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
export const validSpent = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX_MONEY;

/* ---------- formato dos documentos ----------
   Tudo que vem de fora (a conta e a cópia do aparelho) passa por aqui antes de chegar à tela: número vira número,
   texto é cortado, identificador perde o que não é de identificador, campo desconhecido não entra. Nada é recusado
   por inteiro: o que dá para aproveitar fica. */
const CATS = ['h', 'a', 'l', 'm', 'p', 'b', 'c', 'o'];
const NUT = ['kcal', 'p', 'c', 'f', 'fib', 'na'];
const nutv = (e, o = {}) => { NUT.forEach((k) => { o[k] = numv(e[k], 0, 1e6); }); return o; };

function entry(e, i) {
  if (!obj(e)) return null;
  const o = nutv(e, { id: idv(e.id) || 'e' + i, meal: idv(e.meal), name: str(e.name, 120), g: numv(e.g, 0, 1e5), por: str(e.por, 80) });
  if (e.rid != null) { o.rid = idv(e.rid); if (e.pn != null) o.pn = numv(e.pn, 0, 1000); }
  if (typeof e.fn === 'string') o.fn = str(e.fn, 120);
  if (e.taco != null) o.taco = Math.round(numv(e.taco, 0, 1e5));
  if (e.est) o.est = 1;
  if (e.estq) o.estq = 1;
  return o;
}
const list = (v, f) => arr(v).map(f).filter(Boolean);

/** Um dia. `pm` (opcional) diz de qual plano a semana-modelo já foi copiada para ele: sem isso, os itens do plano entrariam de novo. */
export function cleanDay(b) { b = obj(b) ? b : {}; const o = { entries: list(b.entries, entry), plan: list(b.plan, entry), water: numv(b.water, 0, 20000) }, pm = idv(b.pm); if (pm) o.pm = pm; return o; }

export function cleanProfile(b) {
  if (!obj(b)) return null;
  const o = { started: !!b.started };
  if (b.sex === 'm' || b.sex === 'f') o.sex = b.sex;
  [['age', 0, 130], ['h', 0, 260], ['w', 0, 400], ['act', 1, 2.5], ['goal', -2000, 2000]].forEach(([k, lo, hi]) => { if (b[k] != null) o[k] = numv(b[k], lo, hi); });
  if (b.tdee != null) o.tdee = numv(b.tdee, 0, 20000) || null;
  if (obj(b.t) && numv(b.t.kcal) > 0) o.t = { kcal: numv(b.t.kcal, 1, 20000), p: numv(b.t.p, 0, 2000), c: numv(b.t.c, 0, 5000), f: numv(b.t.f, 0, 2000), fib: numv(b.t.fib, 0, 500), water: numv(b.t.water, 0, 20000), base: numv(b.t.base, 0, 20000), floored: !!b.t.floored };
  if (typeof b.manual === 'boolean') o.manual = b.manual; // metas definidas à mão: valem no lugar do cálculo
  return o;
}

export function cleanWeights(b) {
  const o = {}, log = obj(b) && obj(b.log) ? b.log : {};
  for (const k of Object.keys(log)) { const v = numv(log[k], 0, 1000); if (isDate(k) && v > 0) o[k] = v; }
  return o;
}

/* Refeições da pessoa (quantas e com os nomes que quiser). O app para em 12; a soma de dois aparelhos pode passar disso. */
const MEAL_NAME = 40; // a tela corta antes disso
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
function mealRow(m) {
  if (!obj(m) || !idv(m.id) || !str(m.name, MEAL_NAME).trim()) return null;
  return { id: idv(m.id), name: str(m.name, MEAL_NAME), time: HM.test(m.time) ? m.time : '', ...(typeof m.short === 'string' && m.short ? { short: str(m.short, MEAL_NAME) } : {}) };
}
/* Plano: início, duração em semanas, semana-modelo por dia da semana (`sem`, 0 a 6) e "já cozinhei" (`cooked`). Os itens do
   modelo não têm id: cada dia dá o seu (isModel). Plano só com a data de início (versão anterior) também vale. */
function planRow(p) {
  if (!obj(p)) return null;
  const o = {}, id = idv(p.id);
  if (id) o.id = id;
  if (isDate(p.start) && !Number.isNaN(Date.parse(p.start))) o.start = p.start;
  if (p.weeks != null) o.weeks = Math.round(numv(p.weeks, 1, 52)) || 8;
  if (obj(p.sem)) { o.sem = {}; for (let d = 0; d < 7; d++) { const l = list(p.sem[d], entry).map(({ id: _, ...e }) => e); if (l.length) o.sem[d] = l; } }
  if (p.cooked != null) o.cooked = !!p.cooked;
  return Object.keys(o).length ? o : null;
}
/** O item de um dia veio da semana-modelo do plano? O id é feito da data e da posição, igual em todo aparelho. */
export const isModel = (id) => typeof id === 'string' && /^t\d{8}-\d+$/.test(id);

const days = (v) => [...new Set(arr(v).map((x) => Math.round(numv(x, -1, 7))).filter((x) => x >= 0 && x <= 6))];
export function cleanKit(b) {
  b = obj(b) ? b : {};
  const o = {
    recipes: list(b.recipes, (r, i) => (obj(r) ? { id: idv(r.id) || 'u-' + i, name: str(r.name, 80), y: Math.max(1, Math.round(numv(r.y, 1, 1000))), ing: arr(r.ing).filter((x) => Array.isArray(x) && typeof x[0] === 'string').map((x) => [str(x[0], 120), numv(x[1], 0, 1e5)]), ...(r.custom ? { custom: 1 } : {}) } : null)),
    stock: list(b.stock, (s, i) => (obj(s) ? { id: idv(s.id) || 's' + i, rid: idv(s.rid), name: str(s.name, 120), left: numv(s.left, 0, 1000), made: isDate(s.made) ? s.made : '2000-01-01', loc: s.loc === 'frz' ? 'frz' : 'gel', per: nutv(obj(s.per) ? s.per : {}, { g: numv(obj(s.per) ? s.per.g : 0, 0, 1e5) }) } : null)),
    products: list(b.products, (p, i) => (obj(p) ? { id: idv(p.id) || 'p-' + i, name: str(p.name, 80) || 'Produto', k: numv(p.k, 0, 1e4), p: numv(p.p, 0, 1e4), c: numv(p.c, 0, 1e4), f: numv(p.f, 0, 1e4), fb: numv(p.fb, 0, 1e4), na: numv(p.na, 0, 1e6), pg: numv(p.pg, 0, 1e5) || 100, pk: numv(p.pk, 0, 1e5), ean: str(p.ean, 20).replace(/\D/g, ''), ...(CATS.includes(p.cat) ? { cat: p.cat } : {}) } : null)),
  };
  if (obj(b.rt)) {
    const rt = {}, cook = days(b.rt.cook), shop = days(b.rt.shop);
    if (cook.length) rt.cook = cook;
    if (shop.length) rt.shop = shop;
    if ([7, 14, 28].includes(Number(b.rt.buy))) rt.buy = Number(b.rt.buy); // período que uma ida ao mercado cobre, em dias
    if (obj(b.rt.av)) { rt.av = {}; for (const k of Object.keys(b.rt.av)) if (/^[a-z]{1,12}$/.test(k)) rt.av[k] = !!b.rt.av[k]; }
    o.rt = rt;
  }
  const meals = list(b.meals, mealRow), plano = planRow(b.plano), fdel = [...new Set(arr(b.fdel).filter((x) => Number.isSafeInteger(x) && x > 0))];
  if (meals.length) o.meals = meals;
  if (plano) o.plano = plano;
  if (fdel.length) o.fdel = fdel; // fotos do corpo excluídas: não voltam de outro aparelho
  if (b.corpo) o.corpo = 1; // os pesos antigos já subiram para o registro que o Aranda também usa
  return o;
}

/** Item da lista de compras. `when` (data da ida) e `spent` (quanto custou a ida, em reais) são opcionais. */
function shopItem(i, n) {
  if (!obj(i)) return null;
  const o = { id: idv(i.id) || 'i' + n, name: str(i.name, 80), qty: str(i.qty, 40), cat: CATS.includes(i.cat) ? i.cat : 'o', done: !!i.done, src: i.src === 'plano' ? 'plano' : 'manual' };
  if (isDate(i.when)) o.when = i.when;
  if (validSpent(i.spent)) o.spent = r2(i.spent);
  return o;
}
export function cleanShop(b) { return { items: list(obj(b) ? b.items : [], shopItem) }; }

/** Ids de documento que o Manga grava na conta. */
export const docId = (id) => typeof id === 'string' && (['profile', 'weights', 'kitchen', 'shop', 'avisos'].includes(id) || (id.startsWith('d-') && isDate(id.slice(2))));

/* ---------- cópia do aparelho (localStorage "manga:v1") ----------
   A cópia leva o id da conta que a gravou (`uid`) e os documentos alterados que ainda não chegaram à conta (`pend`).
   Só a mesma conta lê a cópia. Cópia de outra conta, ou sem dono (de versão antiga), é descartada.
   Sem sessão (saíram por outro app do mesmo endereço, a sessão venceu, ou o app abriu deslogado), a cópia não fica
   inteira no aparelho: ou some, ou vira a cópia enxuta de `waitingCopy`, com prazo. É a regra do Real (logic.js). */
const hasData = (o) => !!(o.profile || Object.keys(o.days || {}).length || Object.keys(o.weights || {}).length || (o.shop?.items || []).length || (o.kit?.stock || []).length || (o.kit?.recipes || []).length || (o.kit?.products || []).length);

/**
 * Lê a cópia para a conta `uid`. Devolve { copy, pend } quando a cópia é dela, ou { drop } com o motivo:
 * 'outra' (é de outra conta), 'semdono' (versão antiga; `had` diz se havia dado dentro), 'ruim' (não é o que o app grava)
 * ou 'vencida' (cópia que esperava a conta e passou do prazo de COPY_WAIT_DAYS dias). `now` é o relógio, em ms.
 */
export function readCopy(raw, uid, now = Date.now()) {
  if (raw == null) return {};
  let o; try { o = JSON.parse(raw); } catch (e) { return { drop: 'ruim' }; }
  if (!obj(o)) return { drop: 'ruim' };
  if (typeof o.uid !== 'string' || !o.uid) return { drop: 'semdono', had: hasData(o) };
  if (!uid || o.uid !== uid) return { drop: 'outra' };
  if (o.wait && !waitingCopy(o, now)) return { drop: 'vencida' };
  const ds = {}; for (const k of Object.keys(obj(o.days) ? o.days : {})) if (isDate(k)) ds[k] = cleanDay(o.days[k]);
  return { copy: { profile: cleanProfile(o.profile), days: ds, weights: cleanWeights({ log: o.weights }), kit: cleanKit(o.kit), shop: cleanShop(o.shop) }, pend: arr(o.pend).filter(docId), wait: !!o.wait, ...(Array.isArray(o.corpo) ? { corpo: cleanBodyList(o.corpo) } : {}), ...(obj(o.base) ? { base: cleanBase(o.base), wiped: arr(o.wiped).filter(docId) } : {}) };
}

/**
 * Junta o documento da conta (`remote`) com o que a pessoa registrou no aparelho ANTES de a conta responder (`local`),
 * quando o aparelho não tinha esse documento inteiro: cópia enxuta (só o que faltava enviar) ou aparelho sem cópia.
 * Nesses casos a tela abriu com o documento vazio, e gravar `local` por cima apagava o que a conta tinha: a pessoa
 * registrava 1 peso e sobrava 1 de 11 (R5-07d, achado do Léo). Aqui nada da conta sai: o que é novo entra, e no que os
 * dois têm (mesmo dia de peso, mesmo id de item) vale o do aparelho, que é o mais recente.
 * - weights: os dias dos dois; shop, kitchen e dia: listas juntadas por id; água do dia: a do aparelho, se houver;
 * - kitchen: também as refeições (por id), a rotina (campo a campo) e as fotos excluídas (a soma das duas listas);
 * - profile: os campos da conta, com os do aparelho por cima (quem só saiu do dia de exemplo não apaga as metas).
 * `local` vazio devolve `remote` (nunca apaga a conta por engano); `remote` vazio devolve `local`. Não altera nenhum dos dois.
 */
export function mergeLate(id, remote, local) {
  if (!obj(local)) return obj(remote) ? remote : null;
  if (!obj(remote)) return local;
  const byId = (a, b) => { const m = new Map(); let n = 0; for (const x of [...arr(a), ...arr(b)]) if (obj(x)) m.set(typeof x.id === 'string' && x.id ? x.id : `sem-id-${n++}`, x); return [...m.values()]; };
  if (id === 'weights') return { log: { ...(obj(remote.log) ? remote.log : {}), ...(obj(local.log) ? local.log : {}) } };
  if (id === 'shop') return { ...remote, ...local, items: byId(remote.items, local.items) };
  if (id === 'kitchen') return { ...remote, ...local, recipes: byId(remote.recipes, local.recipes), stock: byId(remote.stock, local.stock), products: byId(remote.products, local.products), ...(remote.meals || local.meals ? { meals: byId(remote.meals, local.meals) } : {}), ...(remote.rt || local.rt ? { rt: { ...remote.rt, ...local.rt } } : {}), ...bothDel(remote, local) };
  if (id === 'profile') return { ...remote, ...local };
  if (typeof id === 'string' && id.startsWith('d-')) return { ...remote, ...local, entries: byId(remote.entries, local.entries), plan: byId(remote.plan, local.plan), water: local.water || remote.water || 0 };
  return local;
}
/** Fotos excluídas em qualquer um dos lados: exclusão nunca se desfaz na soma. */
const bothDel = (a, b) => { const l = [...new Set([...arr(a.fdel), ...arr(b.fdel)])]; return l.length ? { fdel: l } : {}; };
/**
 * Pendência de uma cópia antiga, gravada por versão que não conhecia os campos novos e não guardava a base. Vale o
 * documento do aparelho (`local`), como antes, mas o campo que ele NÃO TEM e a conta tem fica: a versão antiga não o
 * apagou, só não sabia dele. Não altera nenhum dos dois.
 */
export function keepNew(id, remote, local) {
  const r = cleanDoc(id, remote), l = cleanDoc(id, local);
  if (!r || !l) return l ?? r;
  if (id === 'kitchen') return { ...only(r, ['meals', 'plano', 'corpo']), ...l, ...(r.rt || l.rt ? { rt: { ...only(r.rt, ['buy']), ...l.rt } } : {}), ...bothDel(r, l) };
  if (id === 'profile') return 'manual' in l || !sameDoc(r.t, l.t) ? l : { ...only(r, ['manual']), ...l };
  if (id.startsWith('d-')) return { ...only(r, ['pm']), ...l };
  return l;
}
const only = (o, ks) => Object.fromEntries(ks.filter((k) => obj(o) && k in o).map((k) => [k, o[k]]));

/** Por quantos dias a cópia com alteração por enviar espera, no aparelho, a mesma conta voltar. */
export const COPY_WAIT_DAYS = 30; // suposição: aguardando decisão do dono
const WAIT_DOCS = { profile: 'profile', weights: 'weights', kitchen: 'kit', shop: 'shop' }; // id do documento -> campo da cópia

/**
 * O que fica guardado no aparelho quando a sessão acaba (ou o app abre sem sessão) e há alteração que não chegou à conta.
 * `o` é a cópia como está no aparelho (manga:v1, já lida do JSON); `now`, o relógio em ms. Devolve a cópia enxuta, ou
 * null quando não há o que esperar (aí quem chama apaga a chave):
 * - fica só o que falta enviar: o id da conta (`uid`), a lista `pend` e o conteúdo dos documentos dela. Perfil, peso,
 *   alimentação, cozinha e compras que a conta já tem saem: sem sessão, o aparelho não guarda o que a conta já guarda;
 * - "avisos" não conta nem fica (é recalculado). Documento pendente sem conteúdo fica só com o id: é um pedido de apagar
 *   que ainda não chegou à conta ("Apagar todos os meus dados" feito sem conexão);
 * - leva a marca `wait` e a data em que começou a esperar (`at`). Reler não renova a data. Passados COPY_WAIT_DAYS
 *   dias, devolve null: a alteração não enviada é descartada;
 * - sem dono ou sem nada pendente: null.
 * Não altera `o`.
 */
export function waitingCopy(o, now) {
  if (!obj(o) || typeof o.uid !== 'string' || !o.uid || !Array.isArray(o.pend)) return null;
  const at = o.wait && Number.isFinite(o.at) && o.at > 0 && o.at <= now ? o.at : now;
  if (now - at > COPY_WAIT_DAYS * 864e5) return null;
  const out = { uid: o.uid, pend: [], wait: 1, at, days: {} };
  for (const id of new Set(o.pend.filter((x) => docId(x) && x !== 'avisos'))) {
    out.pend.push(id);
    if (id.startsWith('d-')) { const k = id.slice(2); if (obj(o.days) && Object.hasOwn(o.days, k) && obj(o.days[k])) out.days[k] = o.days[k]; }
    else if (obj(o[WAIT_DOCS[id]])) out[WAIT_DOCS[id]] = o[WAIT_DOCS[id]];
  }
  // Como a conta estava antes da alteração (só dos documentos que esperam) e o que a pessoa mandou apagar por inteiro.
  if (obj(o.base)) { const b = cleanBase(o.base); out.base = {}; for (const id of out.pend) if (Object.hasOwn(b, id)) out.base[id] = b[id]; out.wiped = arr(o.wiped).filter((id) => out.pend.includes(id)); }
  return out.pend.length ? out : null;
}
/** Até que dia (AAAA-MM-DD, no fuso do aparelho) a cópia enxuta `w` espera a conta. */
export function waitUntil(w) { const d = new Date(w.at + COPY_WAIT_DAYS * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

/**
 * A cópia guarda alteração que ainda não foi enviada, dentro do prazo de espera? Só conta se tiver dono; "avisos"
 * sozinho não conta (é recalculado). A regra está em waitingCopy.
 */
export function copyPending(raw, now = Date.now()) {
  try { return !!waitingCopy(JSON.parse(raw || 'null'), now); } catch (e) { return false; }
}

/* ---------- duas abas (OF-R7; é a correção R5-04a do Real, logic.js de lá) ----------
   A cópia inteira (manga:v1) é uma só para todas as abas, e a última que grava vence: a aba que gravava depois apagava
   da cópia a pendência da outra, e o botão Sair de uma aba apagava, sem aviso, o que a outra ainda não tinha enviado.
   Por isso cada aba guarda TAMBÉM, numa chave só dela (TAB_COPY + id da aba), o que ela tem por enviar. */
/** Começo do nome das chaves em que cada aba guarda, no aparelho, o que ela tem por enviar (manga:pend:<aba>). */
export const TAB_COPY = 'manga:pend:';
/** Teto de quantas alterações o aviso de saída conta (resposta forjada no canal entre abas não vira "Infinity"). */
export const ASK_MAX = 500;
/**
 * O que UMA aba guarda no aparelho sobre a própria fila de envio.
 * - `uid`: a conta; `ids`: os documentos na fila desta aba; `get(id)`: o documento como está na memória;
 * - `at`: desde quando esta fila espera (ms). Adotar a fila de outra aba mantém a data mais antiga (não renova o prazo).
 * - `base(id)`: como a conta estava quando a pessoa começou a mexer nele (é o que diz o que foi MUDADO; ver mergeTabs).
 * Devolve { uid, at, pend, docs, base? } só com o que falta enviar, ou null se não há nada (aí quem chama apaga a chave).
 * "avisos" não entra (é recalculado). Documento sem conteúdo (pedido de apagar) não entra: esse pedido segue só em manga:v1.
 */
export function tabCopy(uid, ids, get, at, base = () => null) {
  if (typeof uid !== 'string' || !uid) return null;
  const out = { uid, at, pend: [], docs: {} };
  for (const id of new Set([...(ids || [])].filter((x) => docId(x) && x !== 'avisos'))) { const b = get(id), was = base(id); if (obj(b)) { out.pend.push(id); out.docs[id] = b; if (obj(was)) (out.base ??= {})[id] = was; } }
  return out.pend.length ? out : null;
}
/**
 * Lê as filas que as abas deixaram no aparelho. `items` é a lista [chave, valor já lido do JSON] das chaves TAB_COPY;
 * `uid` é a conta de quem pergunta ('' ou null = ninguém entrou: só se olha o formato e o prazo); `now`, o relógio (ms).
 * Devolve { keep: [{ key, uid, at, pend, docs, base }], drop: [chave] }:
 * - `drop`: valor torto, sem dono, de outra conta (quando há conta), vencido (mais de COPY_WAIT_DAYS dias) ou sem
 *   documento que sirva. Quem chama apaga essas chaves: nada disso é adotado, nunca;
 * - `keep`: filas da mesma conta dentro do prazo, só com id de documento do Manga e corpo que é objeto (o conteúdo ainda
 *   passa pelo conferente de quem chama: cleanDay, cleanShop...). Data no futuro vale `now`, como em waitingCopy.
 * Não altera nada.
 */
export function tabCopies(items, uid, now) {
  const keep = [], drop = [];
  for (const it of Array.isArray(items) ? items : []) {
    const key = Array.isArray(it) ? it[0] : null, o = Array.isArray(it) ? it[1] : null;
    if (typeof key !== 'string' || !key.startsWith(TAB_COPY)) continue;
    const at = obj(o) && Number.isFinite(o.at) && o.at > 0 && o.at <= now ? o.at : now;
    if (!obj(o) || typeof o.uid !== 'string' || !o.uid || (uid && o.uid !== uid) || !Array.isArray(o.pend) || !obj(o.docs) || now - at > COPY_WAIT_DAYS * 864e5) { drop.push(key); continue; }
    const docs = {}, pend = [];
    for (const id of new Set(o.pend.filter((x) => docId(x) && x !== 'avisos'))) { const b = Object.hasOwn(o.docs, id) ? o.docs[id] : null; if (obj(b)) { pend.push(id); docs[id] = b; } }
    if (pend.length) keep.push({ key, uid: o.uid, at, pend, docs, base: cleanBase(o.base) }); else drop.push(key);
  }
  return { keep, drop };
}
/** Passa o documento `b` pelo conferente do tipo dele (o mesmo da conta e da cópia), já no formato que vai para a conta. */
export function cleanDoc(id, b) {
  if (!docId(id) || id === 'avisos' || !obj(b)) return null;
  if (id === 'profile') return cleanProfile(b);
  if (id === 'weights') return { log: cleanWeights(b) };
  if (id === 'kitchen') return cleanKit(b);
  if (id === 'shop') return cleanShop(b);
  return cleanDay(b);
}
/** As bases guardadas no aparelho (id -> documento como a conta estava), pelo mesmo conferente; o que não serve não entra. */
function cleanBase(o) {
  const out = {};
  if (obj(o)) for (const id of Object.keys(o)) { const b = docId(id) ? cleanDoc(id, o[id]) : null; if (b) out[id] = b; }
  return out;
}
/** Texto igual para conteúdo igual, em qualquer ordem de campos (o banco devolve os campos em outra ordem). */
const canon = (v) => (Array.isArray(v) ? `[${v.map(canon).join()}]` : obj(v) ? `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join()}}` : JSON.stringify(v) ?? 'null');
export const sameDoc = (a, b) => canon(a) === canon(b);
/** Junta dois conjuntos (Map chave -> valor) que saíram do mesmo ponto `base`: o que cada lado mudou vale; nos dois, vale `a`. */
function merge3(base, a, b) {
  const out = new Map(), kept = (k, v) => base.has(k) && canon(base.get(k)) === canon(v); // este lado não mexeu
  for (const [k, v] of a) { if (b.has(k)) out.set(k, kept(k, v) ? b.get(k) : v); else if (!kept(k, v)) out.set(k, v); } // só em `a`: ou é novo, ou `b` apagou o que `a` não mexeu
  for (const [k, v] of b) if (!a.has(k) && !kept(k, v)) out.set(k, v);
  return out;
}
const byField = (o) => new Map(Object.entries(obj(o) ? o : {}));
/** Lista como Map por id; id repetido na mesma lista ganha a posição, para nenhum item engolir outro. */
const byItem = (v) => { const m = new Map(); for (const x of arr(v)) { let k = x.id; for (let n = 2; m.has(k); n++) k = `${x.id} ${n}`; m.set(k, x); } return m; };
/* O dia que os dois lados copiaram do MESMO plano (`pm` igual) partiu dos mesmos itens, com os mesmos ids. O item que só um
   lado ainda tem foi comido ou tirado no outro: entra na base, para não voltar. */
const planBase = (o, x, y) => (x.pm && x.pm === y.pm && o?.pm !== x.pm ? [...arr(o?.plan), ...byItem([...y.plan, ...x.plan].filter((e) => isModel(e.id))).values()] : o?.plan);
/* Plano trocado (ou apagado) num lado vale sobre um simples "já cozinhei" do outro. Trocado nos dois: vale o de `a`. */
function mergePlan(o, a, b) {
  const novo = (p) => !!o && p?.id !== o.id;
  if (o && novo(a) !== novo(b)) return novo(a) ? a : b;
  return a && b && a.id === b.id ? Object.fromEntries(merge3(byField(o), byField(a), byField(b))) : a ?? b;
}
/**
 * Duas abas mexeram no MESMO documento a partir de `base` (como a conta estava antes). Devolve o documento com o que as
 * duas fizeram: item novo de qualquer lado entra, item alterado fica alterado, item apagado de um lado e não mexido no
 * outro sai (sem a base ele voltaria). Alterado nos dois lados: vale `a`. Apagado de um lado e alterado no outro: fica.
 * Sem `base` nada é tratado como apagado: é a soma dos dois. Listas são juntadas por id, pesos por dia, o resto por campo.
 * Os três passam pelo conferente. Não altera nenhum.
 */
export function mergeTabs(id, base, a, b) {
  const [o, x, y] = [base, a, b].map((d) => cleanDoc(id, d));
  if (!x || !y) return x ?? y;
  if (id === 'weights') return { log: Object.fromEntries(merge3(byField(o?.log), byField(x.log), byField(y.log))) };
  const lists = id === 'shop' ? ['items'] : id === 'kitchen' ? ['recipes', 'stock', 'products', ...(x.meals || y.meals ? ['meals'] : [])] : id === 'profile' ? [] : ['entries', 'plan'];
  // Campos juntados à parte: a rotina, campo a campo; o plano, inteiro; as fotos excluídas, somadas; e as metas com a marca de "à mão", que só valem juntas.
  const apart = id === 'kitchen' ? ['rt', 'plano', 'fdel'] : id === 'profile' ? ['t', 'manual'] : [];
  const rest = (d) => { const m = byField(d); [...lists, ...apart].forEach((k) => m.delete(k)); if (id === 'profile' && d && (d.t || 'manual' in d)) m.set('metas', only(d, ['t', 'manual'])); return m; };
  const was = rest(o); if (!o && 'water' in x) was.set('water', 0); // sem base, água zerada é "não mexi", não "apaguei"
  const out = Object.fromEntries(merge3(was, rest(x), rest(y)));
  if (out.metas) { Object.assign(out, out.metas); delete out.metas; }
  for (const k of lists) out[k] = [...merge3(byItem(k === 'plan' ? planBase(o, x, y) : o?.[k]), byItem(x[k]), byItem(y[k])).values()];
  if (id === 'kitchen') {
    if (x.rt || y.rt) out.rt = Object.fromEntries(merge3(byField(o?.rt), byField(x.rt), byField(y.rt)));
    const p = mergePlan(o?.plano, x.plano, y.plano); if (p) out.plano = p;
    Object.assign(out, bothDel(x, y));
  }
  if (id === 'shop') { // o valor pago da ida fica em UM item só: dois itens com valor na mesma data somariam em dobro no Real
    const paid = new Map(); // data -> id do item que fica com o valor (o de `a`, quando ele tem)
    for (const i of [...x.items, ...out.items]) if ('spent' in i && !paid.has(i.when) && out.items.some((j) => j.id === i.id && 'spent' in j)) paid.set(i.when, i.id);
    out.items = out.items.map((i) => { if (!('spent' in i) || paid.get(i.when) === i.id) return i; const { spent, ...rest1 } = i; return rest1; });
  }
  return out;
}
/**
 * Adotar o documento que outra aba deixou por enviar (`theirs`, feito a partir de `base`) quando esta aba tem `mine`.
 * Entra só o que a outra aba mudou (mergeTabs). Mudado nas duas: vale o desta aba se ela também tem alteração por enviar
 * nesse documento (`mineDirty`); senão vale o da outra, que é o mais novo. Sem nada que sirva em `theirs`, devolve `mine`.
 */
export function adoptDoc(id, mine, theirs, mineDirty, base = null) {
  const t = cleanDoc(id, theirs);
  if (!t) return obj(mine) ? mine : null;
  if (!obj(mine)) return t;
  return mineDirty ? mergeTabs(id, base, mine, t) : mergeTabs(id, base, t, mine);
}
/**
 * A sessão em que esta aba estava foi encerrada pelo botão Sair (de qualquer aba do Manga)? `mark` é a marca que o botão
 * grava no aparelho antes de sair ({ uid, t }: id da conta e hora, sem dado nenhum); `uid` e `since` são a conta desta
 * aba e quando ela entrou. Vale para a aba que já estava dentro na hora da marca, acorde ela quando acordar: aí nada dela
 * fica no aparelho (a pessoa foi avisada e mandou sair). Sessão aberta DEPOIS da marca não é dela. Marca torta, de outra
 * conta ou com hora no futuro não vale.
 */
export function leftByButton(mark, uid, since, now) {
  return obj(mark) && typeof uid === 'string' && !!uid && mark.uid === uid && Number.isFinite(mark.t) && Number.isFinite(since) && mark.t >= since && mark.t <= now;
}
/**
 * LEO-17: sair pelo botão apaga do aparelho só o que a pessoa viu no aviso e aceitou perder. Sem internet a saída pode
 * levar meio minuto; o que outra aba guardar nesse tempo não estava no aviso e fica à espera da conta. É a regra do Real.
 * `aceitos` são pares [id do documento, texto dele]: o retrato do que esperava envio na hora do aviso. O texto é o mesmo
 * na cópia inteira, na fila da aba e na memória; pedido de apagar ("Apagar todos os meus dados") tem texto próprio.
 */
export const textoDoDoc = (id, b, wiped = false) => `${wiped ? 'apagar ' : ''}${canon(cleanDoc(id, b ?? (typeof id === 'string' && id.startsWith('d-') ? {} : null)))}`;
const textoNaCopia = (w, id) => textoDoDoc(id, id.startsWith('d-') ? w.days[id.slice(2)] : id === 'weights' ? (w.weights ? { log: w.weights } : null) : w[WAIT_DOCS[id]], arr(w.wiped).includes(id));
/** O retrato: tudo o que espera envio no aparelho agora (a cópia inteira `copy` e as filas `items` de cada aba), da conta `uid`. */
export function retratoDaSaida(copy, items, uid, now) {
  const w = waitingCopy(copy, now), out = []; if (typeof uid !== 'string' || !uid) return out;
  if (w && w.uid === uid) for (const id of w.pend) out.push([id, textoNaCopia(w, id)]);
  for (const c of tabCopies(items, uid, now).keep) for (const id of c.pend) out.push([id, textoDoDoc(id, c.docs[id])]);
  return out;
}
/**
 * O que sobra no aparelho depois da saída pelo botão. Devolve { copy, items }: `copy` é a cópia enxuta só com o que não
 * foi aceito perder (ou null: apagar); `items`, as filas que mudam, [chave, valor novo ou null para apagar]. Fila que não
 * aparece em `items` fica como está. Documento com o mesmo id e outro conteúdo não foi aceito: fica. Não altera nada.
 */
export function semOsAceitos(copy, items, aceitos, now) {
  const viu = new Set(arr(aceitos).map(([id, t]) => `${id} ${t}`)), w = waitingCopy(copy, now), { keep, drop } = tabCopies(items, '', now), out = drop.map((k) => [k, null]);
  const so = (o, ids) => Object.fromEntries(ids.filter((id) => obj(o) && Object.hasOwn(o, id)).map((id) => [id, o[id]]));
  let copia = null;
  if (w) {
    const pend = w.pend.filter((id) => !viu.has(`${id} ${textoNaCopia(w, id)}`));
    if (pend.length) {
      copia = { uid: w.uid, pend, wait: 1, at: w.at, days: so(w.days, pend.filter((id) => id.startsWith('d-')).map((id) => id.slice(2))) };
      for (const id of pend) if (WAIT_DOCS[id] && obj(w[WAIT_DOCS[id]])) copia[WAIT_DOCS[id]] = w[WAIT_DOCS[id]];
      if (w.base) { copia.base = so(w.base, pend); copia.wiped = arr(w.wiped).filter((id) => pend.includes(id)); }
    }
  }
  for (const c of keep) {
    const fica = c.pend.filter((id) => !viu.has(`${id} ${textoDoDoc(id, c.docs[id])}`)); if (fica.length === c.pend.length) continue;
    const base = so(c.base, fica);
    out.push([c.key, fica.length ? { uid: c.uid, at: c.at, pend: fica, docs: so(c.docs, fica), ...(Object.keys(base).length ? { base } : {}) } : null]);
  }
  return { copy: copia, items: out };
}
/**
 * A aba que sai porque OUTRA apertou Sair separa a própria fila pela hora do retrato (`de`): o que foi alterado até ali
 * estava no aviso; o que veio depois, não. `at` diz quando cada documento foi alterado (Map id -> ms); sem hora, fica.
 */
export function separaPelaHora(ids, at, de) {
  const antes = [], depois = []; for (const id of ids) (Number.isFinite(at?.get(id)) && at.get(id) <= de ? antes : depois).push(id);
  return { antes, depois };
}
/**
 * Antes de sair pelo botão: quantas alterações ainda não enviadas existem FORA desta aba.
 * - `copy`: a cópia do aparelho (manga:v1) ou a soma das filas das outras abas, como { uid, pend };
 * - `uid`: a conta desta aba; cópia de outra conta ou sem dono não conta;
 * - `mine`: ids que esta aba tem por enviar (já entram no aviso pela conta dela);
 * - `replies`: o que cada outra aba respondeu pelo canal (quantos documentos tem por enviar).
 * Devolve o maior dos dois sinais (falam das mesmas alterações: somar contaria em dobro), com teto ASK_MAX.
 * "avisos" não conta. Resposta que não é inteiro positivo vale zero. Não altera nada.
 */
export function pendingElsewhere(copy, uid, mine, replies) {
  const own = new Set(Array.isArray(mine) ? mine : []);
  const inCopy = obj(copy) && typeof uid === 'string' && !!uid && copy.uid === uid && Array.isArray(copy.pend)
    ? new Set(copy.pend.filter((id) => docId(id) && id !== 'avisos' && !own.has(id))).size : 0;
  let said = 0;
  for (const n of Array.isArray(replies) ? replies : []) if (Number.isInteger(n) && n > 0) said = Math.min(ASK_MAX, said + Math.min(ASK_MAX, n));
  return Math.min(ASK_MAX, Math.max(inCopy, said));
}

/* ---------- ida ao mercado ----------
   Uma ida = os itens com a mesma data na tela. O valor pago fica no próprio documento `shop`, no campo opcional
   `spent` de UM item comprado da ida (os outros ficam sem o campo). É o formato combinado com o Real (INTEGRACAO.md, R4),
   que soma os `spent` da mesma data. Versão antiga do Manga não conhece o campo e o mantém como está. */

/** Data em que o item aparece na tela: ida vencida conta como hoje; sem data, ''. */
export const tripKey = (i, today) => (i.when ? (i.when < today ? today : i.when) : '');
/** Quanto custou a ida (soma dos `spent` dos itens), ou null se ninguém informou. */
export function tripSpent(items) { let t = null; for (const i of items) if (validSpent(i.spent)) t = r2((t || 0) + i.spent); return t == null ? null : Math.min(t, MAX_MONEY); }
/** A ida está concluída: tem data, tem item e todos foram comprados. */
export const tripDone = (items) => items.length > 0 && items.every((i) => i.done);
/** Grava (ou apaga, com v = null) o valor pago da ida: fica em um item comprado só. Devolve true se algo mudou. */
export function setTripSpent(items, v) {
  const before = JSON.stringify(items.map((i) => i.spent ?? null));
  items.forEach((i) => { delete i.spent; });
  // Fica no item comprado de data mais recente: é a data que o Real usa para a ida.
  const holder = items.filter((i) => i.done).sort((a, b) => (a.when > b.when ? -1 : a.when < b.when ? 1 : 0))[0];
  if (v != null && validSpent(v) && holder) holder.spent = r2(v);
  return before !== JSON.stringify(items.map((i) => i.spent ?? null));
}
/** Depois de marcar ou desmarcar um item: o valor pago nunca fica em item por comprar. Passa para outro comprado da ida ou sai. */
export function keepSpentOnBought(items) {
  if (!items.some((i) => !i.done && i.spent != null)) return false;
  const total = tripSpent(items);
  setTripSpent(items, total);
  return true;
}

/** Lê "243,90", "1.234,56", "243.9" ou "R$ 243,90". Devolve o número, null para vazio, ou NaN se não é um valor aceito. */
export function parseMoney(text) {
  let s = String(text ?? '').replace(/R\$/i, '').replace(/\s/g, '');
  if (!s) return null;
  if (!/^\d[\d.,]*$/.test(s)) return NaN;
  if (s.includes(',')) { if ((s.match(/,/g) || []).length > 1) return NaN; s = s.replace(/\./g, '').replace(',', '.'); }
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  else if ((s.match(/\./g) || []).length > 1) return NaN;
  const v = r2(Number(s));
  return validSpent(v) ? v : NaN;
}
export const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/* ---------- o que o Real reservou (só leitura) ----------
   Documento `plan` de real_docs: item com src "manga" e `ref` = data da ida (INTEGRACAO.md, R3). `v` é o valor
   reservado; `entry` preenchido quer dizer que a compra já foi lançada no Real; `skip` é "não gastei". */
export function realTrips(plan) {
  const out = {};
  for (const p of arr(obj(plan) ? plan.items : [])) {
    if (!obj(p) || p.src !== 'manga' || !isDate(p.ref) || p.skip || !validSpent(p.v)) continue;
    const t = out[p.ref] || (out[p.ref] = { v: 0, launched: false });
    t.v = r2(t.v + p.v); if (p.entry) t.launched = true;
  }
  return out;
}
/** Reserva do Real para as datas de uma ida da tela: { v, launched } ou null se o Real não reservou nada. */
export function reservedFor(trips, items) {
  if (!trips) return null;
  let v = 0, n = 0, launched = true;
  for (const w of new Set(items.map((i) => i.when).filter(Boolean))) if (trips[w]) { v = r2(v + trips[w].v); n++; if (!trips[w].launched) launched = false; }
  return n ? { v, launched } : null;
}
