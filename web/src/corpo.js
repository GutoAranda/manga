// Registro do corpo (medidas e fotos), compartilhado com o Aranda: mesma conta, mesmas tabelas, mesmas fotos.
// Peso, gordura e cintura ficam em public.measurements (uma linha por dia); as demais circunferências, em
// public.day_extras.data.body do mesmo dia. As fotos ficam no aparelho, no IndexedDB "treinos" que o Aranda usa, com uma
// cópia na área privada "fotos-corpo" da conta para chegarem aos outros aparelhos.

/** Medidas na ordem em que são perguntadas. `tape`: onde a fita passa na figura [cx, cy, raio]; `view`: enquadramento; `hot`: regiões destacadas. */
export const BODY_STEPS = [
  { key: 'weight_kg', label: 'Peso', title: 'Quanto você está pesando?', unit: 'kg', step: 0.1, max: 500, how: 'De manhã, em jejum e depois de ir ao banheiro, com pouca roupa. Sempre na mesma balança.' },
  { key: 'body_fat', label: 'Gordura', title: 'Percentual de gordura', unit: '%', step: 0.1, max: 100, how: 'Se você tem uma balança de bioimpedância ou uma avaliação recente. Se não tem, pule.' },
  { key: 'chest_cm', label: 'Peito', title: 'Peito', unit: 'cm', step: 0.5, max: 300, tape: [362, 400, 124], view: [112, 250, 500, 330], hot: ['chest'], how: 'Fita na altura dos mamilos, passando por baixo das axilas. Meça ao final de uma expiração normal.' },
  { key: 'arm_cm', label: 'Braço', title: 'Braço', unit: 'cm', step: 0.5, max: 300, tape: [208, 440, 34], view: [40, 322, 430, 236], hot: ['biceps', 'triceps'], how: 'Braço direito solto ao lado do corpo. Fita no meio do caminho entre o ombro e o cotovelo, sem contrair.' },
  { key: 'waist_cm', label: 'Cintura', title: 'Cintura', unit: 'cm', step: 0.5, max: 300, tape: [362, 545, 92], view: [112, 400, 500, 330], hot: ['abs', 'obliques'], how: 'Na parte mais estreita do tronco, entre a última costela e o osso do quadril. Solte o ar sem encolher a barriga.' },
  { key: 'abdomen_cm', label: 'Abdômen', title: 'Abdômen', unit: 'cm', step: 0.5, max: 300, tape: [362, 610, 98], view: [112, 450, 500, 330], hot: ['abs', 'obliques'], how: 'Fita na altura do umbigo, paralela ao chão. Barriga relaxada.' },
  { key: 'hip_cm', label: 'Quadril', title: 'Quadril', unit: 'cm', step: 0.5, max: 300, tape: [362, 700, 120], view: [112, 540, 500, 330], hot: ['gluteal'], how: 'Pés juntos. Fita na parte mais larga dos glúteos, paralela ao chão.' },
  { key: 'thigh_cm', label: 'Coxa', title: 'Coxa', unit: 'cm', step: 0.5, max: 300, tape: [292, 860, 62], view: [112, 690, 500, 330], hot: ['quadriceps'], how: 'Coxa direita, no meio do caminho entre a virilha e o joelho. Peso do corpo dividido nas duas pernas.' },
  { key: 'calf_cm', label: 'Panturrilha', title: 'Panturrilha', unit: 'cm', step: 0.5, max: 300, tape: [287, 1120, 42], view: [112, 950, 500, 330], hot: ['calves'], how: 'Em pé, na parte mais larga da panturrilha direita.' },
];
export const POSES = [
  { key: 'front', label: 'Frente', title: 'Foto de frente', tips: ['Corpo relaxado, braços um pouco afastados do tronco', 'Pés na largura do quadril, olhando para a câmera'] },
  { key: 'side', label: 'Lado', title: 'Foto de lado', tips: ['Vire 90°, olhando para a frente', 'Braços soltos ao lado do corpo, sem encolher a barriga'] },
  { key: 'back', label: 'Costas', title: 'Foto de costas', tips: ['Mesma posição da foto de frente, de costas para a câmera', 'Braços um pouco afastados do tronco'] },
];
export const SETUP = 'Câmera na altura do umbigo, a uns 2 metros, com a mesma luz e no mesmo lugar da última vez.';

