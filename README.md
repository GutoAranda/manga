# Manga

App pessoal de nutrição. Você planeja **quando, o que e quanto comer**; o Manga calcula **quando, o que e
quanto cozinhar e comprar**.

É um site estático (Vite) publicado no **GitHub Pages**. Os dados ficam primeiro no aparelho e são sincronizados
com o **Supabase** (mesmo projeto e mesma conta do Aranda), na tabela `manga_docs`, protegida por linha.

## O que faz

- **Plano de 7 dias**: refeições por dia, com quantidade. Dele saem as sessões de cozinha (no seu último dia de
  cozinhar antes de cada refeição, com geladeira ou freezer) e a lista de compras (por ida ao mercado e por setor).
- **Registro**: busca na TACO, receitas, porções prontas com um toque, registro rápido.
- **Código de barras**: leitura pela câmera; produto novo é buscado no Open Food Facts, conferido por você e
  guardado com o código. Da segunda vez em diante, o código leva direto à quantidade.
- **Descrever e Foto do prato**: o Claude identifica os alimentos e estima a quantidade em gramas; as calorias e os
  nutrientes são calculados pela TACO. O que não existe na TACO entra com valores estimados, marcado como tal.
- **Cozinha**: receitas com rendimento, porções prontas e prazo sugerido (4 dias na geladeira, 3 meses no freezer).
- **Você**: metas (Mifflin-St Jeor), peso com linha de tendência, gasto estimado.

## Fontes dos dados

- **Composição dos alimentos**: TACO, Tabela Brasileira de Composição de Alimentos, 4ª ed. revista e ampliada,
  NEPA/Unicamp, 2011. Os 591 alimentos com energia publicada, no nome e número originais e na precisão impressa.
  Traço ("Tr") e valor não publicado ficam marcados e contam como zero nas somas.
- **Medidas caseiras**: IBGE, POF 2008-2009, Tabela de Medidas Referidas para os Alimentos Consumidos no Brasil.
- **Produtos de embalagem**: Open Food Facts (base aberta, preenchida por voluntários) ou o rótulo, digitado por você.

Estimativa só existe em Descrever e Foto do prato, e sempre marcada: a quantidade ("quantidade estimada") ou, para o que
está fora da TACO, os valores ("valores estimados").

## Configuração (uma vez)

1. **Supabase**: no SQL Editor do projeto do Aranda, rode `supabase/2026-12-08-manga.sql`.
2. **GitHub Pages**: em Settings > Pages, escolha **GitHub Actions** como fonte. A cada push em `main`, o workflow
   roda os testes, gera o site e publica.

3. **Descrever e Foto do prato** (opcional): no Supabase, em Edge Functions > Secrets, crie `ANTHROPIC_API_KEY` com uma
   chave da API da Anthropic. Crie uma Edge Function chamada `estimar`, cole o conteúdo de
   `supabase/functions/estimar/index.ts` e mantenha a verificação de JWT ligada. Cada uso é cobrado na sua conta da API.

`web/.env` traz a URL e a chave **pública** do Supabase (as mesmas do Aranda). Nunca coloque a chave secreta no código.

## Desenvolvimento

```bash
npm install
npm run dev
npm test
```

## Estrutura

- `web/src/app.js`: telas, plano, cozinha, compras e sincronização.
- `web/src/taco.js`: tabela TACO e medidas caseiras.
- `web/src/barcode.js`: câmera e consulta ao Open Food Facts.
- `supabase/`: SQL da tabela e das regras de segurança; `functions/estimar/` é a função que chama o Claude.

O app é um diário pessoal: não substitui a orientação de nutricionista ou médico.
