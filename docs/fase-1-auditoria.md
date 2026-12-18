# StayOn — Fase 1: auditoria técnica e arquitetura proposta

Data: 18/12/2026 · Base analisada: `main` em `da10145`

Este documento só diagnostica e propõe. Nenhuma alteração estrutural foi feita nesta fase.

---

## 1. O que existe hoje

| Parte | Tecnologia | Situação |
|---|---|---|
| App | Expo SDK 58, React Native 0.88, Expo Router, TanStack Query 5, TypeScript | 66 telas, roda no Expo Go |
| API | Node ≥ 20.19, Express 5, Zod 4, Multer 2, TypeScript (tsx) | 10 grupos de rotas, cerca de 2.100 linhas |
| Banco | SQLite (better-sqlite3, síncrono), arquivo em `apps/api/data/` | 35 tabelas, chaves estrangeiras, `CHECK`s, `ON DELETE CASCADE` |
| Migrações | `schema.sql` + `ALTER TABLE` condicionais em `db/index.ts` | Não há versionamento de migrações |
| Arquivos | Disco local `apps/api/uploads/`, servidos por `express.static` em `/uploads` | URLs públicas e permanentes |
| IA | Interface `AiProvider` com dois provedores: `DemoProvider` (regras) e `AnthropicProvider` (chave só no servidor) | Sem ferramentas (tool calling): os dados vão resumidos no prompt |
| Testes | `node:test` com 12 testes de API | Sem testes do app |
| Ambientes | `apps/api/.env` (lido com `process.loadEnvFile`), `.env.example` versionado | Não há homologação nem produção |

O que já está bem feito e deve ser mantido:
- Validação com Zod em quase todas as rotas de escrita.
- SQL sempre parametrizado (`?`). Não achei concatenação de entrada do usuário em SQL.
- As regras de acesso já existem por rota, todas baseadas em `req.userId`: `requirePro`, `requireClient`, `canSee`, visibilidade de atividades.
- O tratamento de erros não vaza stack nem detalhes internos para o cliente.
- A chave de IA nunca vai para o app. O app só fala com a API.
- Senhas com `scrypt` + salt e comparação em tempo constante (`timingSafeEqual`).
- No app, um padrão de erro, toast e `Button loading` já é usado em boa parte das telas.

---

## 2. Vulnerabilidades críticas (sinalizadas antes de continuar)

> Hoje o app é uma demonstração na rede local. **Nada disto pode ir para a internet como está.**

| # | Gravidade | Problema | Onde |
|---|---|---|---|
| C1 | **Crítica** | **Não existe autenticação.** A API confia no cabeçalho `x-user-id` enviado pelo app. Qualquer pessoa na mesma rede pode mandar `x-user-id: 6` e virar a profissional Ana: lê exames, medidas e rotina de todos os clientes, apaga dados, manda mensagens. Sem cabeçalho, vira a Bia. | `middleware/auth.ts`, `api/client.ts` (`setActingUser`) |
| C2 | **Crítica** | **Exames e arquivos de saúde em URL pública e permanente.** `client_files` (PDFs de exame, bioimpedância) e fotos ficam em `/uploads/<uuid>.<ext>`, sem nenhuma checagem de quem acessa. | `app.ts` (`express.static`), `lib/docUpload.ts` |
| C3 | Alta | **O upload confia no que o cliente diz.** O MIME vem do próprio cliente e a extensão vem do nome original do arquivo. Dá para gravar `x.html` ou `x.svg` dizendo que é `image/jpeg`. O arquivo é servido no mesmo domínio da API, o que abre XSS armazenado na versão web e hospedagem de arquivos arbitrários. O EXIF (inclusive GPS) não é removido. | `lib/upload.ts`, `lib/docUpload.ts` |
| C4 | Alta | A API escuta em `0.0.0.0`, com **CORS aberto para qualquer origem** e **sem nenhum rate limit**: login, IA (custo) e uploads. | `server.ts`, `app.ts` |
| C5 | Média | IA sem limite por usuário nem global. Quando houver chave paga, qualquer pessoa gera custo. Nome e dados de saúde vão ao provedor sem consentimento registrado. | `routes/ai.ts`, `services/ai/client.ts` |
| C6 | Baixa | `.gitignore` lista `.env.example` como ignorado, mas o arquivo está versionado. É só uma inconsistência, sem segredo. | `.gitignore` |

