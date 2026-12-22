// Os apps irmãos do Manga (mesma conta, mesmo endereço, cada um numa pasta) e onde cada um mora.
// É a ÚNICA constante de onde saem os atalhos. A pasta de cada um vem da configuração de build (web/.env):
//   VITE_PASTA_ARANDA e VITE_PASTA_REAL, com o mesmo valor do `base` do vite.config.js do app, por exemplo '/aranda/'.
// Enquanto a pasta não estiver definida, o atalho NÃO aparece: o Manga não inventa endereço.
export const IRMAOS = [
  { id: 'aranda', nome: 'Aranda', sobre: 'treino, saúde e rotina' },
  { id: 'real', nome: 'Real', sobre: 'dinheiro, uma semana de cada vez' },
];

/**
 * O caminho do atalho, ou '' se o valor não define um lugar. Só serve caminho absoluto no MESMO endereço: começa e
 * termina com "/", sem domínio, sem "..", sem "//", sem consulta. Qualquer outra coisa ('./', '', 'https://…',
 * 'javascript:…') dá '' e o atalho não é desenhado. É a mesma regra do Real (web/src/irmaos.js de lá).
 */
export function caminhoIrmao(base) {
  return typeof base === 'string' && /^\/(?:[A-Za-z0-9_~-][A-Za-z0-9._~-]*\/)+$/.test(base) ? base : '';
}

/** Os atalhos que podem ser desenhados, a partir das pastas da configuração: [{ id, nome, sobre, href }]. */
export function atalhos(pastas) {
  return IRMAOS.map((a) => ({ ...a, href: caminhoIrmao(pastas?.[a.id]) })).filter((a) => a.href);
}
