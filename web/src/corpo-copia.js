// Medidas do corpo guardadas NO APARELHO: a lista (dentro da cópia do Manga) e a fila do que ainda não chegou à conta.
// Tudo função pura, com teste em corpo-copia.test.js. As medidas são dado de saúde: a fila tem dono e prazo, como a
// cópia do Manga (docs.js), e nunca é enviada para a conta de outra pessoa.
import { BODY_STEPS, cleanNum } from './corpo.js';

const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const val = (o, st) => { const v = o[st.key]; return typeof v === 'number' || typeof v === 'string' ? cleanNum(v, st.max) : null; };

/** A lista guardada: um registro por data, em ordem, com cada medida em número ou nula. O que não serve não entra. */
export function cleanBodyList(v) {
  const m = new Map();
  for (const r of Array.isArray(v) ? v : []) if (obj(r) && isDay(r.date)) m.set(r.date, { date: r.date, ...Object.fromEntries(BODY_STEPS.map((s) => [s.key, val(r, s)])) });
  return [...m.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}
/** A fila: [{ date, vals }] só com medida conhecida e preenchida. É o mesmo formato que a versão anterior grava. */
export function cleanBodyQueue(v) {
  const out = [];
  for (const x of Array.isArray(v) ? v : []) {
    if (!obj(x) || !isDay(x.date) || !obj(x.vals)) continue;
    const vals = Object.fromEntries(BODY_STEPS.map((s) => [s.key, val(x.vals, s)]).filter((p) => p[1] !== null));
    if (Object.keys(vals).length) out.push({ date: x.date, vals });
  }
  return out;
}
/**
 * O que fazer com a fila cujo dono é `owner` ({ uid, at }): 'fica', 'outra' (é de outra conta) ou 'vencida' (espera há
 * mais de `days` dias, o mesmo prazo da cópia do Manga). `uid` nulo = ninguém entrou. Fila sem dono é da versão anterior: fica, para não perder medida.
 */
export function queueFate(owner, uid, now, days) {
  if (!obj(owner)) return 'fica';
  if (uid && typeof owner.uid === 'string' && owner.uid && owner.uid !== uid) return 'outra';
  return Number.isFinite(owner.at) && owner.at > 0 && now - owner.at > days * 864e5 ? 'vencida' : 'fica';
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Tira da fila só o registro que acabou de ser enviado. */
export function takeSent(queue, sent) { const i = queue.findIndex((x) => same(x, sent)); return i < 0 ? queue : queue.filter((_, j) => j !== i); }
/**
 * Pesos que este aparelho anotou (`mine`: data -> kg) e que só existem na pendência dele: não estão na conta (`there`), não
 * são de antes (`base`) nem estão na fila. Entram na fila das medidas; sem isso, a lista que vem da conta os apagaria.
 */
export function looseWeights(mine, there, base, queue) {
  return cleanBodyQueue(Object.entries(mine || {}).filter(([k, w]) => (there || {})[k] !== w && (base || {})[k] !== w && !queue.some((x) => x.date === k && 'weight_kg' in x.vals)).map(([date, w]) => ({ date, vals: { weight_kg: w } })));
}
/** O que sobra depois da saída: tudo menos o que a pessoa viu no aviso e aceitou perder. Sem aviso (`seen` nulo), fica tudo. */
export function unaccepted(queue, seen) { return (seen || []).reduce(takeSent, queue); }
