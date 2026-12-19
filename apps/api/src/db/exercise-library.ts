/**
 * Initial StayOn exercise library (demo). Texts are general execution cues written for the MVP,
 * not official material.
 *
 * Photos: two frames per exercise (start and end position) from Free Exercise DB
 * (github.com/yuhonas/free-exercise-db, released as public domain under the Unlicense).
 * Files live in apps/api/static/exercises. Exercises without a match stay without media.
 */
export type LibraryExercise = {
  name: string;
  muscle_group: string;
  category: string;
  equipment: string;
  difficulty: 'Iniciante' | 'Intermediário' | 'Avançado';
  description: string;
  instructions: string;
};

const E = (name: string, muscle_group: string, category: string, equipment: string, difficulty: LibraryExercise['difficulty'], description: string, instructions: string): LibraryExercise =>
  ({ name, muscle_group, category, equipment, difficulty, description, instructions });

import { MORE_EXERCISES } from './exercise-more.js';

const BASE: LibraryExercise[] = [
  // Costas
  E('Puxada frontal', 'Costas', 'Musculação', 'Polia alta', 'Iniciante', 'Puxada vertical para largura das costas.', 'Sente com as coxas presas. Pegada um pouco mais aberta que os ombros. Puxe a barra até a parte de cima do peito levando os cotovelos para baixo. Suba controlando.'),
  E('Remada curvada', 'Costas', 'Musculação', 'Barra', 'Intermediário', 'Remada com tronco inclinado para espessura das costas.', 'Joelhos levemente flexionados, tronco inclinado e coluna neutra. Puxe a barra em direção ao umbigo levando os cotovelos para trás. Segure 1 segundo e desça controlando.'),
  E('Remada unilateral', 'Costas', 'Musculação', 'Halter', 'Iniciante', 'Remada com um braço apoiado no banco.', 'Apoie joelho e mão do mesmo lado no banco. Puxe o halter até a lateral do quadril, sem girar o tronco. Desça até esticar o braço.'),
  E('Pulldown na polia', 'Costas', 'Musculação', 'Polia alta', 'Iniciante', 'Extensão de ombro com braços quase estendidos.', 'Em pé, braços quase retos, puxe a barra da altura dos olhos até as coxas usando as costas. Volte devagar.'),
  E('Barra fixa', 'Costas', 'Peso corporal', 'Barra fixa', 'Avançado', 'Puxada com o peso do corpo.', 'Pendure com pegada pronada. Puxe o corpo até o queixo passar a barra, sem balanço. Desça até esticar os braços.'),
  // Peito
  E('Supino reto', 'Peito', 'Musculação', 'Barra', 'Intermediário', 'Empurrada horizontal principal para o peito.', 'Deite com os pés firmes no chão e escápulas encaixadas. Desça a barra até a linha do peito e empurre de volta, sem tirar o quadril do banco.'),
  E('Supino inclinado com halteres', 'Peito', 'Musculação', 'Halteres e banco', 'Intermediário', 'Ênfase na parte superior do peito.', 'Banco a 30 graus. Desça os halteres ao lado do peito com cotovelos a 45 graus e empurre para cima aproximando as mãos.'),
  E('Crucifixo', 'Peito', 'Musculação', 'Halteres e banco', 'Iniciante', 'Abertura para alongar e contrair o peito.', 'Braços levemente flexionados. Abra até sentir o peito alongar e feche como se abraçasse uma árvore.'),
  E('Flexão de braço', 'Peito', 'Peso corporal', 'Nenhum', 'Iniciante', 'Empurrada com o peso do corpo.', 'Mãos na largura dos ombros, corpo em linha reta. Desça até o peito quase tocar o chão e empurre. Pode apoiar os joelhos para facilitar.'),
  // Ombros
  E('Desenvolvimento com halteres', 'Ombros', 'Musculação', 'Halteres', 'Iniciante', 'Empurrada vertical para ombros.', 'Sentado, halteres na altura das orelhas. Empurre para cima sem arquear a lombar e desça controlando.'),
  E('Elevação lateral', 'Ombros', 'Musculação', 'Halteres', 'Iniciante', 'Isolamento da parte lateral do ombro.', 'Cotovelos levemente flexionados. Eleve os braços pela lateral até a altura dos ombros e desça devagar.'),
  E('Face pull', 'Ombros', 'Musculação', 'Polia com corda', 'Intermediário', 'Fortalece a parte de trás do ombro e a postura.', 'Polia na altura do rosto. Puxe a corda em direção ao rosto abrindo as mãos e levando os cotovelos para trás e para cima.'),
  // Braços
  E('Rosca direta', 'Bíceps', 'Musculação', 'Barra', 'Iniciante', 'Flexão de cotovelo com barra.', 'Cotovelos colados ao corpo. Suba a barra sem balançar o tronco e desça até quase esticar.'),
  E('Rosca martelo', 'Bíceps', 'Musculação', 'Halteres', 'Iniciante', 'Rosca com pegada neutra.', 'Palmas viradas para o corpo. Suba alternando ou juntos, sem mexer os cotovelos.'),
  E('Tríceps na polia', 'Tríceps', 'Musculação', 'Polia alta', 'Iniciante', 'Extensão de cotovelo na polia.', 'Cotovelos fixos ao lado do corpo. Estenda os braços até o fim e volte até 90 graus.'),
  E('Tríceps francês', 'Tríceps', 'Musculação', 'Halter', 'Intermediário', 'Extensão acima da cabeça.', 'Segure um halter com as duas mãos atrás da cabeça. Estenda os braços para cima sem abrir os cotovelos.'),
  // Pernas
  E('Agachamento livre', 'Quadríceps', 'Musculação', 'Barra', 'Intermediário', 'Exercício base para coxas e glúteos.', 'Barra apoiada no trapézio, pés na largura dos ombros. Desça como se fosse sentar, joelhos na direção dos pés, até onde mantiver a coluna neutra. Suba empurrando o chão.'),
  E('Agachamento goblet', 'Quadríceps', 'Musculação', 'Kettlebell ou halter', 'Iniciante', 'Agachamento com peso à frente do peito.', 'Segure o peso junto ao peito. Desça mantendo o tronco alto e os cotovelos entre os joelhos. Suba firme.'),
  E('Leg press 45', 'Quadríceps', 'Musculação', 'Máquina', 'Iniciante', 'Empurrada de pernas guiada.', 'Pés na largura do quadril no meio da plataforma. Desça até 90 graus nos joelhos sem tirar a lombar do encosto.'),
  E('Afundo alternado', 'Quadríceps', 'Musculação', 'Halteres', 'Iniciante', 'Passada para pernas e equilíbrio.', 'Dê um passo à frente e desça até os dois joelhos ficarem perto de 90 graus. Volte e troque de perna.'),
  E('Levantamento terra romeno', 'Posterior de coxa', 'Musculação', 'Barra', 'Intermediário', 'Ênfase em posterior de coxa e glúteos.', 'Joelhos levemente flexionados. Leve o quadril para trás descendo a barra rente às pernas até sentir o posterior alongar. Volte estendendo o quadril.'),
  E('Mesa flexora', 'Posterior de coxa', 'Musculação', 'Máquina', 'Iniciante', 'Flexão de joelho deitado.', 'Deite com o rolo acima dos calcanhares. Flexione os joelhos sem tirar o quadril do banco e volte devagar.'),
  E('Cadeira extensora', 'Quadríceps', 'Musculação', 'Máquina', 'Iniciante', 'Extensão de joelho sentado.', 'Ajuste o encosto para o joelho alinhar com o eixo. Estenda as pernas, segure 1 segundo e desça controlando.'),
  E('Elevação pélvica', 'Glúteos', 'Musculação', 'Barra e banco', 'Intermediário', 'Força de glúteo com quadril.', 'Costas apoiadas no banco, barra sobre o quadril. Suba o quadril até alinhar com o tronco, contraindo o glúteo, e desça.'),
  E('Panturrilha em pé', 'Panturrilha', 'Musculação', 'Máquina ou degrau', 'Iniciante', 'Força de panturrilha, ótima para corredores.', 'Ponta dos pés no degrau. Suba o máximo possível e desça até alongar o calcanhar abaixo do degrau.'),
  // Core
  E('Prancha', 'Abdômen e core', 'Peso corporal', 'Nenhum', 'Iniciante', 'Estabilidade do tronco.', 'Antebraços no chão e corpo em linha reta. Contraia abdômen e glúteos. Não deixe o quadril cair.'),
  E('Prancha lateral', 'Abdômen e core', 'Peso corporal', 'Nenhum', 'Intermediário', 'Estabilidade lateral do tronco.', 'Apoie um antebraço e a lateral dos pés. Eleve o quadril até o corpo ficar reto e mantenha.'),
  E('Dead bug', 'Abdômen e core', 'Peso corporal', 'Nenhum', 'Iniciante', 'Controle do abdômen com movimento de braços e pernas.', 'Deitado, braços para cima e joelhos a 90 graus. Estenda braço e perna opostos sem tirar a lombar do chão. Alterne.'),
  E('Abdominal na polia', 'Abdômen e core', 'Musculação', 'Polia alta com corda', 'Intermediário', 'Flexão de tronco com carga.', 'Ajoelhado, corda junto à cabeça. Enrole o tronco levando os cotovelos em direção às coxas.'),
  // Funcional / Hyrox
  E('Kettlebell swing', 'Corpo inteiro', 'Funcional', 'Kettlebell', 'Intermediário', 'Movimento explosivo de quadril.', 'Pés um pouco mais abertos que o quadril. Leve o kettlebell entre as pernas e projete o quadril para frente, deixando o peso subir até a altura do peito.'),
  E('Burpee', 'Corpo inteiro', 'Funcional', 'Nenhum', 'Intermediário', 'Condicionamento com o peso do corpo.', 'Agache, apoie as mãos, jogue os pés para trás, faça a flexão, volte os pés e salte batendo palmas acima da cabeça.'),
  E('Burpee broad jump', 'Corpo inteiro', 'Hyrox', 'Nenhum', 'Avançado', 'Estação de Hyrox: burpee seguido de salto à frente.', 'Faça o burpee e, em vez de saltar para cima, salte o mais longe possível para frente com os dois pés.'),
  E('Wall ball', 'Corpo inteiro', 'Hyrox', 'Medicine ball', 'Intermediário', 'Agachamento com arremesso na parede.', 'Segure a bola no peito, agache e, na subida, arremesse a bola até o alvo. Receba a bola já descendo para o próximo agachamento.'),
  E('Sled push', 'Quadríceps', 'Hyrox', 'Trenó', 'Avançado', 'Empurrar trenó com carga.', 'Braços estendidos nas hastes, tronco inclinado. Empurre com passos curtos e rápidos, mantendo a coluna neutra.'),
  E('Farmer carry', 'Corpo inteiro', 'Hyrox', 'Kettlebells', 'Intermediário', 'Caminhada carregando peso.', 'Um peso em cada mão, ombros para trás e tronco firme. Caminhe com passos curtos sem deixar o peso balançar.'),
  E('Remo ergométrico', 'Corpo inteiro', 'Hyrox', 'Remo', 'Iniciante', 'Cardio de corpo inteiro.', 'Empurre com as pernas, depois incline o tronco e puxe com os braços. Volte na ordem inversa: braços, tronco, pernas.'),
  E('Ski erg', 'Corpo inteiro', 'Hyrox', 'Ski erg', 'Intermediário', 'Puxada vertical de cardio.', 'Puxe as alças de cima para baixo dobrando o quadril, como se fosse esquiar. Volte esticando o corpo.'),
  // Mobilidade
  E('Mobilidade de quadril 90/90', 'Quadril', 'Mobilidade', 'Nenhum', 'Iniciante', 'Rotação interna e externa do quadril.', 'Sentado com as duas pernas dobradas a 90 graus para o mesmo lado. Gire os joelhos para o outro lado sem usar as mãos, se conseguir.'),
  E('Alongamento de panturrilha na parede', 'Panturrilha', 'Mobilidade', 'Parede', 'Iniciante', 'Alongamento para depois da corrida.', 'Mãos na parede, uma perna atrás com o calcanhar no chão. Incline o corpo à frente até sentir alongar. Segure 30 segundos.'),
];

