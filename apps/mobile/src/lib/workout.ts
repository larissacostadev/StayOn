import type { SetLog, WorkoutItem } from '@/api/types';

/** 90 → "1:30", 45 → "45 s" */
export const restLabel = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s} s`);
/** An exercise counts as done when every planned set was marked today. */
export const itemDone = (logs: SetLog[] | undefined, it: WorkoutItem) => (logs ?? []).filter((l) => l.workoutItemId === it.id && l.done).length >= it.sets;