const COLS = ['weight_kg', 'body_fat', 'waist_cm'];
const EXTRA = ['chest_cm', 'arm_cm', 'abdomen_cm', 'hip_cm', 'thigh_cm', 'calf_cm'];
const MAX = Object.fromEntries(BODY_STEPS.map((s) => [s.key, s.max]));

/** Número de um campo (aceita vírgula), limitado à faixa da medida; nulo quando vazio ou inválido. Mesma regra do Aranda. */
export function cleanNum(v, max) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(typeof v === 'string' ? v.replace(',', '.') : v);
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : null;
}

/** Junta as linhas de measurements com o corpo guardado nos extras do dia: um registro por data, em ordem. */
export function mergeBody(rows, extras) {
  const body = new Map((extras || []).map((x) => [x.date, x.data?.body ?? {}]));
  return (rows || []).map((m) => {
    const out = { date: m.date };
    for (const k of COLS) out[k] = cleanNum(m[k], MAX[k]);
    for (const k of EXTRA) out[k] = cleanNum(body.get(m.date)?.[k], MAX[k]);
    return out;
  }).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * O que gravar para um dia: o que foi informado agora por cima do que o dia já tinha (nada some por ficar em branco).
 * Devolve a linha de measurements e o `data` inteiro de day_extras (as outras chaves do dia, como os sinais do Aranda, são mantidas).
 */
export function bodyWrite(date, vals, curRow, curData) {
  const row = { date };
  for (const k of COLS) row[k] = cleanNum(vals[k], MAX[k]) ?? cleanNum(curRow?.[k], MAX[k]);
  const body = { ...(curData?.body ?? {}) };
  let extra = false;
  for (const k of EXTRA) { const v = cleanNum(vals[k], MAX[k]); if (v !== null) { body[k] = v; extra = true; } }
  return { row, data: extra ? { ...(curData ?? {}), body } : null };
}

/** Valor mais recente de cada medida, com a data, olhando até `before` (exclusivo) quando informado. */
export function lastValues(list, before = null) {
  const out = {};
  for (const r of list) {
    if (before && r.date >= before) break;
    for (const s of BODY_STEPS) if (r[s.key] != null) out[s.key] = { v: r[s.key], date: r.date };
  }
  return out;
}

const dayNum = (k) => Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 864e5);
/** Lembrete de novo registro, com a regra do Aranda: medidas e fotos contam como um registro só (vale o mais recente). */
export function bodyDue(list, photos, every, snooze, today) {
  const dates = [list.at(-1)?.date, ...(photos || []).map((p) => p.date)].filter(Boolean).sort();
  const days = dates.length ? dayNum(today) - dayNum(dates.at(-1)) : null;
  const late = every > 0 && !(snooze && snooze >= today) && (days == null || days >= every);
  return { late, days };
}

/* ---------- conta (Supabase) ---------- */
const ok = ({ data, error }) => { if (error) throw error; return data; };