export const EXERCISE_LIBRARY: LibraryExercise[] = [...BASE, ...MORE_EXERCISES.map(({ photo: _p, ...e }) => e)];


/** Library name -> Free Exercise DB id. Only exercises with a faithful match are listed. */
export const EXERCISE_PHOTOS: Record<string, string> = {
  'Puxada frontal': 'Wide-Grip_Lat_Pulldown', 'Remada curvada': 'Bent_Over_Barbell_Row', 'Remada unilateral': 'One-Arm_Dumbbell_Row',
  'Pulldown na polia': 'Straight-Arm_Pulldown', 'Barra fixa': 'Pullups', 'Supino reto': 'Barbell_Bench_Press_-_Medium_Grip',
  'Supino inclinado com halteres': 'Incline_Dumbbell_Press', 'Crucifixo': 'Dumbbell_Flyes', 'Flexão de braço': 'Pushups',
  'Desenvolvimento com halteres': 'Dumbbell_Shoulder_Press', 'Elevação lateral': 'Side_Lateral_Raise', 'Face pull': 'Face_Pull',
  'Rosca direta': 'Barbell_Curl', 'Rosca martelo': 'Hammer_Curls', 'Tríceps na polia': 'Triceps_Pushdown',
  'Tríceps francês': 'Standing_Dumbbell_Triceps_Extension', 'Agachamento livre': 'Barbell_Squat', 'Agachamento goblet': 'Goblet_Squat',
  'Leg press 45': 'Leg_Press', 'Afundo alternado': 'Dumbbell_Lunges', 'Levantamento terra romeno': 'Romanian_Deadlift',
  'Mesa flexora': 'Lying_Leg_Curls', 'Cadeira extensora': 'Leg_Extensions', 'Elevação pélvica': 'Barbell_Hip_Thrust',
  'Panturrilha em pé': 'Standing_Calf_Raises', 'Prancha': 'Plank', 'Prancha lateral': 'Side_Bridge', 'Dead bug': 'Dead_Bug',
  'Abdominal na polia': 'Cable_Crunch', 'Kettlebell swing': 'One-Arm_Kettlebell_Swings', 'Sled push': 'Sled_Push',
  'Farmer carry': 'Farmers_Walk', 'Remo ergométrico': 'Rowing_Stationary',
};

for (const e of MORE_EXERCISES) if (e.photo) EXERCISE_PHOTOS[e.name] = e.photo;

export function photosFor(name: string): [string, string] | null {
  const id = EXERCISE_PHOTOS[name];
  return id ? [`/static/exercises/${id}-0.jpg`, `/static/exercises/${id}-1.jpg`] : null;
}
