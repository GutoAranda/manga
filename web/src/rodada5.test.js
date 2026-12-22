// Rodada 5 (ordem R5-07): regras levadas do Real para o Manga. Dados fictícios.
// O app.js depende do navegador e não roda em teste de unidade: aqui a regra é travada no texto dele; o comportamento
// na tela é conferido pelos roteiros de scripts/ (enderecos-estranhos.cjs, troca-de-conta.cjs, abre-sem-rede.cjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');

test('R5-07a: nome de tela e de ação que vem de fora só vale se for chave própria do mapa', () => {
  // Os quatro nomes que todo objeto tem. Antes, VIEWS['constructor'] era "verdadeiro" e a tela desenhava "[object Object]".
  const VIEWS = { hoje: 1, semana: 1, cozinha: 1, compras: 1, voce: 1 };
  const isView = new Function('VIEWS', `${/const isView=[^;]+;/.exec(app)[0]} return isView;`)(VIEWS);
  for (const v of ['constructor', '__proto__', 'valueOf', 'toString', 'hasOwnProperty', '', 'Hoje', undefined, null, 5]) assert.equal(isView(v), false, String(v));
  for (const v of Object.keys(VIEWS)) assert.equal(isView(v), true, v);
  // Nenhuma leitura de VIEWS ou ACT com chave de fora escapa da conferência.
  const leituras = [...app.matchAll(/\b(VIEWS|ACT)\[([^\]]+)\]/g)].map((m) => ({ mapa: m[1], chave: m[2], antes: app.slice(Math.max(0, m.index - 60), m.index) }));
  assert.ok(leituras.length >= 2, 'achou as leituras');
  for (const l of leituras) assert.ok(new RegExp(`(isView\\(${l.chave.replace(/[.$]/g, '\\$&')}\\)\\?|Object\\.hasOwn\\(${l.mapa},${l.chave.replace(/[.$]/g, '\\$&')}\\)\\?)$`).test(l.antes), `${l.mapa}[${l.chave}] sem conferir a chave própria`);
  // Tabelas de alimentos lidas com nome ou número que vem dos dados (receita, resposta da identificação de foto).
  assert.match(app, /Object\.hasOwn\(FM,n\)\?FM\[n\]/); assert.match(app, /Object\.hasOwn\(FID,i\.taco_id\)\?FID\[i\.taco_id\]/);
  // Mapas montados com chave vinda dos dados (id de receita, nome de alimento) nascem sem protótipo.
  for (const nome of ['trips', 'have', 'm', 'buy', 'gel', 'seen']) assert.match(app, new RegExp(`\\b${nome}=Object\\.create\\(null\\)`), nome);
});
