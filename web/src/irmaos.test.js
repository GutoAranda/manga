import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { IRMAOS, caminhoIrmao, atalhos } from './irmaos.js';

test('atalho para app irmão: só caminho absoluto no mesmo endereço', () => {
  for (const ok of ['/real/', '/aranda/', '/apps/real/', '/meu-app_2/']) assert.equal(caminhoIrmao(ok), ok);
  for (const ruim of ['./', '', '/', 'real/', '/real', '//outro.test/', 'https://outro.test/', 'javascript:alert(1)', '/a/../b/', '/real/?x=1', '/real/#x', '/re al/', '/"><img>/', null, undefined, 5]) assert.equal(caminhoIrmao(ruim), '', String(ruim));
});

test('sem pasta na configuração, nenhum atalho é desenhado', () => {
  assert.deepEqual(atalhos({}), []); assert.deepEqual(atalhos(undefined), []); assert.deepEqual(atalhos({ aranda: '', real: './' }), []);
  assert.deepEqual(atalhos({ real: '/real/' }).map((a) => [a.id, a.href]), [['real', '/real/']]);
  assert.deepEqual(atalhos({ aranda: '/aranda/', real: '/real/' }).map((a) => a.nome), ['Aranda', 'Real']);
  assert.deepEqual(IRMAOS.map((a) => a.id), ['aranda', 'real']);
});

const raiz = new URL('../', import.meta.url);
test('política de conteúdo: o hash do trecho em linha de index.html está em dia e não há fonte aberta', () => {
  const html = fs.readFileSync(new URL('index.html', raiz), 'utf8');
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)[1];
  const emLinha = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
  assert.ok(emLinha.length >= 1);
  for (const h of emLinha) assert.ok(csp.includes(h), 'rode: node scripts/csp-hash.cjs --gravar');
  const script = csp.match(/script-src ([^;]*)/)[1];
  assert.equal(/unsafe-inline|unsafe-eval|\*|https?:/.test(script), false);
  assert.match(csp, /default-src 'self'/); assert.match(csp, /object-src 'none'/); assert.match(csp, /base-uri 'none'/);
  assert.equal(/connect-src[^;]*\*/.test(csp), false);
});

test('guardião de arquivos: só apaga cache com o prefixo do Manga e só atende a pasta dele', () => {
  const sw = fs.readFileSync(new URL('public/sw.js', raiz), 'utf8');
  assert.match(sw, /const CACHE = 'manga-/);
  assert.match(sw, /key\.startsWith\('manga-'\) && key !== CACHE/);
  assert.equal(/if \(key !== CACHE\) await caches\.delete/.test(sw), false);
  assert.match(sw, /url\.href\.startsWith\(self\.registration\.scope\)/);
});
