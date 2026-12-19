# Fase 10 — StayOn online, grátis (TiDB Cloud + Render)

Com isto a API sai do seu Mac: o app funciona em qualquer rede (4G, outro Wi‑Fi), sem precisar do `npm run api` aberto.

| Parte | Onde | Custo |
|---|---|---|
| Banco de dados (MySQL) | TiDB Cloud, plano Starter | Grátis (cota mensal; sem cartão) |
| API | Render, plano Free | Grátis |
| Fotos e arquivos | Dentro do banco (em pedaços de 2 MB) | Grátis |
| IA (On) e voz | Groq, que você já usa | Grátis |

**Limites do grátis que você vai notar**
- A API do Render **dorme depois de 15 min sem uso**. A primeira abertura depois disso demora cerca de 1 minuto. O app já espera esse tempo; depois fica rápido.
- O banco grátis do TiDB tem uma cota mensal de uso, de sobra para testes e os primeiros usuários. Se acabar, ele fica mais lento e o painel avisa. Nada é cobrado sem você cadastrar um cartão.

**Segurança:** senhas e chaves vão **só** nos painéis do TiDB/Render ou no arquivo `apps/api/.env` do seu Mac. Nunca no código, em print ou em mensagem.

---

## 1. Banco no TiDB Cloud (10 min)

1. Entre em **tidbcloud.com** e crie a conta (pode usar o Google ou o GitHub).
2. Crie um cluster **Starter** (o grátis). Região: **AWS — N. Virginia (us-east-1)**, a mesma do Render. Nome: `stayon`.
3. Quando ficar pronto, abra o cluster e clique em **Connect**:
   - Em "Connect With", escolha **General**.
   - Clique em **Generate Password** e guarde a senha num lugar seguro (o gerenciador de senhas do iPhone ou do Mac serve). Ela só aparece uma vez.
   - Anote **HOST** (algo como `gateway01.us-east-1.prod.aws.tidbcloud.com`), **PORT** (`4000`) e **USERNAME** (algo como `2abcXYZ.root`).
4. No menu do cluster, abra o **SQL Editor** e rode:

   ```sql
   CREATE DATABASE stayon;
   CREATE DATABASE stayon_dev;
   ```

   `stayon` é o banco de verdade (produção). `stayon_dev` é para testar no seu Mac.

5. Monte os dois endereços (troque os valores em MAIÚSCULAS):

   ```
   mysql://USERNAME:SENHA@HOST:4000/stayon
   mysql://USERNAME:SENHA@HOST:4000/stayon_dev
   ```

   Se a senha tiver algum dos caracteres `@ : / ? # %`, gere outra. Fica mais simples.

As tabelas são criadas sozinhas na primeira vez que a API liga.

## 2. Usar o TiDB também no seu Mac (desenvolvimento)

Assim você não precisa instalar MySQL no Mac.

1. Na pasta do projeto, crie `apps/api/.env` a partir do `apps/api/.env.example` (se ainda não tiver).
2. Preencha a linha `DATABASE_URL` com o endereço do **`stayon_dev`**.
3. No Terminal, na raiz do projeto:

   ```bash
   npm install --prefix apps/api
   ```

   ```bash
   npm run db:reset
   ```

   ```bash
   npm run api
   ```

   O `db:reset` cria as contas de demonstração (bia@email.com / stayon123…) **só no `stayon_dev`**. Ele se recusa a rodar em produção.

Os arquivos antigos (`apps/api/data/stayon.db` e `apps/api/uploads/`) não são mais usados e podem ser apagados.

## 3. API no Render (10 min)

1. Entre em **render.com** e crie a conta com o **GitHub** (a mesma conta onde está o StayOn).
2. Clique em **New → Blueprint** e escolha o repositório **StayOn**. O Render lê o arquivo `render.yaml` da raiz e mostra o serviço `stayon-api`.
3. Ele pede os valores que não ficam no código:
   - `DATABASE_URL`: o endereço do banco **`stayon`** (o de produção, não o `_dev`).
   - `AI_API_KEY`: a sua chave do Groq (a mesma do `.env` do Mac, ou uma nova em console.groq.com/keys).
4. Clique em **Apply**. O primeiro deploy leva uns 3 a 5 minutos.
5. Quando terminar, copie o endereço do serviço (algo como `https://stayon-api.onrender.com`) e abra `ENDEREÇO/health` no navegador. Deve aparecer `{"ok":true,"name":"StayOn API"}`.

`FILES_SECRET` e `AUTH_PEPPER` são gerados pelo próprio Render. Não troque depois: links de fotos e códigos em andamento deixariam de valer.

A cada `git push` na `main`, o Render atualiza a API sozinho.

## 4. Apontar o app para a API online

1. Crie (ou edite) o arquivo `apps/mobile/.env` com:

   ```
   EXPO_PUBLIC_API_URL=https://stayon-api.onrender.com
   ```

   Use o endereço que o Render mostrou.

