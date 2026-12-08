import test from 'node:test';
import assert from 'node:assert/strict';
import { fromOFF } from './barcode.js';

test('produto do Open Food Facts vira produto do app, por 100 ml', () => {
  const p = fromOFF('7894900010015', {
    product_name: 'Coca-Cola', brands: 'Coca-Cola, The Coca-Cola Company', quantity: '350 ml', product_quantity: 350, serving_quantity: 200,
    nutriments: { 'energy-kcal_100g': 42, proteins_100g: 0, carbohydrates_100g: 10.5, fat_100g: 0, sodium_100g: 0.005 },
  });
  assert.deepEqual(p, { ean: '7894900010015', name: 'Coca-Cola 350 ml', pk: 350, pg: 200, k: 42, p: 0, c: 10.5, f: 0, fb: 0, na: 5 });
});

test('energia só em kJ é convertida; sem energia, o produto não é aproveitado', () => {
  assert.equal(fromOFF('1', { nutriments: { 'energy-kj_100g': 418.4 } }).k, 100);
  assert.equal(fromOFF('1', { product_name: 'x', nutriments: {} }), null);
});

test('sem sódio informado, usa o sal (sal x 400 = mg de sódio por g)', () => {
  assert.equal(fromOFF('1', { nutriments: { 'energy-kcal_100g': 10, salt_100g: 1 } }).na, 400);
});
