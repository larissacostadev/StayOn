/** Achievements everyone can earn (code, title, icon, kind). Synced into the database at start-up. */
export const ACHIEVEMENTS: [string, string, string, 'medal' | 'badge'][] = [
  ['streak7', '7 dias on', 'flame', 'medal'], ['streak30', '30 dias on', 'flame', 'medal'], ['first5k', 'Primeiros 5 km', 'run', 'medal'], ['firstpr', 'Primeiro PR', 'trophy', 'medal'],
  ['k10', '10 km', 'run', 'medal'], ['early', 'Madrugador', 'clock', 'medal'], ['k21', '21 km', 'run', 'medal'], ['w100', '100 treinos', 'dumbbell', 'medal'], ['hyrox', 'Hyrox', 'zap', 'medal'],
  ['group', 'Treina em grupo', 'users', 'badge'], ['scale', 'Pesagem em dia', 'scale', 'badge'], ['diet4', 'Dieta 4 semanas', 'food', 'badge'], ['explorer', 'Explorador', 'globe', 'badge'],
];
