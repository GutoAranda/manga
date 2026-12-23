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

## Junto com o Aranda e o Real

Os três apps usam a mesma conta e vão ficar no mesmo endereço, cada um numa pasta. O contrato completo está no
`INTEGRACAO.md` do repositório do Real. Do lado do Manga:

- **Valor reservado no Real** (só leitura): a lista de compras lê o documento `plan` de `real_docs` e mostra, por ida ao
  mercado, quanto o Real reservou (item com `src: "manga"` e `ref` igual à data da ida). O Manga nunca grava em
  `real_docs`, e o valor lido fica só na memória. Se a leitura falhar, a lista funciona como sempre.
- **Quanto custou** (opcional): com todos os itens de uma ida comprados, aparece o campo "Quanto custou?". O valor vai
  para o próprio documento `shop`, no campo `spent` (número, em reais) de **um** item comprado daquela ida; os outros
  ficam sem o campo. O Real soma os `spent` da data e sugere o valor no lançamento. Ida sem valor não grava nada.
  Versões antigas do Manga não conhecem o campo e o mantêm como está. Sem tabela nova nem SQL.
- **Cópia do aparelho** (`localStorage["manga:v1"]`): leva o id da conta (`uid`) e os documentos ainda não enviados
  (`pend`). Só a mesma conta lê a cópia; de outra conta ou sem dono (versão antiga) ela é descartada. "Sair" encerra a
  sessão só neste aparelho e apaga a cópia (avisa antes se há algo por enviar; o que outra aba guardou depois do aviso fica à espera da conta). Se a sessão for encerrada por outro app
  do mesmo endereço (ou o app abrir sem sessão), a cópia só fica se houver alteração por enviar, e fica **enxuta**: só os
  documentos por enviar, o id da conta e a data em que a espera começou (`wait`, `at`). Perfil, peso, alimentação,
  cozinha e compras que a conta já tem saem do aparelho. A espera vale por 30 dias (`COPY_WAIT_DAYS` em
  `web/src/docs.js`, uma constante só; **suposição, aguardando decisão do dono**); depois disso a alteração não enviada
  é descartada. A tela de entrada avisa que há alterações à espera, diz até que dia ficam e tem o botão Descartar. Se a
  mesma conta entrar, elas são enviadas; se outra entrar, são descartadas. É a mesma regra do Real. Limite conhecido: o
  enxugamento acontece quando o Manga roda; se a sessão for encerrada pelo Real ou pelo Aranda e o Manga não for aberto
  depois, a cópia inteira continua no aparelho até a próxima abertura. O Manga não toca nas chaves dos outros apps.
  O relógio é o do aparelho: se ele for atrasado para antes da data gravada, a espera recomeça de "agora" e o prazo de 30 dias é renovado (limite aceito; tratar data no futuro como vencida apagaria alteração não enviada de quem só acertou o relógio). (`waitingCopy`, em `web/src/docs.js`.)
- **Duas abas abertas** (C9): cada aba guarda o que tem por enviar numa chave só dela (`manga:pend:<aba>`), que outra aba
  adota se ela fechar. No envio, o app lê o documento da conta, põe por cima só o que esta aba mudou (`mergeTabs`, em
  `web/src/docs.js`) e grava só se ninguém gravou no meio (`updated_at`); vale também entre aparelhos. Para saber o que
  mudou, a cópia leva `base` (como a conta estava nos documentos por enviar) e `wiped` (o que a pessoa mandou apagar por
  inteiro, que fica sem `base`). Ao gravar, uma aba avisa as outras (canal `manga:saida`, sem dado), que releem a conta.
  "Sair" pergunta às outras abas e avisa se alguma deve algo; `manga:saiu` guarda só o id da conta e a hora da saída.
  Limites: o mesmo item alterado nas duas abas ao mesmo tempo fica com uma das versões; água somada nas duas no mesmo
  segundo também. "Apagar todos os meus dados" feito sem conexão pode se perder se outra aba gravar antes de a rede voltar.
- **Plano, refeições, metas à mão e Corpo** (PUB-5): os campos passam pelo conferente (`docs.js`) e são somados entre
  aparelhos: refeições por id, rotina campo a campo, fotos excluídas sempre somadas, plano inteiro (trocado em um lado,
  vale sobre o "já cozinhei" do outro) e metas junto com a marca de "à mão". `pm` no dia diz de qual plano ele já foi
  copiado. **Campo novo em qualquer documento precisa entrar em `docs.js`, senão é apagado ao gravar.**
- **Medidas do corpo no aparelho** (`corpo-copia.js`): a lista fica dentro de `manga:v1` e some na saída. O que falta
  enviar fica em `manga:corpo:fila`, com dono e data em `manga:corpo:dono`: conta no aviso de "Sair", espera a mesma
  conta por até 30 dias e nunca vai para outra. As fotos ficam no aparelho, guardadas por conta.
