import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useApplyWorkoutTemplate, useProClients, useWorkoutTemplates } from '@/api/hooks';
import type { WorkoutTemplate } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { Loading, Sheet, SheetOption, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Row } from '@/components/Layout';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** "A · B · C" of a template's workouts. */
export const lettersOf = (tpl: WorkoutTemplate) => tpl.workouts.map((w, i) => w.letter || String.fromCharCode(65 + i)).join(' · ');
export const summaryOf = (tpl: WorkoutTemplate) =>
  [`${tpl.workouts.length} ${tpl.workouts.length === 1 ? 'treino' : 'treinos'}`, `${tpl.workouts.reduce((n, w) => n + w.exerciseCount, 0)} exercícios`, tpl.level || null].filter(Boolean).join(' · ');

/** Last step of using a template: add to the client's plan or replace what you prescribed before. */
function ApplyStep({ tpl, clientId, clientName, onDone }: { tpl: WorkoutTemplate; clientId: number; clientName: string; onDone: () => void }) {
  const toast = useToast();
  const apply = useApplyWorkoutTemplate();
  const run = (replace: boolean) => apply.mutate({ clientId, templateId: tpl.id ?? undefined, key: tpl.key ?? undefined, replace }, {
    onSuccess: (r) => { onDone(); toast(`${r.created} ${r.created === 1 ? 'treino foi' : 'treinos foram'} para o plano de ${clientName.split(' ')[0]}.`); },
    onError: (e) => toast(e.message, 'error'),
  });
  if (apply.isPending) return <Loading />;
  return (
    <>
      <T v="bodyS" tone="text2" style={{ marginBottom: 6 }}>“{tpl.name}” · {summaryOf(tpl)}. Depois você ajusta cargas e séries só para {clientName.split(' ')[0]}; o modelo continua igual.</T>
      <SheetOption icon="plus" title="Somar ao plano atual" sub="Os treinos de agora continuam" onPress={() => run(false)} />
      <SheetOption icon="refresh" title="Trocar os treinos que você passou" sub="Os que você receitou antes saem do plano. O histórico continua." onPress={() => run(true)} />
    </>
  );
}

/** From a client: choose one of your templates or a StayOn program, then apply it. */
export function UseTemplateSheet({ clientId, clientName, onClose }: { clientId: number; clientName: string; onClose: () => void }) {
  const q = useWorkoutTemplates();
  const t = useTheme();
  const [pick, setPick] = useState<WorkoutTemplate | null>(null);
  const list = [...(q.data?.mine ?? []), ...(q.data?.starters ?? [])];
  return (
    <Sheet visible onClose={onClose} title={pick ? 'Como usar o modelo?' : 'Usar um modelo de treino'}>
      {pick ? <ApplyStep tpl={pick} clientId={clientId} clientName={clientName} onDone={onClose} /> : q.isLoading ? <Loading /> : (
        <>
          {list.map((tpl) => (
            <SheetOption key={tpl.id ?? tpl.key} icon={tpl.starter ? 'spark' : 'dumbbell'} title={tpl.name} sub={`${lettersOf(tpl)} · ${summaryOf(tpl)}${tpl.starter ? ' · StayOn' : ''}`} onPress={() => setPick(tpl)} />
          ))}
          <Pressable accessibilityRole="link" onPress={() => { onClose(); router.push('/pro/modelos-treino'); }} style={{ paddingVertical: 12 }}>
            <Row gap={8}><Icon name="edit" size={18} color={t.text2} /><T v="bodyS" tone="text2" style={{ fontFamily: fonts.semibold }}>Ver e editar meus modelos</T></Row>
          </Pressable>
        </>
      )}
    </Sheet>
  );
}

/** From a template: choose a client you train, then apply it. */
export function PickClientSheet({ tpl, onClose }: { tpl: WorkoutTemplate; onClose: () => void }) {
  const q = useProClients();
  const t = useTheme();
  const [client, setClient] = useState<{ id: number; name: string } | null>(null);
  const clients = (q.data ?? []).filter((c) => c.kinds.includes('training'));
  return (
    <Sheet visible onClose={onClose} title={client ? 'Como usar o modelo?' : 'Para qual aluno?'}>
      {client ? <ApplyStep tpl={tpl} clientId={client.id} clientName={client.name} onDone={onClose} /> : q.isLoading ? <Loading /> : clients.length ? clients.map((c) => (
        <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={c.name} onPress={() => setClient({ id: c.id, name: c.name })}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: t.divider }}>
          <Avatar initials={c.initials} url={c.avatarUrl} tone={c.avatarTone} size={40} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={{ fontSize: 15, fontFamily: fonts.semibold }} numberOfLines={1}>{c.name}</T>
            <T v="caption" tone="muted">{c.workouts} {c.workouts === 1 ? 'treino no plano' : 'treinos no plano'}</T>
          </View>
          <Icon name="chev-r" size={18} color={t.muted} />
        </Pressable>
      )) : <T v="bodyS" tone="muted" style={{ paddingVertical: 8 }}>Você ainda não acompanha o treino de ninguém. Abra um cliente e comece o acompanhamento de treino.</T>}
    </Sheet>
  );
}