Verificações que deram **limpo**:
- **Segredos no Git:** procurei chaves Anthropic, Google e padrões de `api_key` nos 16 commits e não achei nenhuma. Não há nada para rotacionar.
- **Dependências da API:** `npm audit` deu 0 vulnerabilidades.
- **Dependências do app:** 6 moderadas, em `css-what` e `minimatch`. São transitivas das ferramentas do Expo e de build, não vão para o app. Resolvem na próxima atualização do Expo, sem `--force`.

---

## 3. Funcionalidades que hoje são demonstração

Está tudo identificado na interface como "demonstração". Não há dado fictício apresentado como real, exceto os usuários do seed.

| Funcionalidade | Hoje | Precisa de |
|---|---|---|
| Login, cadastro, sair | `check-login` só confere a senha, depois o app "vira" o usuário via `x-user-id`. Atalhos de contas demo na tela Entrar. | Auth real (Fase 3) |
| Esqueci a senha | Toast "chega com a autenticação real" | Fluxo de recuperação + envio de e-mail |
| Apple / Google | Alerta explicando | OAuth/OIDC oficial |
| Aparelhos conectados, sessões | Fixo "Este iPhone" | Tabela de sessões |
| Excluir conta | Alerta | Exclusão LGPD |
| Conectar relógio / Saúde | Toast "precisa de build nativo" | HealthKit / Health Connect (Fase 8) |
| Conta profissional | Entra com a conta da Ana | Cadastro pro real (validação de CREF/CRN é etapa futura) |
| Pagamentos, assinatura | Texto "R$ 0, ainda não ligado" | Fora deste escopo |
| IA | `DemoProvider` por regras quando não há chave | Provedor real + ferramentas (Fase 7) |
| Dados | Seed com 7 pessoas (`npm run seed`) | Continua só em desenvolvimento. Produção começa vazia. |

---

## 4. Estados de carregamento: situação atual

- Componentes que já existem em `components/Feedback.tsx`: `Loading`, `ErrorState`, `useToast`. O `Button` tem a prop `loading`, usada em 37 pontos.
- 35 das 66 telas usam `Loading`/`ErrorState`. Não existe **skeleton** nem um padrão único de **vazio** e **offline**.
- Telas sem estado de carregamento, que é preciso conferir uma a uma na Fase 6:
  - `onboarding/*` (cadastro, entrar, dispositivos, permissões…), `pro/*` (registro, serviços, assinatura, convite…), `iniciar-treino`, `descanso`, `index`.
  - Várias delas são formulários locais e só precisam de `loading` no botão final.
- O chat da IA mostra "digitando", mas não tem streaming, cancelamento nem o aviso de que está consultando dados.
- O TanStack Query já dá cache, deduplicação e retry. Falta configurar timeout, comportamento offline (`onlineManager` + NetInfo) e invalidar cache em todas as mutações.

---

## 5. Arquitetura proposta

```
App (Expo)
  ├─ token de acesso curto em memória + refresh token no expo-secure-store (Keychain/Keystore)
  └─ HTTPS ──► API StayOn (Express 5, a mesma de hoje)
                ├─ auth: argon2id, sessões revogáveis, rate limit, e-mail transacional
                ├─ rotas atuais (mesmo contrato JSON → as telas não mudam)
                ├─ uploads → validação real (magic bytes) → remove EXIF → storage privado → URL assinada curta
                ├─ serviço de IA → ferramentas só de leitura, presas ao usuário da sessão → provedor (Gemini/Groq/OpenRouter/Claude)
                ├─ saúde: endpoint de ingestão (dados que o app lê do HealthKit/Health Connect) + webhooks Garmin
                └─ PostgreSQL (RLS como segunda barreira) · storage S3-compatível · logs de auditoria
```

### 5.1 Banco: PostgreSQL (recomendado)

