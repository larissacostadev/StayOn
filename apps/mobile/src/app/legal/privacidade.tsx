import { LegalDoc } from '@/components/Legal';

export default function Privacidade() {
  return (
    <LegalDoc
      title="PRIVACIDADE"
      intro="Esta política explica quais dados o StayOn usa, para quê, com quem eles podem ser compartilhados e como você controla tudo isso, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018)."
      sections={[
        { h: 'Quais dados usamos', p: [
          'Conta: nome, e-mail, senha (guardada só como código irreversível, nunca o texto da senha), foto, cidade e bio.',
          'Treinos: atividades, séries, cargas, distância, tempo, ritmo e trajetos que você registra.',
          'Saúde: peso, medidas, composição corporal, refeições, fotos de pratos, água e arquivos (exames, bioimpedância) que você ou o seu profissional enviam. Esses são dados sensíveis.',
          'Uso e segurança: aparelhos conectados, endereço IP e registros de entrada e troca de senha.',
        ] },
        { h: 'Para que usamos', p: [
          'Para o app funcionar: mostrar seu plano, seu progresso e o feed (execução do contrato).',
          'Dados de saúde: só com o seu consentimento específico, para registrar e mostrar sua evolução e permitir que o seu personal ou nutricionista acompanhe você.',
          'Segurança: impedir acessos indevidos e investigar abusos (legítimo interesse e obrigação legal).',
          'Assistente de IA: só se você ligar essa opção. Ele usa os seus dados apenas para responder a você.',
        ] },
        { h: 'Com quem compartilhamos', p: [
          'Com os profissionais que você aceitou (pelo código de convite): eles veem treinos, medidas, refeições e arquivos ligados ao acompanhamento.',
          'Com quem segue você, conforme a sua escolha de privacidade (perfil público ou só seguidores). Dados de saúde nunca aparecem no feed.',
          'Com fornecedores que guardam ou processam dados para o StayOn (hospedagem, envio de e-mail e, se você ligar, o provedor de IA), sob contrato e só para isso.',
          'Não vendemos seus dados.',
        ] },
        { h: 'Por quanto tempo', p: [
          'Enquanto a conta existir. Ao excluir a conta, os dados e arquivos são apagados na hora; cópias de segurança são substituídas em até 14 dias.',
          'Registros de segurança ficam por até 1 ano.',
        ] },
        { h: 'Seus direitos', p: [
          'Você pode, pelo próprio app: ver e corrigir seus dados (Minha conta), baixar uma cópia (Baixar meus dados), retirar consentimentos e apagar os dados de saúde (Privacidade e dados) e excluir a conta.',
          'Também pode pedir informações sobre o compartilhamento e reclamar à Autoridade Nacional de Proteção de Dados (ANPD).',
        ] },
        { h: 'Segurança', p: [
          'Conexão criptografada, senhas protegidas com scrypt, sessões que expiram, arquivos acessíveis só por links temporários e remoção da localização das fotos.',
        ] },
        { h: 'Menores de idade', p: ['O StayOn é para maiores de 18 anos.'] },
        { h: 'Mudanças nesta política', p: ['Se algo importante mudar, avisamos no app e pedimos seu aceite de novo quando a lei exigir.'] },
      ]}
    />
  );
}
