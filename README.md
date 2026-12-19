# StayOn — MVP

App de treino híbrido (musculação, corrida e outras modalidades), dieta, comunidade, profissional e assistente. Este repositório tem o **app mobile** (React Native + Expo + TypeScript + Expo Router) e a **API** (Node + Express + MySQL/TiDB), construídos a partir do design “StayOn — Marca e Produto”.

```
apps/
  api/      API REST (Express 5, mysql2, zod, multer) — banco MySQL (TiDB Cloud grátis)
  mobile/   App Expo (SDK 58, Expo Router, TanStack Query) — roda no Expo Go
```

---

## Como rodar no seu Mac e abrir no iPhone

**Você precisa de:** Node 22 LTS ([nodejs.org](https://nodejs.org)), o app **Expo Go** no iPhone (App Store) e o iPhone **no mesmo Wi‑Fi** do Mac.

0. Banco de dados (uma vez só): crie o arquivo `apps/api/.env` a partir do `apps/api/.env.example` e preencha `DATABASE_URL`. O jeito mais simples é usar o TiDB Cloud grátis com um banco só para testes (`stayon_dev`), sem instalar nada no Mac: passo a passo em [docs/fase-10-deploy.md](docs/fase-10-deploy.md).

1. Baixe o projeto e instale tudo (uma vez só):

   ```bash
   git clone https://github.com/larissacostadev/StayOn.git
   cd StayOn
   npm run setup
   ```

   O `setup` instala as dependências da API e do app e cria o banco com os dados de demonstração.

2. Em um Terminal, ligue a API (deixe aberto):

   ```bash
   npm run api
   ```

   Ela mostra os endereços do Mac na rede, por exemplo `http://192.168.0.12:4000`.

3. Em **outro** Terminal, ligue o app:

   ```bash
   npm run app
   ```

4. Abra a **Câmera** do iPhone, aponte para o QR code que aparece no Terminal e toque em “Abrir no Expo Go”.

Na primeira vez, o macOS pode perguntar se o Node pode aceitar conexões na rede: responda **Permitir**. Sem isso o iPhone não alcança a API.

**Se o app mostrar “Sem conexão com a API”:** confira se o `npm run api` está rodando, se o iPhone está no mesmo Wi‑Fi e se a rede não bloqueia aparelhos entre si (Wi‑Fi de empresa ou de faculdade costuma bloquear). Nesse caso, use o hotspot do iPhone no Mac.

**Rede que bloqueia (modo túnel):** rode `npm run app:tunnel`. No modo túnel o app não descobre o IP da API sozinho; crie o arquivo `apps/mobile/.env` com `EXPO_PUBLIC_API_URL=http://IP-DO-MAC:4000` (o IP aparece no Terminal da API) e reinicie o `npm run app:tunnel`.

### Conta de demonstração

Ainda não há login de verdade. O app usa uma usuária de demonstração fixa:

| | |
|---|---|
| Cliente | **Bia Martins** — `bia@email.com` / senha `stayon123` |
| Profissional | **Ana Prado** (personal) — entra pelo cadastro, opção “Sou profissional” |
| Códigos de convite | `ANA-4821` (personal), `RAF-1180` (nutricionista) |

Na primeira abertura o app mostra o onboarding. Para ver o onboarding de novo ou voltar os dados ao início: `npm run db:reset` (com a API parada) e depois `npm run api`.

### Outros comandos

| Comando (na raiz) | O que faz |
|---|---|
| `npm test` | Testes de ponta a ponta da API. Usam um banco só deles, que é **apagado** a cada rodada: `TEST_DATABASE_URL=mysql://…/stayon_test npm test` |
| `npm run check` | Checagem de tipos da API e do app + lint do app |
| `npm run db:reset` | Apaga e recria o banco com os dados de demonstração |

---

## O que funciona

**Visual “Pulso” (v2):** fundo nuvem com brilho pêssego e rosa, cards brancos bem arredondados com sombra suave, cards de destaque em degradê laranja → rosa → ameixa, tipografia Outfit em caixa normal (sem caixa alta), números grandes em pontos (Doto), anéis pontilhados com marcador branco, barra de abas flutuante em pílula e controles segmentados com a pílula ativa em degradê. A estrutura das telas e todas as funções continuam as mesmas.

Todas as telas do design, em **claro e escuro** (Configurações → Aparência: claro, escuro ou automático), com estados de carregando, vazio e erro.

- **Onboarding do cliente (13 telas):** boas-vindas, entrar (valida e-mail e senha da conta de teste), cadastro, perfil de uso, modalidades, foco, nível por modalidade, objetivos e rotina, código do profissional (busca o profissional pelo código), aparelhos, dados do corpo, permissões (pede a localização de verdade) e “pronto”. Tudo é salvo no perfil.
- **Onboarding do profissional (8 telas) e painel:** área de atuação, registro, especialidades, perfil público (com foto), serviços e preços (criar, editar, excluir, ativar), plano de assinatura, código de convite (copiar, WhatsApp, compartilhar) e painel com a turma do dia, alertas (parou de treinar, mensagem nova, recorde com “Dar Tá on”), treinos de hoje e lista de clientes.
- **Início:** assistente em destaque, card de sequência (chama com as semanas seguidas, os 7 dias da semana com o ícone do treino de cada dia e um ponto quando o dia teve mais de um, e quanto falta para a meta) e publicações de quem você segue com Tá on, comentários e compartilhamento.
- **Publicações:** criar (a partir do treino, com fotos e vídeos da galeria ou da câmera), editar título, texto e mídias, excluir, curtir/descurtir, comentar, editar e apagar comentário, copiar texto.
- **Treino ao vivo:** corrida, caminhada e bike com **GPS real** (mapa do percurso, distância, pace atual, parciais por km, meta, pausa, bloqueio de tela). Musculação, funcional, natação, yoga e outros com cronômetro.
- **Plano de treino:** programa (divisão e semana), cards por treino (A, B, C, D) com status, séries, exercícios e dia; ao tocar, uma folha mostra o treino, a nota do profissional e os exercícios com **Começar treino** e **Editar treino**. Editar treino abre a biblioteca (busca, grupos, "No treino C" e um toque para pôr ou tirar exercícios); séries, ordem e carga ficam em "Ajustar séries, ordem e carga". Cada exercício da biblioteca tem página própria com como fazer, recorde, evolução (carga ou repetições) e **Adicionar ao treino**. A semana completa (`/plano-semana`) existe, mas não tem mais atalho no Plano, como no design. O treino em andamento tem relógio, "N de M séries", editar e sair no topo, um accordion por exercício com séries (peso e repetições editáveis, "Última vez", menu por série, **Série extra** e **Ver execução**), barra de descanso escura com anel e **Próxima série** (toque nela para +15 s), e **Concluir treino** leva ao resumo (tempo, séries, volume e **Recordes de hoje** por exercício), à publicação e ao **Compartilhar** (imagem sem fundo em PNG, modelos vertical, horizontal e compacto, cor do texto branco, cacau ou ouro; Stories, Copiar, Salvar e Mais). Continua existindo a execução por exercício (séries, repetições, carga opcional, última vez, série extra), descanso com ajuste de −15 s, +15 s e +1 min até 5 min, finalizar e publicar.
- **Montar treino:** criar, editar, reordenar, remover e excluir treinos; biblioteca com busca e grupos; criar, editar e excluir exercícios próprios.
- **Dieta:** macros do dia; cada refeição mostra horário, nome e seta e abre um fluxo em 3 passos: **escolher** entre as opções que o nutricionista liberou, **preparar** (ingredientes com medida caseira, gramas e kcal, e modo de preparo em accordions) e **concluir** (dá para concluir sem abrir a receita; os macros do dia usam a opção escolhida; dá para registrar a foto do prato). Na Dieta, a faixa de receitas mostra o que ainda cabe nas metas do dia. **Receitas** com busca, categorias, filtros rápidos (até 300 kcal, +20 g de proteína, até 10 min), sugestão do nutricionista, selo "Do seu plano" e favoritas (coração); a página da receita ajusta porções, deixa marcar ingredientes e conclui a refeição do plano (crepioca, panqueca de banana, açaí proteico, café proteico, pão de mel fit, overnight oats). Também: editar e excluir refeições próprias (as do nutricionista só ele altera; o botão de adicionar saiu, como no design), água com desfazer.
- **Progresso:** semana, mês e ano; composição corporal, medidas (registrar, editar, excluir), pace e recordes, conquistas, nível, medalhas, desafios (participar, ranking, sair).
- **Perfil de outra pessoa:** seguir e deixar de seguir, mensagem, abas Atividades, Galeria e Mais.
- **Mensagens:** conversas com profissionais, amigos e grupo, enviar treino de hoje (também pelo +), apagar mensagem, nova conversa. Com profissional, o topo mostra o tempo típico de resposta calculado na própria conversa, e o treino que ele manda aparece como "Ver Treino C".
- **Assistente On:** em **modo demonstração identificado na tela** (ver abaixo).
- **Minha conta:** editar perfil (nome, usuário com checagem de disponibilidade, bio, cidade, modalidades, nível e sequência visíveis), foto (câmera, galeria com corte quadrado, remover), dados pessoais, alterar senha (com regras e força), configurações (aparência, notificações, privacidade, unidades) e baixar meus dados.
- **Compartilhar nos stories:** card do treino com foto, mapa, só números ou recorde; escolha dos dados; envio pelo menu do iPhone (Instagram, WhatsApp) ou salvar na galeria.

### Assistente On (IA)

O On roda atrás de uma camada de serviço na API (`apps/api/src/services/ai`). Hoje ele está em **modo demonstração**: responde com regras simples sobre os seus dados reais (treino de hoje, evolução, recordes, próxima refeição, dor → encaminha para o profissional). A tela mostra o aviso “Modo demonstração” e nenhuma resposta se apresenta como IA.

Para ligar a IA de verdade (Claude), no Mac:

```bash
cp apps/api/.env.example apps/api/.env
# edite apps/api/.env:  AI_PROVIDER=anthropic  e  ANTHROPIC_API_KEY=sua-chave
```

A chave fica só no servidor (no seu Mac). **Nunca** coloque a chave no app nem em mensagens.

---

## Integrações pendentes

| Integração | Situação | O que falta |
|---|---|---|
| Login e cadastro reais | Usuária de demonstração fixa; o servidor já é multiusuário (tudo usa `req.userId`) | Sessão com token (por exemplo Supabase Auth, Clerk ou JWT próprio), recuperação de senha por e-mail, Entrar com Apple e Google |
| IA do assistente | Modo demonstração | Chave da Anthropic no `.env` da API (já implementado em `services/ai/anthropic.ts`) |
| Relógio, pulseira, cinta e balança (Mi Band, balança OKOK) | Mostrados como “não conectado” | Development build (o Expo Go não acessa Bluetooth) e o SDK ou protocolo de cada aparelho |
| Apple Saúde / Health Connect | Não conectado | Development build com `react-native-health` / Health Connect |
| Notificações push | Preferências salvas | `expo-notifications`, conta Apple Developer e um serviço de envio |
| GPS em segundo plano | Só com a tela aberta | Development build com `expo-task-manager` e permissão “Sempre” |
| Pagamentos (assinatura Pro e serviços do profissional) | Telas prontas, sem cobrança | Gateway (Stripe, Mercado Pago ou Pagar.me) e a decisão dos **preços reais** (os da tela são exemplos) |
| Verificação de CREF/CRN | Dados salvos, sem conferência | Processo manual ou consulta aos conselhos |
| Fotos de progresso privadas e foto de início | Não disponível | Armazenamento privado e tela própria |
| Fotos de execução dos exercícios | 33 exercícios da biblioteca com 2 fotos (início e fim) do [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), em domínio público (Unlicense), animadas no app; os demais ficam sem imagem | Vídeos ou GIFs próprios ou licenciados para o restante (nada foi inventado) |
| Fotos das receitas | Bloco colorido com ícone | Fotos próprias |
| Valores nutricionais | Aproximados pela Tabela TACO, arredondados | Revisão por nutricionista antes do uso real |
| Fotos da tela de boas-vindas | Espaços com o ícone de cada esporte | Fotos com direito de uso, trocadas em `apps/mobile/src/app/onboarding/index.tsx` |
| Hospedagem | API no Render e banco no TiDB Cloud, planos grátis ([guia](docs/fase-10-deploy.md)) | Plano pago do Render para a API não dormir |

## Limitações conhecidas

- O celular precisa estar no mesmo Wi‑Fi do Mac (ou usar o modo túnel com `EXPO_PUBLIC_API_URL`).
- O lado profissional usa a conta de teste da Ana Prado. Ao fechar o app, ele volta para a conta da Bia.
- Unidades em milhas e libras ficam salvas, mas as telas ainda mostram km e kg.
- Calorias do treino ao vivo são **estimadas** pelo tipo de atividade, distância e peso (não há sensor de batimentos).
- Enviar foto pelo chat, buscar profissionais, planos prontos, montar planos para clientes e o QR code de convite ainda não estão disponíveis (o app avisa quando tocados).
- Vídeos publicados abrem no player do iPhone (não tocam dentro do card).
- Os dados de demonstração (histórico de 150 dias, percursos de GPS dos treinos antigos, pesagens) são gerados pelo `seed` para o app não abrir vazio. Treinos novos usam o GPS de verdade.
- Em aparelhos Android, o app roda, mas foi conferido pensando no iPhone.
- Opções de refeição e receitas novas entram no banco ao rodar `npm run db:reset` (o banco existente ganha as receitas e as fotos dos exercícios sozinho, mas as opções por refeição da Bia vêm do seed).
- **Personalizar** treino (terceiro botão do design) ainda não existe: falta definir o que ele faz de diferente de Editar.

## Estrutura do código

**API** (`apps/api/src`): `db/migrations/001_base.sql` (tabelas), `db/seed.ts` (dados de demonstração), `routes/` (me, users, posts, training, nutrition, progress, messages, ai, pro), `services/` (estatísticas, serialização, IA), `api.test.ts` (8 testes de ponta a ponta).

**App** (`apps/mobile/src`): `app/` (rotas do Expo Router: abas, onboarding, pro, conta e telas de fluxo), `components/` (design system em React Native: textos, botões, controles, cards, anel de progresso, gráficos, mapa do percurso, medalhas, folhas inferiores), `theme/` (tokens do visual Pulso, claro e escuro), `api/` (cliente, tipos e hooks), `lib/` (formatação pt-BR, GPS, mídia, sessão de treino).