export function bodyApi(db, uid) {
  return {
    async list() {
      const [rows, extras] = await Promise.all([
        db.from('measurements').select('date,weight_kg,body_fat,waist_cm').order('date').then(ok),
        db.from('day_extras').select('date,data').order('date').then(ok),
      ]);
      if (!Array.isArray(rows) || !Array.isArray(extras)) throw new Error('resposta inesperada');
      return mergeBody(rows, extras);
    },
    /** Intervalo do lembrete e adiamento definidos no Aranda (só leitura). */
    async prefs() {
      const row = await db.from('user_settings').select('data').maybeSingle().then(ok);
      const d = row?.data ?? {};
      return { every: Number.isFinite(d.measure_every) ? d.measure_every : 14, snooze: typeof d.measure_snooze === 'string' ? d.measure_snooze : null };
    },
    async save(date, vals) {
      const [cur, ext] = await Promise.all([
        db.from('measurements').select('date,weight_kg,body_fat,waist_cm').eq('date', date).maybeSingle().then(ok),
        db.from('day_extras').select('data').eq('date', date).maybeSingle().then(ok),
      ]);
      const { row, data } = bodyWrite(date, vals, cur, ext?.data);
      ok(await db.from('measurements').upsert({ user_id: uid, ...row }, { onConflict: 'user_id,date' }));
      if (data) ok(await db.from('day_extras').upsert({ user_id: uid, date, data }, { onConflict: 'user_id,date' }));
    },
    async remove(date) {
      const ext = await db.from('day_extras').select('data').eq('date', date).maybeSingle().then(ok);
      if (ext?.data?.body && Object.keys(ext.data.body).length) ok(await db.from('day_extras').upsert({ user_id: uid, date, data: { ...ext.data, body: {} } }, { onConflict: 'user_id,date' }));
      ok(await db.from('measurements').delete().eq('date', date));
    },
  };
}

/* ---------- fotos (só neste aparelho; mesmas chaves do Aranda) ---------- */
const DB = 'treinos', STORE = 'kv';
let dbp = null;
function open() {
  return (dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB); // sem versão: abre a que existir (ou cria a 1, como o Aranda)
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
    req.onsuccess = () => { req.result.onversionchange = () => { req.result.close(); dbp = null; }; resolve(req.result); };
    req.onerror = () => { dbp = null; reject(req.error); };
  }));
}
async function tx(mode, work) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const out = work(t.objectStore(STORE));
    t.oncomplete = () => resolve(out.map((r) => r.result));
    t.onerror = t.onabort = () => reject(t.error);
  });
}
const INDEX = (user) => `fotos:${user}:indice`;
const KEY = (user, id) => `fotos:${user}:f:${id}`;

/** Reduz a imagem para caber em 1280 px no lado maior e devolve um JPEG (data URL), como no Aranda. */
export async function shrinkPhoto(file, max = 1280) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL('image/jpeg', 0.82);
}

export function photoStore(user) {
  const list = async () => { const [index] = await tx('readonly', (s) => [s.get(INDEX(user))]); return [...(index ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id); };
  return {
    list,
    get: async (id) => (await tx('readonly', (s) => [s.get(KEY(user, id))]))[0] ?? null,
    async add(file, date, pose) {
      const data = await shrinkPhoto(file);
      const id = Date.now();
      const index = [...(await list()), { id, date, ...(pose ? { pose } : {}) }];
      await tx('readwrite', (s) => [s.put(data, KEY(user, id)), s.put(index, INDEX(user))]);
      return id;
    },
    /** Guarda uma foto que veio da conta, com o mesmo número que ela tem lá. */
    async put(p, data) {
      const index = [...(await list()).filter((x) => x.id !== p.id), { id: p.id, date: p.date, ...(p.pose ? { pose: p.pose } : {}) }];
      await tx('readwrite', (s) => [s.put(data, KEY(user, p.id)), s.put(index, INDEX(user))]);
    },
    async remove(ids) {
      const gone = new Set(ids);
      const index = (await list()).filter((p) => !gone.has(p.id));
      await tx('readwrite', (s) => [...ids.map((id) => s.put(null, KEY(user, id))), s.put(index, INDEX(user))]);
    },
  };
}

/* ---------- cópia das fotos na conta (área privada do Supabase, uma pasta por pessoa) ---------- */
export const PHOTO_BUCKET = 'fotos-corpo';
export const photoName = (p) => `${p.date}_${p.pose || 'x'}_${p.id}.jpg`;
export function parsePhotoName(name) {
  const m = /^(\d{4}-\d{2}-\d{2})_(front|side|back|x)_(\d+)\.jpg$/.exec(name || '');
  return m ? { id: +m[3], date: m[1], ...(m[2] !== 'x' ? { pose: m[2] } : {}) } : null;
}
/** O que falta de cada lado. `deleted`: números das fotos excluídas, que não voltam nem sobem. */
export function photoPlan(local, remote, deleted = []) {
  const del = new Set(deleted), L = new Set(local.map((p) => p.id)), R = new Set(remote.map((p) => p.id));
  return {
    up: local.filter((p) => !R.has(p.id) && !del.has(p.id)),
    down: remote.filter((p) => !L.has(p.id) && !del.has(p.id)),
    dropLocal: local.filter((p) => del.has(p.id)),
    dropRemote: remote.filter((p) => del.has(p.id)),
  };
}
const toDataUrl = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
/** A foto guardada (data URL) como arquivo. Sem `fetch`: a política de conteúdo da página não deixa buscar endereço "data:". */
export function photoBlob(data) {
  const bin = atob(String(data).split(',')[1] || ''), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: 'image/jpeg' });
}
/** Iguala as fotos do aparelho e da conta. Devolve quantas subiram e quantas desceram. */
export async function photoSync(db, uid, store, deleted = []) {
  const bucket = db.storage.from(PHOTO_BUCKET);
  const listed = ok(await bucket.list(uid, { limit: 1000 }));
  const plan = photoPlan(await store.list(), (listed || []).map((o) => parsePhotoName(o.name)).filter(Boolean), deleted);
  if (plan.dropLocal.length) await store.remove(plan.dropLocal.map((p) => p.id));
  if (plan.dropRemote.length) ok(await bucket.remove(plan.dropRemote.map((p) => `${uid}/${photoName(p)}`)));
  for (const p of plan.up) {
    const data = await store.get(p.id);
    if (!data) continue;
    ok(await bucket.upload(`${uid}/${photoName(p)}`, photoBlob(data), { contentType: 'image/jpeg', upsert: true }));
  }
  for (const p of plan.down) await store.put(p, await toDataUrl(ok(await bucket.download(`${uid}/${photoName(p)}`))));
  return { up: plan.up.length, down: plan.down.length };
}

