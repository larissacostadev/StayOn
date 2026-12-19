# Fase 4 — LGPD

Tudo grátis e sem serviço externo. O que foi feito, como funciona e o que ainda depende de você.

## O que a pessoa consegue fazer no app

| Direito (LGPD art. 18) | Onde |
|---|---|
| Ver e corrigir os dados | Minha conta → Editar perfil / Dados pessoais |
| Baixar uma cópia (portabilidade) | Minha conta → Baixar meus dados, ou Privacidade e dados |
| Retirar consentimento | Privacidade e dados → interruptores |
| Apagar só os dados de saúde | Privacidade e dados → Apagar dados de saúde |
| Excluir a conta | Configurações / Minha conta / Privacidade e dados → Excluir minha conta |
| Ler termos e política | Cadastro (links) e Privacidade e dados → Documentos |

## Consentimentos

- Tabela `consents` (migração `002_lgpd.sql`), **só cresce**: cada mudança é uma linha nova com finalidade, versão do texto, sim/não e data. O estado atual é a última linha de cada finalidade.
- Finalidades:
  - `terms`: termos de uso + política. Obrigatório para ter conta; não dá para "desligar" (a saída é excluir a conta).
  - `health`: dados de saúde (dado sensível, art. 11). Pedido **separado** no cadastro, com caixa própria.
  - `ai`: deixar o assistente ler os dados. **Começa desligado**; será usado na Fase 7.
- Contas que já existiam recebem `terms` e `health` com versão `pre-2026-12`, para nada parar de funcionar.
- Sem consentimento de saúde a API recusa (403, com mensagem clara): registrar medida (pela pessoa ou pelo profissional), concluir refeição, foto do prato, água e anexo do profissional para essa pessoa. O que já está salvo continua até a pessoa apagar.
- Ligar e desligar fica no `audit_log` (`consent_granted` / `consent_revoked`).

## Endpoints

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/v1/me/consents` | estado atual + histórico (50 últimos) |
| PUT | `/api/v1/me/consents/:purpose` | `{ granted }` para `health` ou `ai` |
| DELETE | `/api/v1/me/health-data` | apaga medidas, refeições concluídas e fotos, água, arquivos de profissionais sobre a pessoa e notas da IA sobre ela |
| DELETE | `/api/v1/me` | `{ password }`: exclui a conta |
| GET | `/api/v1/me/export` | JSON com tudo da conta (ampliado) |
| POST | `/api/v1/auth/register` | agora exige `acceptHealth: true` além de `acceptTerms: true` |

## Exclusão da conta

1. Pede a senha de novo (e o app pede confirmação).
2. Junta os arquivos ligados à conta: foto de perfil, fotos e vídeos dos posts, fotos de pratos, arquivos de clientes (como cliente ou como profissional) e mídias de exercícios próprios.
3. Numa transação: apaga as conversas 1:1 da pessoa (ficariam sem o outro lado) e o usuário. O resto sai por `ON DELETE CASCADE` (perfil, treinos, medidas, refeições, posts, comentários, curtidas, seguidores, vínculos, consultas, sessões, códigos, consentimentos, IA). Em grupos, saem só as mensagens da pessoa.
4. Apaga os arquivos do disco.
5. Registra `account_deleted` no `audit_log` **sem dado pessoal** (`user_id` nulo, só o tipo de conta).

Registros que um profissional criou para outras pessoas (por exemplo, o plano alimentar de um cliente) continuam com o cliente, com o autor vazio.

## Exportação

Inclui conta, perfil, consentimentos, atividades, séries, treinos, exercícios próprios, medidas, metas, refeições, refeições concluídas, água, posts e mídias, comentários, quem segue e seguidores, vínculos, consultas, arquivos sobre a pessoa (só metadados e resumo), mensagens enviadas, conversas com a IA, conquistas, aparelhos e registro de segurança. **Nunca** inclui hash de senha ou de token.

## Retenção

- Conta e dados: enquanto a conta existir. Exclusão é imediata.
- Cópias de segurança (`npm run db:backup`): ficam as 14 mais recentes, então em até 14 dias o dado some também delas.
- `audit_log`: 1 ano (limpeza automática de hora em hora, junto com sessões vencidas).
- Conversas com a IA: até a pessoa excluir a conta (a Fase 7 vai permitir apagar o histórico).

## Termos e política

Telas `app/legal/termos.tsx` e `app/legal/privacidade.tsx`, abertas mesmo sem login, com o texto escrito pela responsável pelo produto (versão de 18/12/2026), mostrado como foi escrito (o componente `T` tem a opção `raw`, que não converte maiúsculas). No fim das duas aparece o aviso de documento preliminar.

Antes de ir para as lojas:

- Revisão jurídica.
- Preencher responsável, razão social, CNPJ e e-mail de privacidade (hoje `[A DEFINIR]`) nos dois arquivos.
- Listar os fornecedores (hospedagem, e-mail, IA) quando a Fase 10 os escolher.
- Se o texto mudar de forma relevante, trocar `LEGAL_VERSION` (mobile) e `PRIVACY_VERSION` (API) para pedir o aceite de novo.

## Testes

`cd apps/api && npm test` — 23 passando, 4 novos:

- cadastro exige o consentimento de saúde e registra histórico; IA começa desligada; termos não podem ser "desligados";
- sem consentimento de saúde nada de saúde é gravado (inclusive pelo profissional); apagar dados de saúde; religar volta a funcionar;
- exportação traz as seções novas e nenhum hash;
- exclusão: senha errada recusa; senha certa apaga usuário, perfil, sessões, consentimentos, medidas **e o arquivo da foto no disco**; o log não guarda o e-mail; login depois falha.

## Limitações

- O pedido de "informação sobre compartilhamento" e reclamações ainda não têm canal no app (precisa do e-mail do encarregado).
- Não há aviso por e-mail de exclusão concluída (dá para ligar depois com o mesmo `sendMail`).
