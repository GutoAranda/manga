import test from 'node:test';
import assert from 'node:assert/strict';
import { BODY_STEPS, bodyApi, bodyDue, bodyWrite, cleanNum, lastValues, mergeBody } from './corpo.js';

test('cleanNum aceita vírgula e limita à faixa', () => {
  assert.equal(cleanNum('80,4', 500), 80.4);
  assert.equal(cleanNum('', 500), null);
  assert.equal(cleanNum('abc', 500), null);
  assert.equal(cleanNum(999, 300), 300);
  assert.equal(cleanNum(-3, 300), 0);
});

test('mergeBody junta a linha do dia com as circunferências dos extras', () => {
  const list = mergeBody(
    [{ date: '2026-12-02', weight_kg: 80.1, body_fat: null, waist_cm: 84 }, { date: '2026-12-01', weight_kg: '79.8', body_fat: 18, waist_cm: null }],
    [{ date: '2026-12-02', data: { signals: ['x'], body: { chest_cm: 101, arm_cm: 36.5 } } }, { date: '2026-11-20', data: { body: { chest_cm: 99 } } }],
  );
  assert.deepEqual(list.map((r) => r.date), ['2026-12-01', '2026-12-02']);
  assert.equal(list[0].weight_kg, 79.8);
  assert.equal(list[0].chest_cm, null);
  assert.equal(list[1].chest_cm, 101);
  assert.equal(list[1].arm_cm, 36.5);
  assert.equal(Object.keys(list[1]).length, 1 + BODY_STEPS.length);
});

test('bodyWrite mantém o que o dia já tinha e as outras chaves dos extras', () => {
  const w = bodyWrite('2026-12-08', { weight_kg: '80,2', chest_cm: '101', waist_cm: '' }, { weight_kg: 80, body_fat: 18, waist_cm: 84 }, { signals: ['a'], libido: 2, body: { arm_cm: 36 } });
  assert.deepEqual(w.row, { date: '2026-12-08', weight_kg: 80.2, body_fat: 18, waist_cm: 84 });
  assert.deepEqual(w.data, { signals: ['a'], libido: 2, body: { arm_cm: 36, chest_cm: 101 } });
});

test('bodyWrite só de peso não toca nos extras do dia', () => {
  const w = bodyWrite('2026-12-08', { weight_kg: 80 }, null, { signals: ['a'] });
  assert.deepEqual(w.row, { date: '2026-12-08', weight_kg: 80, body_fat: null, waist_cm: null });
  assert.equal(w.data, null);
});

test('lastValues traz o valor mais recente de cada medida', () => {
  const list = mergeBody([{ date: '2026-11-01', weight_kg: 81, waist_cm: 86 }, { date: '2026-12-01', weight_kg: 80 }], []);
  const l = lastValues(list);
  assert.deepEqual(l.weight_kg, { v: 80, date: '2026-12-01' });
  assert.deepEqual(l.waist_cm, { v: 86, date: '2026-11-01' });
  assert.equal(lastValues(list, '2026-12-01').weight_kg.v, 81);
});

test('bodyDue segue a regra do Aranda', () => {
  const list = [{ date: '2026-11-20' }];
  assert.deepEqual(bodyDue(list, [], 14, null, '2026-12-08'), { late: true, days: 18 });
  assert.equal(bodyDue(list, [{ date: '2026-12-01' }], 14, null, '2026-12-08').late, false); // a foto recente conta
  assert.equal(bodyDue(list, [], 14, '2026-12-08', '2026-12-08').late, false); // adiado até hoje
  assert.equal(bodyDue(list, [], 14, '2026-12-07', '2026-12-08').late, true);
  assert.equal(bodyDue(list, [], 0, null, '2026-12-08').late, false); // lembrete desligado
  assert.deepEqual(bodyDue([], [], 14, null, '2026-12-08'), { late: true, days: null });
});

/** Banco de mentira com o mínimo do supabase-js que a camada usa. */
function fakeDb(tables) {
  const calls = [];
  const from = (name) => {
    const q = { filters: {} };
    const rows = () => tables[name].filter((r) => Object.entries(q.filters).every(([k, v]) => r[k] === v));
    const api = {
      select: () => api, order: () => api,
      eq: (k, v) => { q.filters[k] = v; return api; },
      maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
      upsert: async (row) => { calls.push([name, 'upsert', row]); const i = tables[name].findIndex((r) => r.date === row.date); if (i < 0) tables[name].push(row); else tables[name][i] = row; return { data: null, error: null }; },
      delete: () => ({ eq: async (k, v) => { calls.push([name, 'delete', v]); tables[name] = tables[name].filter((r) => r[k] !== v); return { data: null, error: null }; } }),
      then: (res, rej) => Promise.resolve({ data: rows(), error: null }).then(res, rej),
    };
    return api;
  };
  return { from, calls, tables };
}

test('salvar e excluir pela conta preservam os dados do Aranda', async () => {
  const db = fakeDb({
    measurements: [{ date: '2026-12-08', weight_kg: 80, body_fat: 18, waist_cm: null }],
    day_extras: [{ date: '2026-12-08', data: { signals: ['sono'], body: { arm_cm: 36 } } }],
    user_settings: [],
  });
  const api = bodyApi(db, 'u1');
  await api.save('2026-12-08', { waist_cm: '84,5', chest_cm: 101 });
  assert.deepEqual(db.tables.measurements[0], { user_id: 'u1', date: '2026-12-08', weight_kg: 80, body_fat: 18, waist_cm: 84.5 });
  assert.deepEqual(db.tables.day_extras[0].data, { signals: ['sono'], body: { arm_cm: 36, chest_cm: 101 } });
  assert.equal((await api.list())[0].chest_cm, 101);
  assert.deepEqual(await api.prefs(), { every: 14, snooze: null });
  await api.remove('2026-12-08');
  assert.equal(db.tables.measurements.length, 0);
  assert.deepEqual(db.tables.day_extras[0].data, { signals: ['sono'], body: {} });
});

test('nome da foto na conta vai e volta', async () => {
  const { photoName, parsePhotoName } = await import('./corpo.js');
  const p = { id: 1796739761396, date: '2026-12-08', pose: 'front' };
  assert.equal(photoName(p), '2026-12-08_front_1796739761396.jpg');
  assert.deepEqual(parsePhotoName(photoName(p)), p);
  assert.deepEqual(parsePhotoName(photoName({ id: 5, date: '2026-01-02' })), { id: 5, date: '2026-01-02' });
  assert.equal(parsePhotoName('.emptyFolderPlaceholder'), null);
});

test('photoPlan: sobe o que falta, desce o que falta e não ressuscita foto excluída', async () => {
  const { photoPlan } = await import('./corpo.js');
  const L = [{ id: 1, date: 'a' }, { id: 2, date: 'a' }, { id: 4, date: 'a' }], R = [{ id: 2, date: 'a' }, { id: 3, date: 'a' }, { id: 5, date: 'a' }];
  const plan = photoPlan(L, R, [4, 5]);
  assert.deepEqual(plan.up.map((p) => p.id), [1]);
  assert.deepEqual(plan.down.map((p) => p.id), [3]);
  assert.deepEqual(plan.dropLocal.map((p) => p.id), [4]);
  assert.deepEqual(plan.dropRemote.map((p) => p.id), [5]);
});