- **Conta que demora a responder** (R5-07d): quando o aparelho não tem a cópia inteira (cópia enxuta, ou primeiro
  acesso neste aparelho) e a leitura da conta ainda não chegou, peso, compras, cozinha e metas abrem vazios. O que for
  registrado nesse intervalo é **somado** ao que a conta tem quando ela responde (`mergeLate`, em `web/src/docs.js`):
  dias de peso, itens, receitas e refeições são juntados por dia ou por id, e no que os dois têm vale o do aparelho.
  Antes, o documento era gravado por cima e a conta perdia o resto (1 de 11 pesos fictícios no teste). Se a leitura
  falha, uma mensagem avisa que a conta ainda não respondeu. Limite: nesse intervalo a tela não mostra o que está na
  conta, e incluir de novo um item que já existe lá cria um segundo item com o mesmo nome. Com a cópia inteira no
  aparelho (uso normal sem conexão), continua valendo o documento do aparelho, como sempre.
- **Endereço estranho** (`#constructor`, `#__proto__` ou qualquer coisa que não seja uma das cinco telas): cai em Hoje
  e o endereço vira `#hoje`.
- **Arquivos guardados** (`web/public/sw.js`): só apaga caches com o prefixo `manga-` e só atende a pasta do Manga.
  Só resposta em HTML é guardada como página: abrir `manifest.webmanifest` ou um ícone na barra de endereço não troca a
  página guardada (antes trocava, e sem rede o app mostrava o texto do manifesto). Diferença para o Real: o JS e o CSS
  são guardados na segunda carga, então a primeira visita, sozinha, ainda não basta para abrir sem rede.
- **Política de conteúdo** (`web/index.html`): só roda script do próprio site; a rede fala com o próprio site, o
  Supabase e o Open Food Facts. Mudou o trecho de script em linha? Rode `node scripts/csp-hash.cjs --gravar`.
- **Sair enxuga os três.** Ao sair pelo Manga, a cópia do Real e a do Aranda perdem o que a conta já tem e guardam o que
  falta enviar (`web/src/vizinhos.js`, igual nos três repositórios; regra no `INTEGRACAO.md` do Real).
- **Conta sem responder.** Em aparelho sem os dados, as telas dizem "Buscando seus dados…"; se falhar, oferecem "Tentar
  de novo". Conta vazia abre vazia: não há mais dia de exemplo.
- **Atalhos** para o Aranda e o Real: aparecem em "Ajustes" quando a pasta de cada um estiver em `web/.env`
  (`VITE_PASTA_ARANDA=/treinos/`, `VITE_PASTA_REAL=/real/`; o Manga fica em `/manga/`). Vazio, o atalho não é desenhado.

Roteiros de conferência (Playwright, com Supabase de mentira e dados fictícios; nada sai para a internet). Com
`npm run build` feito e `npx vite preview web --port 4881` rodando:

```bash
node scripts/campos-novos.cjs           # dois aparelhos, saída e versão anterior com plano, refeições, metas e Corpo
node scripts/troca-de-conta.cjs 4881   # duas contas no mesmo navegador, saída, cópia à espera (enxuta, prazo, aviso), `spent`, escape
node scripts/duas-abas.cjs             # duas abas de verdade; monta e serve sozinho, não precisa da porta
node scripts/buscando.cjs              # "Buscando seus dados…", falha e conta vazia; monta e serve sozinho
node scripts/enderecos-estranhos.cjs 4881  # #constructor, #__proto__, #valueOf, #toString e outros caem em Hoje
node scripts/capturar-entrada.cjs 4881     # tela de entrada com o aviso: capturas, contraste, toque e sobreposição
node scripts/caches-vizinhos.cjs 4881  # o guardião de arquivos não apaga cache de vizinho
node scripts/abre-sem-rede.cjs 4881    # abrir o manifesto não troca a página guardada; o app abre sem rede
node scripts/capturar.cjs 4881 depois  # capturas em 3 tamanhos e 2 temas (pasta shots/)
```

## Desenvolvimento

```bash
npm install
npm run dev
npm test
```

## Estrutura

- `web/src/app.js`: telas, plano, cozinha, compras e sincronização.
- `web/src/docs.js`: formato dos documentos, cópia do aparelho, valor pago da ida e leitura da reserva do Real (com testes).
- `web/src/irmaos.js`: atalhos para o Aranda e o Real.
- `web/src/taco.js`: tabela TACO e medidas caseiras.
- `web/src/barcode.js`: câmera e consulta ao Open Food Facts.
- `supabase/`: SQL da tabela e das regras de segurança; `functions/estimar/` é a função que chama o Claude.

O app é um diário pessoal: não substitui a orientação de nutricionista ou médico.
