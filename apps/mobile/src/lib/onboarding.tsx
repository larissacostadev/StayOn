import { createContext, useContext, useState, type ReactNode } from 'react';
import type { IconName } from '@/components/Icon';

/** Answers collected during the client onboarding; sent once to POST /me/onboarding on the last step. */
export type Draft = {
  displayName: string; email: string; modalities: string[]; focusModality: string | null; levelAnswers: Record<string, number>;
  goals: string[]; trainingDays: number[]; reminderSlot: string; inviteCode: string; coachName: string | null; coachMode: 'code' | 'find' | 'self';
  heightCm: string; weightKg: string; birthDate: string; sex: 'Feminino' | 'Masculino' | 'Não dizer';
};

const initial: Draft = {
  displayName: '', email: '', modalities: [], focusModality: null, levelAnswers: {}, goals: [], trainingDays: [0, 1, 3, 4, 5], reminderSlot: 'Fim do dia',
  inviteCode: '', coachName: null, coachMode: 'code', heightCm: '', weightKg: '', birthDate: '', sex: 'Não dizer',
};

const Ctx = createContext<{ d: Draft; set: (p: Partial<Draft>) => void }>({ d: initial, set: () => {} });

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [d, setD] = useState<Draft>(initial);
  return <Ctx.Provider value={{ d, set: (p) => setD((o) => ({ ...o, ...p })) }}>{children}</Ctx.Provider>;
}
export const useDraft = () => useContext(Ctx);

export const LEVEL_NAMES = ['Iniciante', 'Intermediário', 'Avançado', 'Performance'] as const;
/** Overall starting level: rounded average of the per-modality answers (0–3). */
export function levelFrom(answers: Record<string, number>) {
  const v = Object.values(answers);
  if (!v.length) return LEVEL_NAMES[0];
  return LEVEL_NAMES[Math.min(3, Math.round(v.reduce((a, b) => a + b, 0) / v.length))];
}

export const MODALITIES: [string, IconName, string, string][] = [
  ['run', 'run', 'Corrida', 'Rua, pista ou esteira'], ['gym', 'dumbbell', 'Musculação', 'Academia, força, hipertrofia'], ['hyrox', 'zap', 'Hyrox', 'Corrida + estações funcionais'],
  ['bike', 'bike', 'Ciclismo', 'Estrada, MTB ou indoor'], ['swim', 'swim', 'Natação', 'Piscina ou águas abertas'], ['functional', 'kettle', 'Funcional', 'Circuitos, cross, HIIT'],
  ['walk', 'walk', 'Caminhada', 'Para começar ou manter'], ['yoga', 'yoga', 'Yoga e mobilidade', 'Flexibilidade e recuperação'],
];
