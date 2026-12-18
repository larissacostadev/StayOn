import { useMe, useSaveProProfile } from '@/api/hooks';
import type { ProProfile } from '@/api/types';
import { useToast } from '@/components/Feedback';

/** Saves a step of the professional onboarding, then runs `next`. */
export function useProStep() {
  const me = useMe();
  const save = useSaveProProfile();
  const toast = useToast();
  const pp: ProProfile = me.data?.profile.proProfile ?? {};
  const submit = (b: ProProfile, next: () => void) => save.mutate(b, { onSuccess: next, onError: (e) => toast(e.message, 'error') });
  return { me, pp, submit, saving: save.isPending };
}

export const brl = (cents: number) => `R$ ${Math.round(cents / 100).toLocaleString('pt-BR')}`;