/* ---------- figura do corpo ---------- */
const MUSCLE = new Set(['chest', 'abs', 'obliques', 'biceps', 'triceps', 'neck', 'trapezius', 'deltoids', 'adductors', 'quadriceps', 'calves', 'forearm', 'upper-back', 'lower-back', 'gluteal', 'hamstring']);
let figs = null, figp = null;
/** Os traçados são baixados só quando o registro guiado abre. */
export const loadFigures = () => (figp ??= Promise.all([import('./corpo-figura.js'), import('./corpo-perfil.js')]).then(([a, b]) => { figs = { front: [a.OUTLINE[0], a.FRONT], back: [a.OUTLINE[1], a.BACK], side: [b.OUTLINE_SIDE, b.SIDE] }; return figs; }).catch(() => { figp = null; return null; }));
export const figuresReady = () => !!figs;

/** SVG da figura. `side`: front | back | side. `step` (opcional): medida cuja fita é desenhada, com o enquadramento dela. */
export function bodyFigure(side, label, step = null) {
  if (!figs) return '<div class="bodyfig" aria-hidden="true"></div>';
  const [outline, groups] = figs[side];
  const box = step?.view ?? (side === 'back' ? [724, 120, 724, 1250] : [0, 120, 724, 1250]);
  const hot = new Set(step?.hot ?? []);
  const paths = (ds) => ds.map((d) => `<path d="${d}"/>`).join('');
  const tape = step?.tape ? `<ellipse class="tape" cx="${step.tape[0]}" cy="${step.tape[1]}" rx="${step.tape[2]}" ry="${Math.max(9, step.tape[2] * 0.14)}"/><circle class="tape-end" cx="${step.tape[0] + step.tape[2]}" cy="${step.tape[1]}" r="9"/>` : '';
  return `<svg class="bodyfig" viewBox="${box.join(' ')}" preserveAspectRatio="xMidYMid meet" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><g class="outline">${paths([].concat(outline))}</g>${groups.map(([slug, ds]) => `<g class="${hot.has(slug) ? 'hot' : MUSCLE.has(slug) ? 'mus' : 'skin'}">${paths(ds)}</g>`).join('')}${tape}</svg>`;
}
