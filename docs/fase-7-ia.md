# Fase 7 — Assistente com IA sobre os dados reais

Grátis: o servidor funciona com o plano gratuito da Groq ou do Google Gemini (ou modelos `:free` do OpenRouter). Sem chave, o On continua em modo demonstração, com regras simples sobre os dados e nada saindo do servidor.

## Como ligar (no Mac)

1. Crie uma chave grátis em console.groq.com/keys (recomendado: rápido e com ferramentas).
2. Em `apps/api/.env` (copie de `.env.example` se não existir):
   ```
   AI_PROVIDER=groq
   AI_API_KEY=a-sua-chave
   ```
3. Reinicie a API (`npm run dev` em `apps/api`). O aviso "Modo demonstração" some do On.

A chave fica só no servidor: o app nunca a vê. Não mande a chave por mensagem.

| AI_PROVIDER | Custo | Modelo padrão (troque com AI_MODEL) | Observação |
|---|---|---|---|
| `demo` (vazio) | grátis | — | regras fixas, nada sai do servidor |
| `groq` | grátis com limites | `llama-3.3-70b-versatile` | recomendado |
| `gemini` | grátis com limites | `gemini-2.5-flash` | no plano grátis o Google pode usar os dados para melhorar os produtos dele: só com contas de teste |
| `openrouter` | modelos `:free` | `meta-llama/llama-3.3-70b-instruct:free` | nem todo modelo grátis aceita ferramentas |
| `anthropic` | **pago** | `claude-sonnet-5-5` | também lê PDFs e imagens dos anexos |
| `openai-compatible` | depende | precisa de `AI_BASE_URL` e `AI_MODEL` | qualquer servidor no formato OpenAI |

Os nomes de modelo mudam com o tempo; se um serviço recusar o padrão, defina `AI_MODEL` com um modelo atual da lista dele.

## Como funciona

- `services/ai/llm.ts`: uma interface só (`chat` com ferramentas) para o formato OpenAI (Groq, Gemini, OpenRouter) e para o Anthropic. **Não há troca automática**: se o serviço falhar ou a cota grátis acabar, o On avisa e não tenta outro (que poderia ser pago).
- `services/ai/tools.ts`: 7 ferramentas **só de leitura**, sempre sobre a pessoa da sessão (o `userId` vem do login, nunca do modelo; argumentos extras do modelo são ignorados):
  - `resumo_da_pessoa`, `treinos_realizados`, `comparar_periodos`, `plano_de_treino`, `recordes_pessoais`;
  - `medidas_corporais` e `alimentacao_do_dia`, oferecidas **só** com o consentimento de dados de saúde.
- `services/ai/agent.ts`: até 5 rodadas modelo → ferramentas → modelo. As regras do sistema mandam consultar as ferramentas antes de citar qualquer número, nunca inventar, não prescrever treino ou dieta e orientar procurar profissional em caso de sintomas. Os cartões sob a resposta (sessões de hoje, link para Progresso ou Dieta) saem do que a IA consultou de fato.
- Lado do profissional (pergunta sobre um cliente e resumo de anexo): usa o mesmo serviço, **só se o cliente permitiu IA**. Sem permissão, a resposta é montada pelo próprio app e diz isso.

## Consentimento e limites

- Antes da primeira pergunta para um serviço externo, o On mostra "Posso ler seus dados?" com o que é lido e para onde vai. Sem permitir, nada é enviado (a pergunta nem é salva). Dá para desligar em Privacidade e dados.
- Limites (tabela `ai_usage`, migração `003_ai_usage.sql`):
  - `AI_DAILY_LIMIT` perguntas por pessoa por dia (padrão 30), mostrado no rodapé do On ("3 de 30 perguntas hoje");
  - `AI_GLOBAL_DAILY_LIMIT` no servidor todo por dia (padrão 500), para ficar dentro da cota grátis.
- Mensagens: limite pessoal (`ai_limit`), cota grátis esgotada (`ai_quota`), falha do serviço (`ai_error`), falta de permissão (`ai_consent`).
- Histórico: as conversas ficam até a pessoa limpar (menu ⋯ do On) ou excluir a conta. Entram na exportação de dados.

## Testes

`npm test`: 24 passando. O teste novo sobe um servidor de IA **falso** no formato OpenAI e confere:
- sem permissão: 403 e nada é enviado;
- com permissão: a IA pede `treinos_realizados`, recebe o número real de treinos da Camila (mesmo pedindo `user_id` de outra pessoa) e responde com ele; a chave só vai para o servidor de IA;
- sem consentimento de saúde, as ferramentas de saúde não são oferecidas;
- cota esgotada (429 do serviço) vira mensagem amigável e nenhum outro serviço é chamado;
- o limite diário bloqueia antes de chamar o serviço.

No navegador, com o mesmo servidor falso: cartão de permissão → Permitir → pergunta → resposta com os dados do plano.

## Limitações

- **Não testado com um serviço de verdade** (não havia chave nem acesso de rede aqui). Ao ligar a Groq, faça algumas perguntas e me avise se algo sair estranho.
- Sem resposta em tempo real (streaming): o React Native não lê respostas aos pedaços sem biblioteca extra. O app mostra "On está pensando…".
- Ler o conteúdo de PDFs e imagens de exames só com o Anthropic (pago). Nos grátis, o resumo do anexo usa os dados do app.
