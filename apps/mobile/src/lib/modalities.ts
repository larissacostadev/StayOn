import type { IconName } from '@/components/Icon';

/** Kinds of workout a person or a personal trainer can build, and the activity type saved when it's done. */
export const MODALITIES: { label: string; icon: IconName; type: string }[] = [
  { label: 'Musculação', icon: 'dumbbell', type: 'gym' },
  { label: 'Funcional', icon: 'kettle', type: 'functional' },
  { label: 'HIIT', icon: 'zap', type: 'functional' },
  { label: 'Crossfit', icon: 'zap', type: 'functional' },
  { label: 'Hyrox', icon: 'zap', type: 'hyrox' },
  { label: 'Cardio', icon: 'heart', type: 'other' },
  { label: 'Corrida', icon: 'run', type: 'run' },
  { label: 'Caminhada', icon: 'walk', type: 'walk' },
  { label: 'Bike', icon: 'bike', type: 'bike' },
  { label: 'Natação', icon: 'swim', type: 'swim' },
  { label: 'Pilates', icon: 'yoga', type: 'yoga' },
  { label: 'Yoga', icon: 'yoga', type: 'yoga' },
  { label: 'Mobilidade e alongamento', icon: 'yoga', type: 'yoga' },
];
export const modalityOf = (label: string | null | undefined) => MODALITIES.find((m) => m.label === label) ?? MODALITIES[0];