- O PostgreSQL é compatível com o modelo atual: as 35 tabelas viram migrações quase 1:1.
- O que muda: IDs passam a ser `bigint identity`, com UUID público onde o ID aparece em URL. Datas viram `timestamptz`. Os textos JSON viram `jsonb`.
- **Custo real da troca:** o código usa `better-sqlite3`, que é **síncrono**. Todas as rotas e serviços (cerca de 2.100 linhas) passam a usar `await`. É trabalho mecânico, mas toca a API inteira. Por isso entra na Fase 2, com os 12 testes atuais como rede de segurança, mais os novos.
- Biblioteca: **Kysely** (query builder tipado, perto do SQL que já existe) + `pg` + migrações versionadas do próprio Kysely. Não troca para ORM pesado.
- **RLS:** a API conecta com um papel sem `BYPASSRLS` e define `app.user_id` por transação. As políticas garantem que `user_id = current_setting('app.user_id')`, mesmo se uma rota esquecer o filtro. As checagens atuais nas rotas continuam como primeira barreira.
- Tabelas novas:
  - auth: `sessions`, `auth_tokens` (verificação e reset, com hash), `oauth_identities`, `login_attempts`
  - LGPD: `consents` (finalidade, versão, data, revogação), `audit_log`, `data_requests` (exportação e exclusão)
  - mídia: `files` (dono, tipo, tamanho, chave no storage, retenção)
  - saúde: `devices`, `health_samples` (passos, distância, kcal, FC, com origem e ID externo para não duplicar), `sync_runs`
  - IA: `ai_usage` (tokens por usuário/modelo/dia), `ai_tool_calls`, `ai_limits`
- Backup: o Postgres gerenciado tem backup diário + PITR (point-in-time recovery). Um teste de restauração por mês fica documentado.

**Onde hospedar (decisão sua):**

| Opção | Prós | Contras |
|---|---|---|
| **Supabase (Postgres + Storage)**, usando só o banco e o storage, com a auth na nossa API | Plano gratuito para homologação, RLS nativo, storage com URL assinada, região São Paulo | Mais um fornecedor. O plano gratuito pausa por inatividade. |
| Neon (Postgres) + Cloudflare R2 (arquivos) | Gratuito para começar, R2 sem custo de saída | Dois fornecedores para configurar |
| AWS RDS + S3 (sa-east-1) | Mais controle, tudo no Brasil | Mais caro e mais trabalho de operação |

Minha recomendação é **Supabase (região São Paulo) só como Postgres e storage**, mantendo a autenticação na nossa API. Assim a lógica não fica espalhada e dá para trocar de fornecedor depois.

### 5.2 Autenticação (Fase 3)

- **Senhas:** argon2id (`@node-rs/argon2`). Hashes `scrypt` antigos são migrados no próximo login.
- **Política de senha:** mínimo de 10 caracteres + checagem contra senhas vazadas comuns.
- **Sessão:**
  - access token JWT de 15 min (assinado com chave só do servidor) + refresh token opaco de 30 dias, guardado **com hash** na tabela `sessions`;
  - rotação a cada uso; reuso detectado revoga a família inteira;
  - "sair de outros aparelhos" é apagar linhas de `sessions`.
- **No app:** refresh token no `expo-secure-store`, nunca no AsyncStorage.
- **Na web:** cookie `HttpOnly; Secure; SameSite=Lax` + proteção CSRF.
- **Rate limit** por IP e por e-mail (`express-rate-limit` + contador no Postgres). Atraso progressivo e bloqueio temporário depois de várias falhas.
- **Respostas iguais** para "e-mail não existe" e "senha errada", e também na recuperação.
- **Recuperação:**
  - token de 32 bytes aleatórios, guardado só com hash (SHA-256);
  - expira em 30 min e só pode ser usado uma vez; um pedido novo invalida os anteriores;
  - no máximo 3 pedidos por hora;
  - depois de redefinir, todas as sessões são revogadas e o evento vai para `audit_log`.
- **Verificação de e-mail:** mesmo mecanismo.
- **Apple / Google:** `expo-apple-authentication` e o fluxo oficial do Google. A API valida o `id_token` contra as chaves públicas (JWKS) de cada um.
  - Precisa de um **development build**: o Expo Go não serve para Apple Sign-In.
  - Precisa de conta Apple Developer e de projeto no Google Cloud.

### 5.3 Uploads (Fase 5)

- Validar pelo conteúdo (magic bytes, `file-type`), não pelo MIME nem pelo nome.
- Reprocessar imagens com `sharp`: limita a 4096 px, converte para JPEG/WebP e **remove todo o EXIF/GPS**. Isso também neutraliza arquivos maliciosos disfarçados de imagem.
- Nome final é sempre um UUID gerado pelo servidor. PDF passa por checagem de assinatura e fica marcado como `Content-Disposition: attachment`.
- Bucket **privado**. A API devolve URL assinada de 10 min só para quem pode ver: dono, seguidores conforme a privacidade, profissional vinculado no caso de exames. O `/uploads` público deixa de existir.
- Exclusão apaga do storage e da tabela `files`. Uma rotina remove órfãos e aplica a retenção.

