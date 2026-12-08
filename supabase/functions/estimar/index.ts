// Edge Function "estimar": identifica os alimentos de uma refeição descrita ou fotografada e estima as quantidades.
// Os valores nutricionais não vêm daqui: o app calcula pela TACO a partir do alimento e dos gramas devolvidos.
// Segredo necessário (Edge Functions > Secrets): ANTHROPIC_API_KEY. Manter a verificação de JWT ligada.
// @ts-nocheck
import Anthropic from 'npm:@anthropic-ai/sdk';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const env = (name: string) => Deno.env.get(name) ?? '';

const INSTRUCOES = `Você identifica os alimentos de uma refeição brasileira e estima a quantidade de cada um, em gramas, do jeito que foi servido.

Para cada alimento, escolha na lista abaixo o item da TACO (Tabela Brasileira de Composição de Alimentos) que corresponde ao alimento e ao modo de preparo, e devolva o número dele em taco_id. O aplicativo calcula calorias e nutrientes a partir desse número e dos gramas, então a escolha do item e a quantidade são o que importa.

Regras:
- Um item por alimento, no máximo 12. Separe os componentes de um prato (arroz, feijão, carne, salada) em itens próprios.
- Inclua o óleo, a manteiga ou o azeite do preparo como item próprio quando for provável que tenham sido usados.
- Use o item cozido, grelhado, frito ou cru conforme o alimento foi comido. Na dúvida entre itens parecidos, prefira o mais comum.
- Se nenhum item da lista corresponder (prato pronto de restaurante, produto industrializado, receita composta que não dá para separar), use taco_id nulo e preencha "estimado" com os valores totais da porção. Nos demais casos, "estimado" fica nulo.
- "porcao" descreve a quantidade em medida caseira, em poucas palavras (por exemplo: "2 colheres de servir", "1 filé médio").
- Se não houver comida na descrição ou na foto, devolva a lista de itens vazia.

Lista da TACO (número: descrição):
`;

const ESQUEMA = {
  type: 'object', additionalProperties: false, required: ['itens'],
  properties: {
    itens: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['nome', 'taco_id', 'gramas', 'porcao', 'estimado'],
        properties: {
          nome: { type: 'string' },
          taco_id: { type: ['integer', 'null'] },
          gramas: { type: 'number' },
          porcao: { type: 'string' },
          estimado: {
            anyOf: [
              { type: 'null' },
              { type: 'object', additionalProperties: false, required: ['kcal', 'proteina', 'carbo', 'gordura', 'fibra', 'sodio_mg'],
                properties: { kcal: { type: 'number' }, proteina: { type: 'number' }, carbo: { type: 'number' }, gordura: { type: 'number' }, fibra: { type: 'number' }, sodio_mg: { type: 'number' } } },
            ],
          },
        },
      },
    },
  },
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ erro: 'método não aceito' }, 405);
  if (!env('ANTHROPIC_API_KEY')) return json({ erro: 'sem_chave' }, 503);

  // Só quem está logado no projeto pode usar.
  const who = await fetch(`${env('SUPABASE_URL')}/auth/v1/user`, { headers: { apikey: env('SUPABASE_ANON_KEY'), Authorization: req.headers.get('authorization') ?? '' } });
  if (!who.ok) return json({ erro: 'sessão inválida' }, 401);

  const body = await req.json().catch(() => null);
  const texto = String(body?.texto ?? '').slice(0, 2000);
  const imagem = typeof body?.imagem === 'string' ? body.imagem : '';
  const alimentos = Array.isArray(body?.alimentos) ? body.alimentos.slice(0, 700) : [];
  if (!alimentos.length || (!texto && !imagem)) return json({ erro: 'pedido incompleto' }, 400);
  if (imagem.length > 6_000_000) return json({ erro: 'foto grande demais' }, 413);

  const lista = alimentos.map((a) => `${Number(a[0])}: ${String(a[1]).slice(0, 120)}`).join('\n');
  const content = [];
  if (imagem) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imagem } });
  content.push({ type: 'text', text: imagem ? `A refeição está na foto.${texto ? ' Observação de quem comeu: ' + texto : ''}` : `Refeição descrita por quem comeu: ${texto}` });

  const client = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY') });
  try {
    const response = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // se o modelo recusar o pedido, a API tenta de novo no modelo substituto recomendado
      output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA } },
      system: [{ type: 'text', text: INSTRUCOES + lista, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content }],
    });
    if (response.stop_reason === 'refusal') return json({ erro: 'recusado' }, 422);
    if (response.stop_reason === 'max_tokens') return json({ erro: 'resposta incompleta' }, 502);
    const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    return json(JSON.parse(text));
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ erro: 'limite' }, 429);
    if (err instanceof Anthropic.AuthenticationError) return json({ erro: 'sem_chave' }, 503);
    if (err instanceof Anthropic.APIError) return json({ erro: 'falha', status: err.status }, 502);
    return json({ erro: 'falha' }, 500);
  }
});
