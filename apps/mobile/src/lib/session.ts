/**
 * In-memory clock for the gym session in progress (one at a time).
 * It survives navigation between Treino → Exercício → Descanso; it resets if the app is closed,
 * and then the duration falls back to the time between the first and last logged set.
 */
let current: { workoutId: number; startedAt: number } | null = null;

export const gymSession = {
  start(workoutId: number) {
    if (!current || current.workoutId !== workoutId) current = { workoutId, startedAt: Date.now() };
  },
  elapsedS(workoutId: number) {
    return current?.workoutId === workoutId ? Math.round((Date.now() - current.startedAt) / 1000) : null;
  },
  clear() { current = null; },
};
