import test from 'node:test';
import assert from 'node:assert/strict';
import { TACO } from './taco.js';

const byId = Object.fromEntries(TACO.map((r) => [r[0], r]));

test('a tabela traz os 591 alimentos da TACO que têm energia publicada', () => {
  assert.equal(TACO.length, 591);
  assert.equal(new Set(TACO.map((r) => r[0])).size, 591);
  for (const r of TACO) assert.equal(typeof r[3], 'number', `sem kcal: ${r[1]}`);
});

test('valores conferidos com a TACO 4ª edição, na precisão impressa', () => {
  // [nº, descrição, kcal, proteína, carboidrato, lipídeos, fibra, sódio]
  const amostra = [
    [1, 'Arroz, integral, cozido', 124, 2.6, 25.8, 1, 2.7, 1],
    [3, 'Arroz, tipo 1, cozido', 128, 2.5, 28.1, 0.2, 1.6, 1],
    [182, 'Banana, prata, crua', 98, 1.3, 26, 0.1, 2, 'Tr'],
    [410, 'Frango, peito, sem pele, grelhado', 159, 32, 0, 2.5, null, 50],
    [561, 'Feijão, carioca, cozido', 76, 4.8, 13.6, 0.5, 8.5, 2],
  ];
  for (const [id, nome, ...v] of amostra) {
    assert.equal(byId[id][1], nome);
    assert.deepEqual(byId[id].slice(3, 9), v, nome);
  }
});

test('traço e ausência de valor não viram número', () => {
  for (const r of TACO) for (const v of r.slice(3, 9)) assert.ok(typeof v === 'number' || v === 'Tr' || v === null, `${r[1]}: ${v}`);
});

test('medidas caseiras têm nome e peso positivo', () => {
  for (const r of TACO) for (const [nome, g] of r[9]) { assert.ok(nome); assert.ok(g > 0); }
});
