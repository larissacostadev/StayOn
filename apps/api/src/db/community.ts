/**
 * More people for the demo community (seed and `npm run demo:add`): profiles and recent activities
 * with posts, so the feeds have life. Days are relative to today (0 = today, -1 = yesterday).
 */
type Act = { day: number; time: string; type: string; title: string; body: string; place: string; min: number; km?: number; kcal: number; sets?: number; volume?: number };
export type CommunityPerson = {
  key: string; name: string; username: string; tone: string; level: string; focus: string; modalities: string[]; city: string; bio: string;
  acts: Act[]; texts?: { day: number; time: string; title: string; body: string }[];
};

export const COMMUNITY: CommunityPerson[] = [
  { key: 'mariana', name: 'Mariana Alves', username: 'mari.corre', tone: 'brasa', level: 'Avançado', focus: 'run', modalities: ['run', 'gym'], city: 'São Paulo, SP', bio: 'Maratonista amadora. Ibirapuera é minha segunda casa.',
    acts: [
      { day: 0, time: '06:10', type: 'run', title: 'Treino de ritmo', body: '10 km com os 6 do meio em ritmo de prova. Perna respondeu bem.', place: 'Parque Ibirapuera', min: 52, km: 10, kcal: 690 },
      { day: -2, time: '06:20', type: 'run', title: 'Regenerativo', body: 'Só soltando as pernas depois do longão.', place: 'Parque Ibirapuera', min: 38, km: 6, kcal: 410 },
      { day: -4, time: '06:00', type: 'run', title: 'Longão de 21 km', body: 'Meia maratona de treino. Faltam 6 semanas para a prova!', place: 'USP', min: 118, km: 21.1, kcal: 1420 },
    ] },
  { key: 'pedro', name: 'Pedro Henrique', username: 'pedrohfit', tone: 'ouro', level: 'Intermediário', focus: 'gym', modalities: ['gym', 'functional'], city: 'Belo Horizonte, MG', bio: 'Musculação 5x por semana. Foco em hipertrofia.',
    acts: [
      { day: 0, time: '07:00', type: 'gym', title: 'Peito e tríceps', body: 'Supino bateu 80 kg pela primeira vez. Ano passado eu travava nos 60.', place: 'Smart Fit Savassi', min: 70, kcal: 420, sets: 20, volume: 7800 },
      { day: -1, time: '19:30', type: 'gym', title: 'Costas e bíceps', body: 'Remada pesada e barra fixa no final. Braço não sobe mais hoje.', place: 'Smart Fit Savassi', min: 65, kcal: 390, sets: 19, volume: 7100 },
      { day: -3, time: '19:00', type: 'gym', title: 'Pernas', body: 'Dia de perna é dia de sofrer. Agachamento 4x8 com 100 kg.', place: 'Smart Fit Savassi', min: 75, kcal: 480, sets: 22, volume: 9400 },
    ] },
  { key: 'larissa', name: 'Larissa Gomes', username: 'lari.yoga', tone: 'damasco', level: 'Intermediário', focus: 'yoga', modalities: ['yoga', 'walk'], city: 'Florianópolis, SC', bio: 'Yoga ao nascer do sol e caminhada na praia.',
    acts: [
      { day: 0, time: '06:30', type: 'yoga', title: 'Yoga na praia', body: 'Começar o dia assim muda tudo. 45 minutos de vinyasa com o som do mar.', place: 'Praia Mole', min: 45, kcal: 180 },
      { day: -2, time: '17:40', type: 'walk', title: 'Caminhada no fim de tarde', body: 'Pôr do sol na Lagoa. 6 km sem pressa.', place: 'Lagoa da Conceição', min: 70, km: 6.2, kcal: 300 },
    ],
    texts: [{ day: -1, time: '21:00', title: 'Dica de alongamento', body: 'Quem senta o dia todo: 5 minutos de alongamento de quadril antes de dormir já ajudam muito na lombar.' }] },
  { key: 'gabriel', name: 'Gabriel Nunes', username: 'gabipedal', tone: 'cacau', level: 'Avançado', focus: 'bike', modalities: ['bike', 'run'], city: 'Curitiba, PR', bio: 'Ciclismo de estrada nos fins de semana. Triatlo em construção.',
    acts: [
      { day: -1, time: '06:00', type: 'bike', title: 'Pedal de 80 km', body: 'Saída com o grupo pela Estrada da Graciosa. Subida pesada, descida linda.', place: 'Estrada da Graciosa', min: 185, km: 80.4, kcal: 1950 },
      { day: -3, time: '18:30', type: 'run', title: 'Transição bike + corrida', body: 'Treino de triatlo: 30 km de bike e 5 km de corrida logo em seguida.', place: 'Parque Barigui', min: 85, km: 5, kcal: 980 },
    ] },
  { key: 'beatriz', name: 'Beatriz Costa', username: 'bia.hyrox', tone: 'brasa', level: 'Avançado', focus: 'hyrox', modalities: ['hyrox', 'functional', 'run'], city: 'Rio de Janeiro, RJ', bio: 'Hyrox e funcional. Próxima prova em março.',
    acts: [
      { day: 0, time: '18:00', type: 'hyrox', title: 'Simulado Hyrox', body: '8 km de corrida + estações. Sled push ainda é meu ponto fraco, mas melhorou 40 s.', place: 'CrossFit Botafogo', min: 82, km: 8, kcal: 980 },
      { day: -2, time: '07:00', type: 'functional', title: 'Funcional de força', body: 'Wall ball, kettlebell e burpee. Clássico de terça.', place: 'CrossFit Botafogo', min: 50, kcal: 520 },
    ] },
  { key: 'rodrigo', name: 'Rodrigo Mendes', username: 'rodrigo.m', tone: 'ouro', level: 'Iniciante', focus: 'walk', modalities: ['walk', 'run'], city: 'Recife, PE', bio: 'Perdi 12 kg este ano caminhando. Agora começando a correr.',
    acts: [
      { day: 0, time: '05:50', type: 'run', title: 'Primeiros 3 km sem parar', body: 'Há 3 meses eu não corria nem 500 m. Hoje foram 3 km direto!', place: 'Parque da Jaqueira', min: 22, km: 3, kcal: 230 },
      { day: -2, time: '06:00', type: 'walk', title: 'Caminhada na orla', body: 'Boa Viagem cedinho, antes do sol ficar forte.', place: 'Praia de Boa Viagem', min: 60, km: 6.5, kcal: 330 },
    ] },
  { key: 'fernanda', name: 'Fernanda Ribeiro', username: 'fe.nada', tone: 'cacau', level: 'Intermediário', focus: 'swim', modalities: ['swim', 'gym'], city: 'Brasília, DF', bio: 'Natação desde criança. Voltei a treinar depois da maternidade.',
    acts: [
      { day: -1, time: '06:30', type: 'swim', title: 'Natação 2.000 m', body: 'Série de 10x200 m. Voltando ao ritmo de antes aos poucos.', place: 'Clube do Congresso', min: 50, km: 2, kcal: 520 },
      { day: -3, time: '06:30', type: 'swim', title: 'Técnica de crawl', body: 'Treino de educativos com a treinadora. Braçada bem mais longa.', place: 'Clube do Congresso', min: 40, km: 1.5, kcal: 380 },
    ] },
  { key: 'thiago', name: 'Thiago Barbosa', username: 'thiagob', tone: 'damasco', level: 'Intermediário', focus: 'run', modalities: ['run', 'bike'], city: 'Porto Alegre, RS', bio: 'Corrida de rua e trilha. Sempre procurando uma subida nova.',
    acts: [
      { day: 0, time: '07:30', type: 'run', title: 'Trilha no Morro', body: 'Trilha com 380 m de subida. Vista lá de cima compensa tudo.', place: 'Morro Santana', min: 75, km: 9.4, kcal: 760 },
      { day: -3, time: '06:40', type: 'run', title: 'Fartlek na Redenção', body: '1 min forte, 1 min leve, 12 vezes.', place: 'Parque da Redenção', min: 40, km: 7, kcal: 500 },
    ] },
  { key: 'carol', name: 'Carolina Dias', username: 'carol.dias', tone: 'brasa', level: 'Iniciante', focus: 'gym', modalities: ['gym', 'walk'], city: 'Salvador, BA', bio: 'Começando na musculação. Constância antes de carga.',
    acts: [
      { day: -1, time: '12:15', type: 'gym', title: 'Treino de inferiores', body: 'Primeira semana sem faltar nenhum treino. Pequenas vitórias!', place: 'Academia Bodytech', min: 50, kcal: 310, sets: 15, volume: 3200 },
      { day: -4, time: '12:10', type: 'gym', title: 'Treino de superiores', body: 'Aprendendo a fazer o supino certinho com o professor.', place: 'Academia Bodytech', min: 45, kcal: 260, sets: 14, volume: 2100 },
    ] },
  { key: 'joao', name: 'João Victor', username: 'jv.runner', tone: 'ouro', level: 'Avançado', focus: 'run', modalities: ['run'], city: 'Campinas, SP', bio: 'Sub-40 nos 10 km. Treino de pista às quintas.',
    acts: [
      { day: 0, time: '19:00', type: 'run', title: 'Pista: 5x1000 m', body: "5 tiros de 1 km a 3'45\". Último foi no limite.", place: 'Pista da Unicamp', min: 48, km: 9, kcal: 640 },
      { day: -2, time: '06:15', type: 'run', title: 'Rodagem 12 km', body: 'Rodagem leve com o pessoal da assessoria.', place: 'Lagoa do Taquaral', min: 58, km: 12, kcal: 820 },
    ] },
];

/** Comments the community leaves on each other's posts (picked in turn). */
export const CHEERS = ['Que treino! 🔥', 'Inspirador demais.', 'Bora junto na próxima?', 'Mandou muito bem!', 'Esse ritmo tá voando.', 'Constância é tudo. Parabéns!', 'Salvei para tentar essa semana.', 'Que vista!', 'Orgulho desse progresso.', 'Foco total 👏'];
