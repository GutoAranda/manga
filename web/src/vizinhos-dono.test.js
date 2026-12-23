// O que o Real e o Aranda fazem com a cópia do Manga (vizinhos.js) é o que o próprio Manga faria (waitingCopy). Fictício.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COPY_WAIT_DAYS, cleanDoc, waitingCopy } from './docs.js';
import { DIAS_DE_ESPERA, decidirCopia } from './vizinhos.js';

test('a cópia do Manga enxugada por um vizinho é igual à que o Manga enxuga', () => {
  assert.equal(DIAS_DE_ESPERA, COPY_WAIT_DAYS);
  const agora = Date.UTC(2026, 11, 23, 12), DIA = 864e5, dia = cleanDoc('d-2026-12-01', { water: 500 });
  const cheia = { uid: 'u-a', profile: { age: 30 }, weights: { '2026-12-01': 70 }, kit: { recipes: [] }, shop: { items: [{ id: 's' }] }, days: { '2026-12-01': dia, '2026-12-02': dia } };
  const base = { shop: cleanDoc('shop', { items: [] }), weights: cleanDoc('weights', { log: { '2026-12-01': 70 } }), 'd-2026-12-01': dia };
  const filas = [[], ['avisos'], ['shop', 'avisos'], ['shop', 'shop'], ['profile', 'weights', 'kitchen'], ['d-2026-12-01'], ['d-2026-10-10'], ['profile', 'weights', 'kitchen', 'shop', 'd-2026-12-01', 'd-2026-12-02']];
  const datas = [{}, { wait: 1, at: agora - 5 * DIA }, { wait: 1, at: agora - 30 * DIA }, { wait: 1, at: agora + DIA }, { at: 5 }];
  for (const pend of filas) for (const d of datas) for (const x of [{}, { base, wiped: ['shop', 'profile'] }, { base, wiped: [], profile: null }]) {
    const o = { ...cheia, ...d, ...x, pend }, dono = waitingCopy(o, agora), v = decidirCopia('manga', JSON.stringify(o), agora);
    if (dono) assert.deepEqual(JSON.parse(v.faz === 'fica' ? JSON.stringify(o) : v.texto), dono); else assert.equal(v.faz, 'apaga');
    if (dono) assert.deepEqual(decidirCopia('manga', JSON.stringify(dono), agora + DIA), { faz: 'fica' }, 'cópia já enxuta não é regravada');
  }
});
