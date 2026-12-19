# Voz no assistente (On)

Grátis e funciona no Expo Go.

## O que tem
- **Ditar**: botão de microfone ao lado do campo. Toque, fale, toque em parar. O texto aparece no campo para você revisar e enviar. Até 60 s por vez.
- **Conversar por voz**: botão de fone no topo do assistente. Abre uma tela de ligação:
  - **Ouvindo**: fale normalmente. Quando você para de falar (cerca de 1,3 s de silêncio), o On responde. Também dá para tocar na esfera.
  - **Pensando**: o On consulta os seus dados (as mesmas ferramentas do chat).
  - **Falando**: a resposta é lida em voz alta. Toque na esfera para interromper e falar de novo.
  - **Encerrar**: o botão vermelho. Cada pergunta e resposta também fica no histórico do chat.

## Como funciona
- **Ouvir**: o celular grava o áudio (`expo-audio`) e manda para `POST /ai/transcribe`. O servidor transcreve com o Whisper do Groq (`whisper-large-v3-turbo`, plano grátis) e devolve só o texto.
  - O áudio fica só na memória do servidor e é descartado: não vai para o disco nem para o banco.
  - Formato conferido pelo conteúdo (m4a, webm, wav, ogg, mp3), até 5 MB.
  - Limite: 20 por minuto por pessoa.
  - Frases que o Whisper "inventa" no silêncio (créditos de legenda) são descartadas.
- **Falar**: a voz é a do próprio iPhone (`expo-speech`). Nada é enviado para fora.
  - O app escolhe uma voz feminina em português (Luciana ou Fernanda), na versão Premium ou Aprimorada se estiver instalada, e pula as vozes robóticas.
  - O tom fica um pouco mais agudo e a fala um pouco mais rápida, para soar mais animada.
  - Na ligação, a IA recebe a instrução de falar como numa conversa: frases curtas e animadas, sem listas nem símbolos.
  - Para a voz mais natural, baixe uma voz grátis no iPhone em Ajustes > Acessibilidade > Conteúdo Falado > Vozes > Português (Brasil) > Luciana ou Fernanda, versão Premium ou Aprimorada. Depois, feche e abra o app.
  - Siri não está disponível para outros apps. Uma voz neural de verdade, como a do ChatGPT, só com serviço pago.
- **Permissões**: precisa da IA ligada no servidor (`AI_PROVIDER=groq`) e do consentimento "IA" da pessoa, o mesmo do chat, porque o áudio vai para o Groq. No modo demonstração, os botões explicam que a voz precisa da IA e sugerem o ditado do teclado do iPhone.
- **Cota**: cada pergunta por voz conta como uma pergunta no limite diário. A transcrição não conta, mas é bloqueada quando o limite acaba.

## Limitações
- No Expo Go, o pedido de microfone aparece com o nome do Expo Go.
- A conversa não é em tempo real como uma ligação de verdade: a vez de cada um é por turnos. Leva de 1 a 3 s entre você parar de falar e o On começar.
- Em lugar barulhento, a detecção de silêncio pode demorar. Nesse caso, toque na esfera.
