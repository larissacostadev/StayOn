/**
 * StayOn starting training programs for personal trainers. Exercises are from the StayOn library
 * (db/exercise-library.ts), looked up by name. A trainer duplicates one and adapts it; it is never sent as is.
 */
export type StarterItem = [name: string, sets: number, reps: string, restSeconds: number];
export type StarterWorkout = { letter: string; name: string; modality: string; notes?: string; items: StarterItem[] };
export type StarterProgram = { key: string; name: string; level: string; description: string; workouts: StarterWorkout[] };

export const STARTER_PROGRAMS: StarterProgram[] = [
  {
    key: 'stayon-fullbody', name: 'Iniciante corpo inteiro', level: 'Iniciante',
    description: '2 treinos (A e B) para alternar 3 vezes na semana. Movimentos básicos, cargas leves para aprender a técnica.',
    workouts: [
      { letter: 'A', name: 'Corpo inteiro A', modality: 'Musculação', items: [['Agachamento goblet', 3, '12', 60], ['Supino reto com halteres', 3, '12', 60], ['Puxada frontal', 3, '12', 60], ['Elevação pélvica', 3, '12', 60], ['Desenvolvimento com halteres', 3, '12', 60], ['Prancha', 3, '30s', 45]] },
      { letter: 'B', name: 'Corpo inteiro B', modality: 'Musculação', items: [['Leg press 45', 3, '12', 60], ['Remada unilateral', 3, '12', 60], ['Flexão inclinada', 3, '10', 60], ['Mesa flexora', 3, '12', 60], ['Elevação lateral', 3, '12', 45], ['Dead bug', 3, '10', 45]] },
    ],
  },
  {
    key: 'stayon-abc', name: 'ABC intermediário', level: 'Intermediário',
    description: 'Divisão em 3 dias: empurrar, puxar e pernas. Para quem já treina há alguns meses.',
    workouts: [
      { letter: 'A', name: 'Peito, ombros e tríceps', modality: 'Musculação', items: [['Supino reto', 4, '10', 90], ['Supino inclinado com halteres', 3, '10', 75], ['Crucifixo', 3, '12', 60], ['Desenvolvimento com halteres', 3, '10', 75], ['Elevação lateral', 3, '12', 45], ['Tríceps corda', 3, '12', 60]] },
      { letter: 'B', name: 'Costas e bíceps', modality: 'Musculação', items: [['Puxada frontal', 4, '10', 90], ['Remada curvada', 3, '10', 75], ['Remada sentada na polia', 3, '12', 60], ['Face pull', 3, '15', 45], ['Rosca direta', 3, '10', 60], ['Rosca martelo', 3, '12', 45]] },
      { letter: 'C', name: 'Pernas e glúteos', modality: 'Musculação', items: [['Agachamento livre', 4, '8', 120], ['Leg press 45', 3, '12', 90], ['Levantamento terra romeno', 3, '10', 90], ['Cadeira extensora', 3, '12', 60], ['Mesa flexora', 3, '12', 60], ['Panturrilha em pé', 4, '15', 45]] },
    ],
  },
  {
    key: 'stayon-casa', name: 'Em casa, sem equipamento', level: 'Iniciante',
    description: '2 treinos com o peso do corpo para fazer em casa ou viajando. 30 a 40 minutos.',
    workouts: [
      { letter: 'A', name: 'Pernas e core em casa', modality: 'Funcional', items: [['Agachamento livre com peso do corpo', 3, '15', 45], ['Afundo para trás', 3, '10', 45], ['Ponte de glúteo', 3, '15', 45], ['Agachamento na parede (isometria)', 3, '30s', 45], ['Prancha', 3, '30s', 30], ['Abdominal bicicleta', 3, '20', 30]] },
      { letter: 'B', name: 'Superiores e cardio em casa', modality: 'HIIT', items: [['Flexão de braço', 3, '10', 45], ['Mergulho no banco', 3, '12', 45], ['Flexão pike', 3, '8', 45], ['Polichinelo', 3, '40s', 30], ['Escalador (mountain climber)', 3, '30s', 30], ['Burpee', 3, '10', 45]] },
    ],
  },
];
