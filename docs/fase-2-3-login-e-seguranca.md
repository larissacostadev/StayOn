# StayOn — Fases 2 e 3: banco, login real e segurança

Data: 18/12/2026. Tudo grátis: nenhuma conta ou serviço pago.

## Decisões (pedido: "nada pago, simplificar o que der")

| Tema | Decisão | Por quê |
|---|---|---|
| Banco | **Continua SQLite**, agora com migrações versionadas e backup | Grátis e sem instalar nada. Trocar para PostgreSQL obrigaria a reescrever a API inteira. Isso só vale quando o app for para a internet (Supabase ou Neon, ambos com plano grátis). |
| Isolamento de dados | Regras de acesso em cada rota, a partir do usuário da **sessão**, cobertas por testes | O SQLite não tem Row Level Security. Ela entra junto com o PostgreSQL. |
| Senhas | **scrypt** (já vem no Node), parâmetros OWASP N=2^15, r=8, p=3 | Algoritmo moderno equivalente ao Argon2id e sem pacote nativo para instalar. Hashes antigos são atualizados no próximo login. |
| Sessão | Tokens **opacos** aleatórios: acesso de 15 min + renovação de 30 dias com rotação. O banco guarda só o hash SHA-256. | Mais simples que JWT e permite encerrar uma sessão na hora. |
| E-mail | Em desenvolvimento, o e-mail aparece **no terminal da API** | Grátis. Para enviar de verdade, há o plano grátis do resend.com (`MAIL_PROVIDER=resend`). |
| Apple / Google | **Fora por enquanto** | Apple exige conta de desenvolvedor paga. Google exige sair do Expo Go. |

## O que foi feito

### Contas e login
- **Criar conta** com e-mail e senha. A conta é criada na tela "Crie sua conta" e o restante do cadastro continua igual. O aceite dos termos fica registrado, com a versão.
- **Entrar** e **sair**. Sair encerra a sessão no servidor e apaga os tokens do celular.
  - Está em Minha conta → Sair da conta e no painel do profissional (Perfil → Sair da conta).
- **Aparelhos conectados** (Minha conta): lista onde a conta está aberta, com opção de sair de um aparelho ou de todos os outros.
- **Esqueci minha senha**, nas telas de Entrar e de Alterar senha:
  - código de 8 caracteres, válido por 30 minutos, de uso único;
  - 5 tentativas por código; pedir um novo invalida os anteriores; no máximo 3 pedidos por hora por e-mail;
  - a resposta é a mesma exista ou não a conta;
  - depois de redefinir, **todas as sessões são encerradas**.
- **Confirmar e-mail**: o código chega no cadastro e pode ser pedido de novo em Minha conta → Confirmar e-mail. Trocar o e-mail em Dados pessoais exige confirmar de novo.
- **Alterar senha**: pede a senha atual e, por padrão, encerra os outros aparelhos.
- **Política de senha** (cadastro, troca e redefinição): mínimo de 8 caracteres, com letras e números, não pode ser uma senha comum e não pode conter o e-mail.
- **Contra força bruta:**
  - 5 erros por e-mail em 15 min bloqueiam aquele e-mail, inclusive os que não existem, para não revelar quais contas existem;
  - limites por IP no cadastro, no login, na renovação de sessão e nos códigos;
  - a mesma mensagem "E-mail ou senha incorretos" para os dois casos e o mesmo tempo de resposta.
- **Registro de segurança** (`audit_log`): cadastro, login, falhas, trocas e redefinição de senha, sessões encerradas. Nunca guarda senha, token ou código.

### Proteção da API
- **Sem sessão válida, nada responde.** O antigo cabeçalho `x-user-id`, que permitia se passar por qualquer pessoa, **foi removido**, assim como `/demo/accounts` e `/me/check-login`.
- **CORS** só para os endereços web listados (o app de celular não usa CORS).
- Cabeçalhos de segurança: `nosniff`, `X-Frame-Options`, CSP, `Referrer-Policy`, e HSTS em produção.
- Os segredos ficam só no servidor (`apps/api/.env`, validado ao iniciar). Em desenvolvimento são gerados sozinhos em `data/dev-secrets.json`, fora do Git.

