# Fase 8 — Integrações de saúde

## A decisão principal

Relógios, pulseiras e balanças **não** se conectam direto no StayOn. Eles já gravam no app de saúde do celular, e o StayOn lê de lá:

- **iPhone:** Apple Saúde (HealthKit).
- **Android:** Health Connect.

| Aparelho | Caminho | Precisa de aprovação? |
|---|---|---|
| Apple Watch | grava no Apple Saúde sozinho | não |
| Mi Band / Redmi Band / Amazfit | Zepp Life, Mi Fitness ou Zepp → Apple Saúde / Health Connect | não |
| Garmin | Garmin Connect → Apple Saúde / Health Connect | não (a API direta da Garmin exige aprovação no programa de desenvolvedores; não usada) |
| Balança inteligente | app da balança → Apple Saúde / Health Connect | não |

É grátis, não depende de contrato com nenhum fabricante, e a pessoa escolhe no próprio celular o que pode ser lido.

**Limite importante:** a Apple e o Google só deixam ler esses dados num **app instalado** (development build ou loja). **No Expo Go não funciona.** A tela Dispositivos diz isso com clareza e não finge conexão.

## O que ficou pronto

**API** (migração `004_health.sql`, rotas em `routes/health.ts`):

| Método | Rota | O que faz |
|---|---|---|
| GET | `/health/devices` | conexões ativas, última sincronização, quantos registros |
| POST | `/health/devices` | o celular se registra depois que a pessoa permitiu a leitura (`apple_health` ou `health_connect`) |
| DELETE | `/health/devices/:id` | desconecta; com `?apagar=1` apaga também os registros que vieram dela |
| POST | `/health/sync` | recebe lotes: `samples` (passos, calorias ativas, sono, FC de repouso e média, distância), `workouts` e `weights` |
| GET | `/health/summary?days=7` | totais por dia |

- Tabelas `devices`, `health_samples` e `sync_runs`.
- **Sem duplicar:** cada registro traz o identificador do app de saúde e um reenvio não cria nada novo.
- **Treinos importados** viram atividades **privadas**, sem aparecer no feed. **Pesagens** viram medidas com origem `device`.
- **Validação:** valores impossíveis (FC 900, mais de 1440 min de sono) são ignorados, datas no futuro são recusadas, no máximo 2000 registros por lote.
- **Fuso:** tudo é guardado no horário do app (Brasília), como as atividades.
- **Consentimento:** só funciona com o consentimento de dados de saúde. "Apagar dados de saúde", a exportação e a exclusão de conta incluem esses registros.
- **IA:** nova ferramenta `dados_do_relogio` (passos, sono, FC de repouso por dia), só com o consentimento de saúde.

**App:**
- Nova tela **Dispositivos** (Perfil → Dispositivos conectados, Iniciar treino → Conectar dispositivo, cadastro → Conectar).
- Mostra a conexão real (ou que ainda não há), o resumo dos últimos 7 dias quando há dados, e o passo a passo para cada aparelho.

## O que falta: ler no celular

O código que lê do Apple Saúde ou do Health Connect e chama `/health/sync` precisa de uma biblioteca nativa, por exemplo `@kingstinct/react-native-healthkit` e `react-native-health-connect`. Essas bibliotecas só rodam num app instalado e não foram adicionadas agora, para não quebrar o Expo Go que você usa para testar.

Caminhos para ter o app instalado:

- **Android:** grátis. Build de desenvolvimento pelo EAS (plano grátis) ou localmente.
- **iPhone, grátis:** pelo Xcode no Mac, com o seu Apple ID. O app instalado expira em 7 dias e precisa ser reinstalado.
- **iPhone, pago:** conta Apple Developer (US$ 99/ano). Necessária para TestFlight e App Store, e portanto para a Fase 10 se o app for para a loja.

## Testes

`npm test` (25 passando) inclui conectar, sincronizar, reenvio sem duplicar, valor impossível ignorado, data futura recusada, conexão de outra pessoa (404), bloqueio sem consentimento, resumo por dia, treino importado nas atividades e desconectar apagando os dados.