### 5.4 Inteligência artificial (Fase 7)

**Arquitetura:** `AiService` → `ProviderRouter` (por ambiente: modelo principal + reserva opcional) → adaptadores `gemini`, `groq`, `openrouter`, `anthropic`. Todos falam o mesmo formato interno de mensagens e ferramentas. A interface `AiProvider` atual é o ponto de partida.

**Ferramentas (somente leitura, sempre com o `userId` da sessão, nunca vindo do modelo ou do app):**

| Ferramenta | Fonte no banco atual | Parâmetros validados |
|---|---|---|
| `get_user_profile` | `profiles` (sem e-mail e sem telefone) | — |
| `get_user_goals` | `profiles` (meta semanal), `nutrition_targets` | — |
| `get_current_workout_plan` | `plan_sessions`, `workouts`, `workout_exercises` | `from`, `to` (máx. 31 dias) |
| `get_workout_history` | `activities`, `set_logs`, `completion` (treinos incompletos) | período, tipo, limite ≤ 100 |
| `get_missed_workouts` | `plan_sessions` sem `activities` correspondente | período |
| `get_user_progress` | `measurements` (peso, %G, circunferências, bioimpedância) | período |
| `compare_progress_periods` | cálculo no servidor sobre os dados acima | dois períodos de mesmo tamanho |
| `get_nutrition_history` | `meals`, `meal_logs` (incl. refeição livre), `water_logs`, `nutrition_targets` | período (máx. 31 dias) |
| `get_user_achievements` | `user_achievements`, sequência, nível | — |
| `get_activity_history` | `activities` (distância, kcal, FC média registrada) | período |
| `get_connected_health_data` | `health_samples` (**ainda não existe**: passos e FC diária chegam na Fase 8) | métrica, período |

Até a Fase 8, `get_connected_health_data` responde "nenhum aparelho conectado". O agente diz isso, não inventa.

**Regras do agente:**
- Prompt de sistema versionado (`prompts/v1.ts`).
- Dados das ferramentas vão marcados como *dados*, nunca como instruções. Isso protege contra prompt injection vinda de, por exemplo, o nome de um treino.
- Sem diagnóstico e sem prescrição. Diferencia "registrado", "calculado" e "sugestão".
- Os dados do banco têm prioridade sobre o que foi dito antes na conversa.

**Controles:**
- timeout de 30 s, 1 retry com backoff, reserva só se estiver configurada;
- streaming (SSE) para o app;
- limites em tabela (`ai_limits`), sem precisar publicar o app de novo: por minuto, por dia, tokens máximos por pedido, teto global diário;
- registro de tokens por usuário e por modelo;
- quando a cota gratuita acaba, mensagem amigável e "tentar de novo mais tarde". **Nunca** muda para modelo pago sem configuração explícita.

**Provedores (a confirmar nos termos vigentes antes de ligar, porque limites e regras mudam com frequência):**

| | Gemini API | Groq | OpenRouter |
|---|---|---|---|
| Gratuito | Sim, com limites por modelo | Sim, com limites por modelo | Alguns modelos `:free`, com limites diários |
| Ferramentas | Sim (function calling) | Sim, na maioria dos modelos | Depende do modelo |
| Velocidade | Boa | Muito alta | Varia por modelo |
| **Privacidade no gratuito** | Pelos termos que conheço, conteúdo do nível **gratuito pode ser usado para melhorar os produtos do Google e revisado por pessoas**. O nível pago não. | Política declara não treinar com dados de API (confirmar) | Depende de cada fornecedor por trás. Modelos gratuitos costumam ter registro e treino. |

**Ponto de atenção LGPD:** dados de saúde são **dados sensíveis**. Minha recomendação:
1. Testar o Gemini gratuito **só com as contas de seed (fictícias)** em desenvolvimento.
2. Com usuários reais, usar nível pago (Gemini pago, Groq ou Claude) com termos de não-treinamento, consentimento específico registrado e envio mínimo: só as métricas da pergunta, sem nome nem e-mail.

### 5.5 Integrações de saúde (Fase 8)

