import { LegalDoc } from '@/components/Legal';

export default function Termos() {
  return (
    <LegalDoc
      title="TERMOS DE USO"
      intro="Ao criar uma conta no StayOn, você concorda com estes termos. Leia com calma: eles explicam o que o app faz e o que esperamos de quem usa."
      sections={[
        { h: 'O que é o StayOn', p: [
          'Um app para registrar treinos e alimentação, acompanhar sua evolução, conversar com o seu personal ou nutricionista e compartilhar conquistas.',
        ] },
        { h: 'Não substitui um profissional de saúde', p: [
          'As informações e sugestões do app, incluindo as do assistente de IA, são de apoio e não são diagnóstico, prescrição médica ou nutricional. Em caso de dor, lesão ou dúvida sobre sua saúde, procure um profissional.',
        ] },
        { h: 'Sua conta', p: [
          'Você precisa ter 18 anos ou mais. Mantenha sua senha em segredo e avise a gente se notar um acesso estranho. Você é responsável pelo que for feito com a sua conta.',
        ] },
        { h: 'Profissionais', p: [
          'Personais e nutricionistas que usam o StayOn são responsáveis pelas orientações que dão e devem ter registro ativo no seu conselho (CREF, CRN). Eles só veem dados de quem aceitou o acompanhamento.',
        ] },
        { h: 'O que você publica', p: [
          'O conteúdo continua sendo seu. Você nos permite exibi-lo no app para as pessoas que você escolheu. Não publique nada ilegal, ofensivo, de outras pessoas sem permissão ou que exponha dados de saúde de terceiros.',
          'Podemos remover conteúdo ou suspender contas que desrespeitem estes termos.',
        ] },
        { h: 'Disponibilidade', p: [
          'Trabalhamos para o app funcionar sempre, mas pode haver pausas para manutenção ou falhas. Recursos que dependem de outras empresas (como integrações com relógios e balanças) podem mudar.',
        ] },
        { h: 'Encerrar a conta', p: [
          'Você pode excluir a conta quando quiser, em Configurações. Os seus dados são apagados conforme a Política de privacidade.',
        ] },
        { h: 'Lei aplicável', p: ['Estes termos seguem as leis do Brasil, incluindo o Código de Defesa do Consumidor e a LGPD.'] },
      ]}
    />
  );
}
