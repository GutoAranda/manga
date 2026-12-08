# Arquivo de plano do Manga

Um plano é um arquivo `.json` com até 7 dias de refeições. Serve para guardar um plano, levar para outro aparelho,
enviar a alguém ou receber um plano pronto (de uma nutricionista, por exemplo).

## Como importar

1. Abra **Plano**.
2. Toque em **Importar um plano** (ou em **Exportar ou importar → Importar arquivo**, se já houver um plano).
3. Escolha o arquivo.
4. Responda **quando o plano começa**: hoje, amanhã, na próxima segunda ou em outra data.
5. Toque em **Importar**.

Se a data de início for futura, o Manga abre a **preparação**: até lá, mostra o que comprar e o que cozinhar.

Para ter um arquivo de exemplo, use **Exportar ou importar → Baixar um arquivo de modelo**.

## Formato

```json
{
  "app": "manga",
  "tipo": "plano",
  "versao": 1,
  "dias": [
    {
      "dia": "segunda",
      "wd": 1,
      "refeicoes": {
        "cafe": [
          { "nome": "Pão, trigo, francês", "taco": 53, "gramas": 50, "porcao": "1 unidade" }
        ],
        "jantar": [
          { "nome": "Prato do restaurante", "porcao": "1 prato", "kcal": 650, "proteina": 40, "carbo": 70, "gordura": 20, "fibra": 8, "sodio_mg": 900 }
        ]
      }
    }
  ],
  "receitas": []
}
```

- `wd`: dia da semana, de 0 (domingo) a 6 (sábado). Cada dia do arquivo vai para o primeiro dia com esse dia da
  semana a partir da data de início.
- `refeicoes`: `cafe`, `almoco`, `lanche`, `jantar` ou o código de uma refeição criada no app. Um código desconhecido
  cai na última refeição da lista.
- Item com `taco` (número do alimento na TACO, 4ª edição) e `gramas`: o app recalcula calorias e nutrientes pela
  tabela; os valores escritos no arquivo são ignorados.
- Item sem `taco`: vale o que está escrito em `kcal`, `proteina`, `carbo`, `gordura`, `fibra` e `sodio_mg`.
- Item com `receita` (código de uma receita em `receitas` ou já existente no app) e `porcoes`.
- Limites: 7 dias, 12 refeições por dia, 20 itens por refeição, arquivo de até 1 MB.
