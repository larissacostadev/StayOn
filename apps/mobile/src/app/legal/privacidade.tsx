import { LegalDoc, PRELIMINARY } from '@/components/Legal';

export default function Privacidade() {
  return (
    <LegalDoc
      title="PRIVACIDADE"
      footer={PRELIMINARY}
      sections={[
        { h: '1. Introdução', body: [
          'A sua privacidade é importante para o StayOn.',
          'Esta Política de Privacidade explica como as informações pessoais são coletadas, utilizadas, armazenadas e eventualmente compartilhadas durante a utilização do aplicativo.',
          'O tratamento de dados pessoais deverá observar a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018 — LGPD).',
          'Ao utilizar o StayOn, o usuário declara estar ciente das práticas descritas nesta Política.',
        ] },
        { h: '2. Quem é responsável pelos dados?', body: [
          'O responsável pelo tratamento dos dados pessoais é:',
          { ul: [
            'Responsável legal: [A DEFINIR]',
            'Razão social: [A DEFINIR]',
            'CNPJ: [NÃO DEFINIDO]',
            'E-mail para assuntos de privacidade: [A DEFINIR]',
          ] },
          'O responsável atuará como controlador dos dados pessoais tratados no âmbito do StayOn, conforme as atividades efetivamente realizadas.',
        ] },
        { h: '3. Quais dados podemos coletar?', body: [
          'A coleta poderá variar conforme as funcionalidades utilizadas pelo usuário.',
          { h3: '3.1. Dados cadastrais' },
          { ul: [
            'Nome;',
            'Endereço de e-mail;',
            'Senha, armazenada conforme mecanismos seguros de autenticação;',
            'Data de nascimento, quando solicitada;',
            'Foto de perfil;',
            'Outras informações fornecidas voluntariamente.',
          ] },
          { h3: '3.2. Dados de atividades físicas e progresso' },
          { ul: [
            'Registros de treinos;',
            'Frequência de atividades;',
            'Metas e objetivos;',
            'Histórico de exercícios;',
            'Distância percorrida;',
            'Quantidade de passos;',
            'Calorias registradas;',
            'Indicadores de evolução;',
            'Conquistas e desempenho.',
          ] },
          { h3: '3.3. Dados relacionados à alimentação' },
          { ul: [
            'Registros alimentares;',
            'Refeições cadastradas;',
            'Informações nutricionais;',
            'Fotografias de alimentos;',
            'Objetivos relacionados à alimentação.',
          ] },
          { h3: '3.4. Imagens e conteúdos' },
          { ul: [
            'Fotografias enviadas pelo usuário;',
            'Imagens utilizadas em publicações;',
            'Conteúdos compartilhados no perfil;',
            'Comentários e interações sociais.',
          ] },
          { h3: '3.5. Dados técnicos' },
          'Poderão ser coletadas informações técnicas necessárias ao funcionamento e à segurança da plataforma, como:',
          { ul: [
            'Tipo de dispositivo;',
            'Sistema operacional;',
            'Identificadores técnicos;',
            'Registros de acesso;',
            'Informações de utilização;',
            'Dados de diagnóstico e erros.',
          ] },
        ] },
        { h: '4. Como utilizamos seus dados?', body: [
          'Os dados coletados poderão ser utilizados para:',
          { ul: [
            'Criar e administrar contas;',
            'Permitir autenticação e acesso seguro;',
            'Registrar atividades e acompanhar evolução;',
            'Apresentar indicadores de progresso;',
            'Personalizar a experiência do usuário;',
            'Permitir o funcionamento do assistente de inteligência artificial;',
            'Disponibilizar funcionalidades sociais;',
            'Realizar sincronizações com serviços e dispositivos autorizados;',
            'Melhorar o desempenho e a segurança do aplicativo;',
            'Identificar erros e prevenir atividades fraudulentas;',
            'Atender solicitações dos usuários;',
            'Cumprir obrigações legais e regulatórias.',
          ] },
          'Os dados não deverão ser utilizados para finalidades incompatíveis com aquelas informadas ao usuário.',
        ] },
        { h: '5. Inteligência artificial e utilização de dados', body: [
          'O StayOn poderá utilizar serviços de inteligência artificial de terceiros para disponibilizar seu assistente virtual.',
          'Quando o usuário interagir com o assistente, informações relacionadas à solicitação poderão ser processadas para gerar respostas contextualizadas.',
          'O assistente poderá consultar informações autorizadas do próprio aplicativo, incluindo:',
          { ul: [
            'Histórico de treinos;',
            'Metas e objetivos;',
            'Frequência de atividades;',
            'Evolução e progresso;',
            'Registros de alimentação;',
            'Indicadores de atividade;',
            'Conquistas e resultados.',
          ] },
          'Essas informações poderão ser processadas por fornecedores externos de inteligência artificial, conforme a infraestrutura utilizada pelo StayOn.',
          'O compartilhamento deverá se limitar aos dados necessários para a funcionalidade solicitada.',
          'Os fornecedores envolvidos poderão possuir políticas próprias de privacidade e tratamento de dados, que deverão ser avaliadas antes da integração.',
          'O StayOn deverá informar os fornecedores utilizados e as condições aplicáveis ao processamento dos dados.',
        ] },
        { h: '6. Integrações com dispositivos e aplicativos externos', body: [
          'O StayOn poderá disponibilizar integrações com dispositivos e plataformas compatíveis, incluindo Apple Watch, Redmi Band, Garmin e aplicativos de saúde.',
          'Quando habilitadas e autorizadas pelo usuário, essas integrações poderão permitir o recebimento de informações relacionadas às atividades físicas e ao progresso.',
          'O usuário poderá gerenciar as permissões concedidas conforme as configurações disponíveis em cada serviço integrado.',
          'As informações recebidas serão utilizadas para as finalidades descritas nesta Política.',
        ] },
        { h: '7. Compartilhamento de informações', body: [
          'O StayOn não deverá comercializar dados pessoais dos usuários.',
          'As informações poderão ser compartilhadas com terceiros estritamente quando necessário para:',
          { ul: [
            'Hospedagem e armazenamento de informações;',
            'Autenticação e segurança;',
            'Processamento de inteligência artificial;',
            'Integrações com dispositivos e plataformas externas;',
            'Funcionamento de serviços contratados;',
            'Cumprimento de obrigações legais ou ordens de autoridades competentes.',
          ] },
          'Os fornecedores deverão ser avaliados quanto às suas práticas de segurança e privacidade, respeitando as responsabilidades aplicáveis a cada operação.',
        ] },
        { h: '8. Publicações e informações sociais', body: [
          'O aplicativo poderá permitir que usuários compartilhem publicações, fotografias, atividades e outras informações com a comunidade.',
          'A visibilidade dessas informações dependerá das funcionalidades e configurações de privacidade disponibilizadas no aplicativo.',
          'O usuário deve considerar que conteúdos compartilhados publicamente poderão ser visualizados por outros usuários.',
        ] },
        { h: '9. Armazenamento e segurança', body: [
          'O StayOn deverá adotar medidas técnicas e administrativas adequadas para proteger os dados pessoais contra acessos não autorizados, perda, alteração, destruição ou divulgação indevida.',
          'Entre as medidas de segurança poderão estar:',
          { ul: [
            'Autenticação de usuários;',
            'Controle de permissões;',
            'Proteção de credenciais;',
            'Restrição de acesso a informações;',
            'Monitoramento de atividades;',
            'Procedimentos de segurança no armazenamento e transmissão de dados.',
          ] },
          'Nenhum sistema digital é completamente livre de riscos. Caso ocorra um incidente de segurança que possa gerar risco ou dano relevante aos titulares, serão adotadas as providências previstas na legislação aplicável.',
        ] },
        { h: '10. Cookies e tecnologias semelhantes', body: [
          'O StayOn poderá utilizar cookies, identificadores e tecnologias semelhantes em suas interfaces e serviços para:',
          { ul: [
            'Garantir o funcionamento de funcionalidades;',
            'Manter sessões de acesso;',
            'Melhorar a experiência do usuário;',
            'Identificar erros;',
            'Obter informações estatísticas de utilização, quando aplicável.',
          ] },
          'Quando necessário, o usuário poderá gerenciar suas preferências por meio das configurações disponibilizadas.',
        ] },
        { h: '11. Direitos dos titulares', body: [
          'Nos termos da LGPD, o usuário poderá solicitar:',
          { ul: [
            'Confirmação da existência de tratamento de seus dados;',
            'Acesso aos dados pessoais;',
            'Correção de informações incompletas, incorretas ou desatualizadas;',
            'Anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade com a legislação;',
            'Portabilidade dos dados, observadas as condições legais;',
            'Eliminação de dados tratados com base no consentimento, ressalvadas as hipóteses legais de conservação;',
            'Informações sobre compartilhamento de dados;',
            'Revogação do consentimento, quando essa for a base legal utilizada;',
            'Informações sobre as consequências de não fornecer determinado consentimento.',
          ] },
          'As solicitações poderão ser realizadas pelo canal de privacidade informado nesta Política.',
        ] },
        { h: '12. Retenção e exclusão dos dados', body: [
          'Os dados pessoais serão mantidos pelo período necessário para cumprir as finalidades descritas nesta Política.',
          'Quando o usuário solicitar a exclusão de sua conta, os dados pessoais serão eliminados ou anonimizados, sempre que possível, ressalvadas as hipóteses em que a legislação permitir ou exigir sua conservação.',
          'Poderão ser mantidos registros necessários ao cumprimento de obrigações legais, exercício regular de direitos e prevenção de fraudes, respeitando os prazos aplicáveis.',
        ] },
        { h: '13. Transferência internacional de dados', body: [
          'Alguns fornecedores de tecnologia, hospedagem e inteligência artificial poderão processar informações em servidores localizados fora do Brasil.',
          'Quando houver transferência internacional de dados pessoais, o StayOn deverá observar os requisitos previstos na LGPD e na regulamentação aplicável da ANPD, incluindo as garantias necessárias para proteger as informações.',
        ] },
        { h: '14. Privacidade de menores de idade', body: [
          'O StayOn é destinado exclusivamente a maiores de 18 anos.',
          'O aplicativo não tem como público-alvo crianças ou adolescentes.',
          'Caso seja identificado o cadastro de uma pessoa menor de idade em desacordo com esta Política, poderão ser adotadas medidas para restringir ou encerrar a conta.',
        ] },
        { h: '15. Alterações nesta Política', body: [
          'Esta Política poderá ser atualizada para refletir mudanças nas funcionalidades do StayOn, nas práticas de tratamento de dados ou na legislação.',
          'Alterações relevantes poderão ser comunicadas aos usuários por meio do aplicativo ou dos canais de contato disponíveis.',
        ] },
        { h: '16. Contato e solicitações de privacidade', body: [
          'Para dúvidas, solicitações ou exercício dos direitos previstos na LGPD, o usuário poderá entrar em contato pelo canal abaixo:',
          { ul: [
            'Responsável pelo tratamento: [A DEFINIR]',
            'Razão social: [A DEFINIR]',
            'CNPJ: [NÃO DEFINIDO]',
            'E-mail de privacidade: [A DEFINIR]',
            'Aplicativo: StayOn',
          ] },
        ] },
      ]}
    />
  );
}