### Fotos e arquivos
- O tipo é conferido pelo **conteúdo do arquivo**, não pelo nome nem pelo tipo informado. Um HTML ou SVG disfarçado de foto é recusado.
- Fotos JPEG e PNG perdem os **metadados**: localização GPS, câmera e textos.
- O nome do arquivo é sempre aleatório, escolhido pelo servidor.
- O app também converte as fotos em JPEG, até 2048 px, antes de enviar.
- **Arquivos privados:** `/uploads` só abre com **link assinado que expira em 1 a 2 horas**. A API assina os links automaticamente nas respostas. PDFs vão como download.

### Banco
- Migrações versionadas em `apps/api/src/db/migrations/` (tabela `schema_migrations`). Primeira migração: `001_auth.sql`.
- Tabelas novas:
  - `sessions`
  - `auth_codes`
  - `auth_events` (limites)
  - `audit_log`
  - `users.email_verified_at`
- Backup: `npm run db:backup --prefix apps/api` gera uma cópia consistente em `data/backups/` (guarda as 14 últimas). Para restaurar: pare a API e copie o backup por cima de `data/stayon.db`.

## Endpoints novos

Sem sessão:
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/password/forgot`
- `POST /api/v1/auth/password/reset`

Com sessão (`Authorization: Bearer sa_…`):
- `POST /auth/logout`
- `GET /auth/sessions`
- `DELETE /auth/sessions/:id`
- `POST /auth/sessions/revoke-others`
- `POST /auth/email/send-code`
- `POST /auth/email/verify`

## Variáveis de ambiente (`apps/api/.env.example`)

`PORT`, `NODE_ENV`, `FILES_SECRET`, `AUTH_PEPPER`, `CORS_ORIGINS`, `MAIL_PROVIDER`, `MAIL_FROM`, `RESEND_API_KEY`, `AI_PROVIDER`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`.

`FILES_SECRET` e `AUTH_PEPPER` são obrigatórias em produção.

## Testes (`npm test`): 19 passando

São os 12 testes anteriores, agora todos com login real, mais 7 novos:
- nada abre sem sessão, e `x-user-id` não funciona mais;
- cadastro, regras de senha, confirmação de e-mail, e o banco guardando só o hash;
- a mesma resposta para e-mail inexistente e senha errada, e o bloqueio após 5 erros;
- renovação com rotação: reusar um token antigo derruba a sessão; lista de aparelhos; sair dos outros; sair;
- recuperação de senha: uso único, 5 tentativas, sessões encerradas, senha antiga recusada;
- upload: HTML e SVG disfarçados são recusados, e o GPS é removido do JPEG;
- isolamento: um cliente não abre o painel pro, um nutricionista não vê quem não é cliente dele, e ninguém apaga o post de outra pessoa.

No navegador (Expo web), verifiquei: senha fraca recusada no cadastro, conta criada, login errado, login certo, aparelhos conectados, link sem sessão voltando para o início, e recuperação de senha até a nova senha funcionar.

## Limitações conhecidas
- **Na versão web** a sessão fica só na memória: recarregar a página pede login de novo. Isso é de propósito, para não guardar token no navegador. No celular, a sessão fica no Keychain/Keystore.
- Os limites por IP ficam na memória de um único servidor. Com vários servidores, passam para um armazenamento compartilhado.
- Fotos HEIC enviadas por versões antigas do app não têm os metadados removidos no servidor. O app atual já converte para JPEG.
- Vídeos guardam os metadados originais.
- Excluir a conta (LGPD) fica para a Fase 4.

## Como rodar
Depois de `git pull`, `npm run setup` instala os pacotes novos do app (expo-secure-store e expo-image-manipulator). Depois:
- `npm run db:reset --prefix apps/api` (recomendado: as contas de teste ficam com e-mail confirmado e cadastro concluído);
- `npm run api`;
- `cd apps/mobile && npx expo start -c`.

Contas de teste, que só aparecem na tela Entrar em modo desenvolvimento: bia@email.com e ana@email.com, senha `stayon123`.
