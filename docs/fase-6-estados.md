# Fase 6 — Carregando, vazio, erro e sem internet

Tudo grátis, sem serviço externo. Uma dependência nova: `@react-native-community/netinfo` (já vem no Expo Go).

## O que mudou

**Carregando**
- `Loading` (em `components/Feedback.tsx`) agora mostra esqueletos no formato dos cartões do app (avatar, linhas, imagem), piscando juntos, no lugar da rodinha. Vale para todas as telas que já usavam `Loading`.
- `Skeleton` avulso para blocos pequenos (por exemplo, o cartão do plano em Iniciar treino).
- Convite do profissional: o código mostra carregando e os botões Copiar/Compartilhar ficam desativados até ele chegar (antes dava para compartilhar "—").
- Pronto (profissional): "Teste grátis" e "Clientes conectados" mostram "—" enquanto carregam (antes mostravam a data de hoje e 0).

**Sem internet**
- `lib/network.ts`: no celular, o NetInfo informa ao React Query se há conexão; na web, o próprio navegador informa.
- Faixa "Sem internet · mostrando o que já carregou" acima da barra de abas enquanto estiver sem conexão. Ela não bloqueia toques.
- Telas sem nada em cache mostram "Sem internet" em vez de carregar para sempre ou de dizer que está vazio.
- Quando a conexão volta, a tela de erro tenta de novo sozinha, e o React Query recarrega o que estava aberto.
- Ações (salvar, enviar, curtir) falham na hora com mensagem clara, em vez de ficar girando.

**Erros**
- Mensagens por tipo: sem internet; demorou demais; servidor instável (5xx); e, só em desenvolvimento, a dica de conferir se a API está rodando no Mac.
- Se uma atualização em segundo plano falha, a tela continua mostrando os dados que já tinha, em vez de trocar tudo por "não deu para carregar" (ajuste feito nas 44 checagens de erro das telas).
- Consultas tentam de novo até 2 vezes só para falha de rede ou de servidor, e só com internet.

**Botões e ações**
- Campos de senha com olho para mostrar e esconder.
- Foto do perfil do profissional mostra carregando durante o envio e não aceita outro toque.
- Privacidade e dados: o interruptor não aceita outro toque enquanto salva.
- Aparelhos conectados: "Saindo…" no aparelho que está sendo desconectado.

## Como foi testado

- Navegador com a API atrasada de propósito (esqueletos no feed).
- Modo sem internet do navegador: faixa aparece, Mensagens mostra "Sem internet" (antes mostrava "Sem conversas"), e ao voltar a conexão a lista carrega sozinha.
- `npm run check` sem erros, `npm test` com 23 testes passando, exportação para iOS ok.

## Limitações

- Não há fila de envio para quando ficar sem internet (o que foi feito sem conexão precisa ser repetido). Uma fila exigiria guardar dados de saúde no celular; ficou de fora por simplicidade e privacidade.
- O cache fica só na memória: fechar o app sem internet e abrir de novo mostra "Sem internet".