2. Reinicie o app (`npm run app`) e abra no Expo Go.

Para voltar a usar a API do Mac, apague essa linha e reinicie o `npm run app`.

O banco de produção começa **vazio**: sem as contas de demonstração, porque a senha delas é pública. Crie a sua conta pelo cadastro do app. A biblioteca de exercícios, alimentos, receitas e conquistas entra sozinha.

## 4b. Instalar como app (PWA), sem Expo Go

O Render também serve a versão web do app no mesmo endereço da API (o build roda `npm run build:web`).

1. No iPhone, abra **https://stayon-api.onrender.com** no **Safari**.
2. Toque em **Compartilhar** (o quadrado com a seta) → **Adicionar à Tela de Início** → **Adicionar**.
3. O ícone do StayOn aparece na tela. Para outra pessoa usar, é só mandar o link.

Como a sessão funciona na web: o token de renovação fica num cookie `HttpOnly` (o JavaScript não lê), e o de acesso só na memória. Nada de senha ou token no armazenamento do navegador.

Limites da versão web: não lê o Apple Saúde, o GPS só grava com o app aberto na tela, e a primeira abertura depois de 15 min parado demora (o Render acorda).

## 4c. Contas de demonstração (comunidade) em produção

Cria 17 contas (Bia, Ana, Camila, Mariana, Pedro, Larissa…) com treinos, corridas, publicações, curtidas, comentários e seguidores, **sem apagar nada** do banco. Todas usam a mesma senha, que você escolhe no Terminal.

No Terminal do Mac, na pasta `StayOn/apps/api`:

```bash
npm run demo:add
```

Ele usa o servidor do `DATABASE_URL` do `.env`, mas grava sempre no banco `stayon` (o do app online), mesmo que o `.env` aponte para o `stayon_dev`. A primeira linha mostra onde gravou e o fim lista os e-mails (`nome.demo@example.com`). O domínio `example.com` não recebe e-mail.

- Essas contas viram "perfis sugeridos": quem já tinha conta passa a segui-las, e toda conta nova começa seguindo (dá para deixar de seguir).
- Os desafios de exemplo não são criados.
- Para tirar tudo: `npm run demo:remove`.

## 5. Ainda falta para lançar de verdade

- **E-mail de verdade** (código de "esqueci a senha" e verificação), pelo Brevo grátis (300 por dia, sem domínio):
  1. Crie a conta em brevo.com. Em **Senders, Domains & Dedicated IPs → Senders**, adicione o seu e-mail e confirme com o código que chega nele.
  2. Em **SMTP & API → API Keys**, gere uma chave.
  3. No Render, serviço stayon-api → **Environment**, adicione `MAIL_PROVIDER` = `brevo`, `MAIL_FROM` = `StayOn <seu-email-confirmado>` e `BREVO_API_KEY` = a chave. Salve.
  Sem domínio próprio, alguns e-mails podem cair no spam. Com domínio, o Brevo ou o Resend entregam melhor.
- **Desafios** (corrida do mês etc.): os da demonstração não vão para produção. Criar desafios reais fica para uma próxima etapa.
- **Backup extra:** o TiDB já faz backup automático. Para ter uma cópia sua, rode no Mac `npm run db:backup --prefix apps/api` com o `DATABASE_URL` de produção. Ele gera um arquivo JSON em `apps/api/data/backups/`.

## Para quem mexe no código

- Driver: `mysql2/promise`. `db.prepare(sql).get/all/run` devolve Promise (use `await`); placeholders `?` ou `@nome`.
- Transações: `await tx(async () => { ... })`. Toda chamada ao `db` dentro dela usa a mesma conexão.
- Horários gravados pelo banco são UTC (`UTC_TIMESTAMP()`); datas do app (`date`, `started_at`) são texto no horário de Brasília, como antes.
- Esquema: `apps/api/src/db/migrations/001_base.sql`. Mudança nova = arquivo novo (`002_...sql`), aplicado uma vez na subida.
- Compatível com MySQL 8 e TiDB: colunas com valor padrão são `VARCHAR` (o TiDB não aceita padrão em `TEXT`), e cada tabela tem `AUTO_ID_CACHE=1` num comentário que só o TiDB lê, para os ids crescerem em ordem.
- Testes: `TEST_DATABASE_URL=mysql://…/stayon_test npm test`. O banco é apagado a cada rodada e precisa ter "test" no nome.

## 4d. Fotos da dieta e plano alimentar real

- Fotos de pratos em `apps/api/static/food/` (fotos grátis do Pexels, licença livre, sem crédito obrigatório). Aparecem nas refeições, opções e receitas.
- Plano alimentar real (copiado do app da nutricionista) em `apps/api/src/db/diet-plan.ts`. Para colocar na sua conta, com a Ana Prado como nutricionista:
  `cd apps/api && npm run dieta:minha` (pede o e-mail da conta). Troca as refeições que a conta tem hoje.