| Plataforma | Como | O que falta |
|---|---|---|
| Apple Health / Apple Watch | HealthKit **no aparelho**: o app lê e envia à API. Não existe API em nuvem da Apple. | **Development build** (sai do Expo Go), conta **Apple Developer** (pago, anual), textos de permissão, revisão da App Store |
| Health Connect (Android) | Biblioteca nativa no aparelho | Development build, formulário de permissões do Google Play |
| Garmin | Garmin Connect Developer Program (Health/Activity API, OAuth + webhooks na API) | **Aprovação comercial da Garmin.** Não dá para começar sem ela. |
| Xiaomi / Redmi / Zepp | Não há API pública aberta para terceiros que eu conheça. O caminho oficial é o Mi Fitness/Zepp gravar no **Apple Saúde / Health Connect** e o StayOn ler de lá. | Nada extra, além do item acima |

Nada de scraping nem de pedir senha de outro serviço. A tela de dispositivos continua dizendo "em breve" até cada integração funcionar de verdade.

### 5.6 LGPD, segurança e operação (Fases 4, 9 e 10)

**LGPD:**
- Consentimentos por finalidade e versão: dados de saúde, IA, aparelhos, notificações. Revogação na tela de Configurações que já existe.
- Exportação em JSON: já existe `GET /me/export`, que vai ser ampliado. Exclusão real de conta com prazo e efeito em cascata.
- Política de privacidade e termos de uso. **O texto jurídico precisa ser revisado por advogado.** Eu preparo o rascunho técnico.

**Segurança da API:**
- `helmet` para os cabeçalhos de segurança.
- CORS só para os domínios do app web.
- HTTPS obrigatório.
- Limite de corpo de requisição.
- Logs sem tokens, senhas ou conteúdo de saúde.

**Cookies:** só se houver versão web. No celular não há cookies: a sessão fica no Keychain/Keystore.

**Segredos:**
- `.env` só local. Em homologação e produção, ficam no gerenciador de segredos do host.
- Chaves separadas por ambiente. Validação das variáveis no boot (Zod), com a API recusando subir se faltar alguma.
- Só variáveis `EXPO_PUBLIC_*` vão para o app, e nenhuma delas é segredo.

**Monitoramento:** Sentry (app + API, com remoção de dados pessoais) e health check.

**Deploy:** um host Node simples (Render, Railway ou Fly.io, região mais próxima do Brasil).
- Ambientes `dev`, `homolog` e `prod`.
- Builds do app via **EAS**: o Expo Go não serve para produção nem para saúde ou Apple Sign-In.

---

## 6. Telas que dependem do backend (mapa)

| Telas | Situação |
|---|---|
| Início, Plano (treino/dieta), Progresso, Conquistas, Perfil, Feed, Post, Comentários, Mensagens, Conversa, Receitas, Refeição, Treino ao vivo/concluído, Configurações, Conta, todas as telas `pro/*`, Agendar consulta | **Já usam a API real.** Precisam de sessão autenticada no lugar de `x-user-id` e das URLs assinadas de imagem. |
| Entrar, Cadastro, Esqueci a senha (tela nova no mesmo visual), Senha | Ligar à auth real |
| Dispositivos, Permissões (onboarding), Aparelhos conectados | Ligar à Fase 8 e a sessões |
| Assistente | Streaming, ferramentas, limites, consentimento |

---

## 7. Ordem e decisões que dependem de você

1. **Hospedagem do banco e dos arquivos:** recomendo Supabase em São Paulo, como Postgres + Storage. Plano gratuito para homologação.
2. **Autenticação na nossa API** (recomendado) ou Supabase Auth.
3. **IA:** Gemini gratuito só com dados de teste. Com usuários reais, nível pago com não-treinamento.
4. **Contas externas que só você pode criar:**
   - Apple Developer (pago);
   - Google Cloud (OAuth e Gemini);
   - provedor de e-mail transacional (Resend ou Amazon SES, ambos com nível gratuito);
   - Sentry;
   - host da API;
   - Garmin Developer Program (exige aprovação).
5. **Sair do Expo Go para development build:** necessário para HealthKit, Health Connect e Apple Sign-In. Exige Xcode no Mac, ou EAS Build na nuvem.

Sugestão de próximo passo, sem custo e sem conta externa: **Fase 2 + Fase 3 em desenvolvimento local**. Postgres via Docker no Mac, migrações, RLS e auth real com argon2id, sessões e recuperação de senha (e-mail impresso no terminal até existir o provedor). Fecha as falhas C1–C4 sem mudar nenhuma tela.
