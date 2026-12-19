import { LegalDoc, PRELIMINARY } from '@/components/Legal';

export default function Termos() {
  return (
    <LegalDoc
      title="TERMOS DE USO"
      footer={PRELIMINARY}
      sections={[
        { h: '1. Sobre o StayOn', body: [
          'O StayOn é uma plataforma digital voltada à organização, acompanhamento e incentivo de hábitos saudáveis, atividades físicas, alimentação e evolução pessoal.',
          'O aplicativo oferece recursos para que os usuários registrem suas atividades, acompanhem metas, visualizem seu progresso, interajam com outros usuários e utilizem ferramentas de inteligência artificial para obter informações e orientações relacionadas aos seus registros.',
          'Ao criar uma conta ou utilizar o StayOn, o usuário declara que leu e concorda com estes Termos de Uso e com a Política de Privacidade.',
        ] },
        { h: '2. Requisitos para utilização', body: [
          'O StayOn é destinado exclusivamente a pessoas com idade igual ou superior a 18 anos.',
          'Ao utilizar o aplicativo, o usuário declara que:',
          { ul: [
            'Possui pelo menos 18 anos;',
            'Fornece informações verdadeiras e atualizadas;',
            'É responsável pela utilização de sua conta;',
            'Não utilizará a plataforma para atividades ilegais ou que violem os direitos de terceiros.',
          ] },
        ] },
        { h: '3. Cadastro e responsabilidade pela conta', body: [
          'Para utilizar as funcionalidades do StayOn, poderá ser necessário realizar um cadastro.',
          'O usuário é responsável por:',
          { ul: [
            'Manter a confidencialidade de suas credenciais de acesso;',
            'Não compartilhar sua senha com terceiros;',
            'Manter seus dados cadastrais atualizados;',
            'Comunicar qualquer suspeita de acesso não autorizado à sua conta.',
          ] },
          'O StayOn poderá adotar medidas de segurança e solicitar verificações adicionais para proteger as contas dos usuários.',
        ] },
        { h: '4. Funcionalidades do aplicativo', body: [
          'O StayOn disponibiliza funcionalidades que podem incluir:',
          { ul: [
            'Registro e acompanhamento de treinos;',
            'Organização de metas e objetivos;',
            'Acompanhamento de evolução e desempenho;',
            'Registro de alimentação;',
            'Acompanhamento de atividades físicas e indicadores;',
            'Histórico de atividades;',
            'Conquistas e desafios;',
            'Perfil pessoal;',
            'Publicações e interações sociais;',
            'Assistente de inteligência artificial;',
            'Integração com dispositivos e aplicativos compatíveis, quando disponibilizada.',
          ] },
          'As funcionalidades podem ser atualizadas, aprimoradas ou modificadas ao longo do tempo.',
        ] },
        { h: '5. Inteligência artificial', body: [
          'O StayOn poderá disponibilizar recursos de inteligência artificial para auxiliar o usuário na interpretação de informações, acompanhamento de metas e compreensão de seu progresso.',
          'O assistente poderá utilizar informações disponibilizadas pelo próprio usuário no aplicativo, conforme as permissões e funcionalidades habilitadas.',
          'O usuário compreende que:',
          { ul: [
            'As respostas são geradas automaticamente e podem apresentar imprecisões;',
            'As informações fornecidas pela inteligência artificial possuem caráter informativo;',
            'O assistente não substitui médicos, nutricionistas, psicólogos, educadores físicos ou outros profissionais habilitados;',
            'Recomendações relacionadas à saúde devem ser avaliadas por profissionais qualificados.',
          ] },
          'A inteligência artificial não deve ser utilizada como ferramenta de diagnóstico, prescrição médica ou tratamento de doenças.',
        ] },
        { h: '6. Saúde e atividades físicas', body: [
          'O StayOn é uma ferramenta de apoio à organização de hábitos e acompanhamento de atividades físicas.',
          'O aplicativo não substitui acompanhamento médico, nutricional ou profissional de educação física.',
          'O usuário é responsável por avaliar suas condições antes de iniciar atividades físicas e procurar orientação profissional quando necessário.',
          'O StayOn não garante resultados específicos de desempenho, emagrecimento, ganho de massa muscular ou qualquer outro objetivo físico.',
        ] },
        { h: '7. Publicações e interações sociais', body: [
          'O usuário poderá utilizar funcionalidades sociais disponíveis na plataforma para compartilhar conteúdos, imagens, atividades e interagir com outros usuários.',
          'Ao publicar conteúdo, o usuário declara possuir os direitos ou autorizações necessários para compartilhá-lo.',
          'É proibido publicar:',
          { ul: [
            'Conteúdos ofensivos ou discriminatórios;',
            'Conteúdos ilegais;',
            'Imagens de terceiros sem autorização adequada;',
            'Conteúdos que violem direitos de propriedade intelectual;',
            'Informações pessoais de terceiros sem autorização.',
          ] },
          'O StayOn poderá remover conteúdos que violem estes Termos ou a legislação aplicável.',
        ] },
        { h: '8. Condutas proibidas', body: [
          'É proibido:',
          { ul: [
            'Utilizar o aplicativo para atividades ilegais;',
            'Tentar acessar contas ou informações de outros usuários sem autorização;',
            'Realizar engenharia reversa ou explorar vulnerabilidades da plataforma;',
            'Distribuir códigos maliciosos;',
            'Utilizar mecanismos automatizados para prejudicar o funcionamento do aplicativo;',
            'Fornecer informações falsas com intenção de fraude;',
            'Praticar assédio ou violar os direitos de outros usuários.',
          ] },
        ] },
        { h: '9. Disponibilidade do serviço', body: [
          'O StayOn buscará manter seus serviços disponíveis e funcionando adequadamente.',
          'Entretanto, poderão ocorrer interrupções decorrentes de manutenção, atualizações, falhas técnicas, indisponibilidade de fornecedores externos ou situações fora do controle do responsável pela plataforma.',
        ] },
        { h: '10. Propriedade intelectual', body: [
          'A marca StayOn, sua identidade visual, interface, elementos gráficos, funcionalidades, conteúdos e demais componentes da plataforma são protegidos pela legislação aplicável.',
          'É proibida a reprodução ou exploração comercial desses elementos sem autorização do titular dos direitos.',
          'Os conteúdos publicados pelos usuários permanecem de sua titularidade, observadas as autorizações necessárias para sua disponibilização dentro das funcionalidades da plataforma.',
        ] },
        { h: '11. Exclusão da conta', body: [
          'O usuário poderá solicitar a exclusão de sua conta por meio das funcionalidades disponibilizadas no aplicativo ou pelos canais oficiais de atendimento.',
          'Após a solicitação, os dados serão eliminados ou anonimizados, observadas as hipóteses legais de conservação e as obrigações aplicáveis.',
        ] },
        { h: '12. Alterações dos Termos', body: [
          'Estes Termos poderão ser atualizados para refletir mudanças nas funcionalidades, na legislação ou nas práticas do StayOn.',
          'Quando houver alterações relevantes, os usuários poderão ser comunicados pelos canais disponíveis na plataforma.',
        ] },
        { h: '13. Legislação aplicável', body: [
          'Estes Termos são regidos pelas leis da República Federativa do Brasil, especialmente pelo Código de Defesa do Consumidor e pela Lei Geral de Proteção de Dados Pessoais (LGPD), quando aplicáveis.',
        ] },
        { h: '14. Contato', body: [
          'Responsável: [NOME OU RAZÃO SOCIAL]',
          'CNPJ: [NÃO DEFINIDO]',
          'E-mail: [E-MAIL DE CONTATO]',
        ] },
      ]}
    />
  );
}
