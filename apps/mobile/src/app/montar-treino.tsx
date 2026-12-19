import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { api } from '@/api/client';
import { qk, useDeleteWorkout, useSaveWorkout, useWorkout } from '@/api/hooks';
import type { Exercise, Workout } from '@/api/types';
import { useQueryClient } from '@tanstack/react-query';
import { Button, IconButton } from '@/components/Button';
import { Chip, Field, Stepper } from '@/components/Controls';
import { ErrorState, Loading, Sheet, SheetOption, useToast } from '@/components/Feedback';
import { ExerciseLibrary } from '@/components/ExerciseLibrary';
import { ExerciseThumb } from '@/components/ExerciseThumb';
import { Icon } from '@/components/Icon';
import { Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { num } from '@/lib/format';
import { restLabel } from '@/lib/workout';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type Draft = { key: string; itemId?: number; exerciseId: number; name: string; mediaUrl: string | null; mediaFrames?: string[]; sets: number; reps: string; restSeconds: number; targetLoadKg: number | null };
const MODALITIES = [{ label: 'Musculação', icon: 'dumbbell' }, { label: 'Funcional', icon: 'kettle' }, { label: 'Corrida', icon: 'run' }] as const;
let seq = 0;
const fromWorkout = (w: Workout): Draft[] => (w.items ?? []).map((i) => ({ key: `i${i.id}`, itemId: i.id, exerciseId: i.exerciseId, name: i.name, mediaUrl: i.mediaUrl, mediaFrames: i.mediaFrames, sets: i.sets, reps: i.reps, restSeconds: i.restSeconds, targetLoadKg: i.targetLoadKg }));

export default function MontarTreino() {
  const p = useLocalSearchParams<{ id?: string; clientId?: string }>();
  const id = Number(p.id ?? 0);
  const clientId = Number(p.clientId ?? 0);
  const w = useWorkout(id);
  if (id && w.isLoading) return <Screen><TopBar title="EDITAR TREINO" /><Loading /></Screen>;
  if (id && (w.isError && !w.data)) return <Screen><TopBar title="EDITAR TREINO" /><ErrorState error={w.error} onRetry={() => w.refetch()} /></Screen>;
  return <Editor workout={id ? w.data! : null} clientId={clientId} />;
}

/** Builds a workout for yourself, or, with clientId, a professional prescribes it for a client. */
function Editor({ workout, clientId }: { workout: Workout | null; clientId: number }) {
  const t = useTheme();
  const toast = useToast();
  const qc = useQueryClient();
  const saveW = useSaveWorkout();
  const delW = useDeleteWorkout();
  const [name, setName] = useState(workout?.name ?? '');
  const [modality, setModality] = useState(workout?.modality ?? 'Musculação');
  const [letter, setLetter] = useState(workout?.letter ?? '');
  const [weekday, setWeekday] = useState<number | null>(workout?.weekday ?? null);
  const [items, setItems] = useState<Draft[]>(workout ? fromWorkout(workout) : []);
  const [open, setOpen] = useState<string | null>(null);
  const [lib, setLib] = useState(false);
  const [menu, setMenu] = useState<Draft | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (items.length && !open) setOpen(items[0].key); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = (key: string, p: Partial<Draft>) => setItems((l) => l.map((d) => (d.key === key ? { ...d, ...p } : d)));
  const draftOf = (e: Exercise): Draft => ({ key: `n${++seq}`, exerciseId: e.id, name: e.name, mediaUrl: e.mediaUrl, mediaFrames: e.mediaFrames, sets: 3, reps: '10', restSeconds: 60, targetLoadKg: null });
  /** Adds the exercises ticked in the library, in the order they were ticked. */
  const addMany = (list: Exercise[]) => {
    if (!list.length) return;
    const drafts = list.map(draftOf);
    setItems((l) => [...l, ...drafts]);
    setOpen(drafts[0].key); setLib(false); setErr(null);
    toast(list.length === 1 ? `${list[0].name} adicionado.` : `${list.length} exercícios adicionados.`);
  };
  const add = (e: Exercise) => addMany([e]);
  const move = (key: string, dir: -1 | 1) => setItems((l) => {
    const i = l.findIndex((d) => d.key === key); const j = i + dir;
    if (j < 0 || j >= l.length) return l;
    const c = [...l]; [c[i], c[j]] = [c[j], c[i]]; return c;
  });

  const save = async () => {
    // The message also goes in a toast: the field below the list can be out of sight.
    const fail = (m: string) => { setErr(m); toast(m, 'error'); };
    if (name.trim().length < 2) return fail('Dê um nome ao treino.');
    if (!items.length) return fail('Adicione pelo menos um exercício.');
    setErr(null); setSaving(true);
    try {
      const body = (d: Draft) => ({ sets: d.sets, reps: d.reps, restSeconds: d.restSeconds, targetLoadKg: d.targetLoadKg });
      if (!workout) {
        const created = await saveW.mutateAsync({ name: name.trim(), modality, clientId: clientId || undefined, letter: letter || null, weekday, items: items.map((d) => ({ exerciseId: d.exerciseId, ...body(d) })) });
        if (clientId) {
          await Promise.all([qc.invalidateQueries({ queryKey: ['proClient', clientId] }), qc.invalidateQueries({ queryKey: ['proClients'] })]);
          toast('Treino receitado. Já aparece no plano do cliente.');
          router.back();
          return;
        }
        toast('Treino salvo.');
        router.replace(`/treino/${created.id}`);
        return;
      }
      await saveW.mutateAsync({ id: workout.id, name: name.trim(), modality, letter: letter || null, weekday });
      const before = fromWorkout(workout);
      for (const b of before) if (!items.some((d) => d.itemId === b.itemId)) await api(`/workout-items/${b.itemId}`, { method: 'DELETE' });
      const ids: number[] = [];
      for (const d of items) {
        if (d.itemId) {
          const b = before.find((x) => x.itemId === d.itemId)!;
          if (b.sets !== d.sets || b.reps !== d.reps || b.restSeconds !== d.restSeconds || b.targetLoadKg !== d.targetLoadKg) await api(`/workout-items/${d.itemId}`, { method: 'PATCH', json: body(d) });
          ids.push(d.itemId);
        } else {
          const w2 = await api<Workout>(`/workouts/${workout.id}/items`, { method: 'POST', json: { exerciseId: d.exerciseId, ...body(d) } });
          ids.push(w2.items![w2.items!.length - 1].id);
        }
      }
      await api(`/workouts/${workout.id}/reorder`, { method: 'POST', json: { itemIds: ids } });
      await Promise.all([qc.invalidateQueries({ queryKey: qk.workout(workout.id) }), qc.invalidateQueries({ queryKey: qk.plan }), qc.invalidateQueries({ queryKey: ['proClient'] })]);
      toast('Treino atualizado.');
      router.back();
    } catch (e) {
      fail((e as Error).message);
    } finally { setSaving(false); }
  };
  const remove = () => Alert.alert('Excluir treino?', clientId ? 'O treino sai do plano do cliente. Os treinos já feitos continuam no histórico.' : 'O treino sai do seu plano. O histórico de treinos feitos continua salvo.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Excluir', style: 'destructive', onPress: () => delW.mutate(workout!.id, { onSuccess: () => { toast('Treino excluído.'); if (clientId) { qc.invalidateQueries({ queryKey: ['proClient', clientId] }); router.back(); } else router.replace('/plano'); }, onError: (e) => toast(e.message, 'error') }) },
  ]);

  return (
    <Screen bottom={<Button title="Salvar treino" icon="check" full loading={saving} onPress={save} />}>
      <TopBar title={clientId ? (workout ? 'Editar treino' : 'Receitar treino') : workout ? 'EDITAR TREINO' : 'NOVO TREINO'} right={workout ? <IconButton name="trash" label="Excluir treino" color={t.brasaText} onPress={remove} /> : undefined} />
      <Field label="Nome do treino" value={name} onChangeText={setName} placeholder="Treino E · Pernas em casa" />
      <View style={{ gap: 8 }}>
        <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Modalidade</T>
        <Row gap={8} wrap>
          {MODALITIES.map((m) => <Chip key={m.label} label={m.label} icon={m.icon} on={modality === m.label} onPress={() => setModality(m.label)} />)}
        </Row>
      </View>
      {clientId ? (
        <>
          <View style={{ gap: 8 }}>
            <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Letra do treino</T>
            <Row gap={8} wrap>{['A', 'B', 'C', 'D', 'E', 'F'].map((l) => <Chip key={l} label={l} on={letter === l} onPress={() => setLetter(letter === l ? '' : l)} />)}</Row>
          </View>
          <View style={{ gap: 8 }}>
            <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Dia da semana</T>
            <Row gap={8} wrap>{['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((l, i) => <Chip key={l} label={l} on={weekday === i} onPress={() => setWeekday(weekday === i ? null : i)} />)}</Row>
          </View>
        </>
      ) : null}
      {items.map((d, i) => {
        const isOpen = open === d.key;
        return (
          <View key={d.key} style={{ gap: 14, padding: isOpen ? 14 : 12, borderRadius: 20, backgroundColor: t.surface, borderWidth: isOpen ? 2 : 1, borderColor: isOpen ? brand.ouroDeep : t.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpen(isOpen ? null : d.key)} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <ExerciseThumb url={d.mediaUrl} frames={d.mediaFrames} size={52} name={d.name} />
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <T style={{ fontFamily: fonts.bold, fontSize: 15 }}>{i + 1}. {d.name}</T>
                  <T v="caption" tone="muted">{d.sets} séries · {d.reps} reps · descanso {restLabel(d.restSeconds)}</T>
                </View>
              </Pressable>
              <IconButton name="more" label={`Opções de ${d.name}`} bordered={false} bg="transparent" color={t.muted} onPress={() => setMenu(d)} />
            </View>
            {isOpen ? (
              <>
                <Row gap={10}>
                  <Stepper label="SÉRIES" value={String(d.sets)} onMinus={() => patch(d.key, { sets: Math.max(1, d.sets - 1) })} onPlus={() => patch(d.key, { sets: Math.min(12, d.sets + 1) })} />
                  <Stepper label="REPS" value={d.reps} onMinus={() => { const n = parseInt(d.reps, 10); if (n > 1) patch(d.key, { reps: String(n - 1) }); }} onPlus={() => { const n = parseInt(d.reps, 10) || 0; patch(d.key, { reps: String(Math.min(100, n + 1)) }); }} />
                </Row>
                <Row gap={10}>
                  <Stepper label="DESCANSO" value={restLabel(d.restSeconds)} onMinus={() => patch(d.key, { restSeconds: Math.max(15, d.restSeconds - 15) })} onPlus={() => patch(d.key, { restSeconds: Math.min(300, d.restSeconds + 15) })} />
                  <Stepper label="CARGA" value={d.targetLoadKg ? `${num(d.targetLoadKg, d.targetLoadKg % 1 ? 1 : 0)} kg` : '—'} onMinus={() => patch(d.key, { targetLoadKg: d.targetLoadKg && d.targetLoadKg > 2.5 ? d.targetLoadKg - 2.5 : null })} onPlus={() => patch(d.key, { targetLoadKg: Math.min(500, (d.targetLoadKg ?? 0) + 2.5) })} />
                </Row>
                <T style={{ fontSize: 12 }} tone="muted">Descanso de 15 s a 5 min · carga opcional</T>
              </>
            ) : null}
          </View>
        );
      })}
      <Pressable accessibilityRole="button" onPress={() => setLib(true)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 56, borderRadius: 20, borderWidth: 1.5, borderColor: t.borderStrong }}>
        <Icon name="search" size={20} color={t.text} />
        <T style={{ fontSize: 15, fontFamily: fonts.semibold }}>Adicionar exercícios da biblioteca</T>
      </Pressable>
      {err ? <T v="bodyS" tone="brasa">{err}</T> : null}
      <Note icon="users">{clientId ? 'Não achou um exercício na lista? Toque em “Criar meu exercício” e cadastre o seu.' : 'Treinos que você monta ficam marcados como “por você”. Se contratar um personal, ele pode revisar.'}</Note>
      <ExerciseLibrary visible={lib} onClose={() => setLib(false)} onPick={add} onPickMany={addMany} />
      <Sheet visible={!!menu} onClose={() => setMenu(null)} title={menu?.name}>
        <SheetOption icon="chev-d" title="Mover para cima" onPress={() => { move(menu!.key, -1); setMenu(null); }} />
        <SheetOption icon="chev-d" title="Mover para baixo" onPress={() => { move(menu!.key, 1); setMenu(null); }} />
        <SheetOption icon="trash" title="Remover do treino" danger onPress={() => { setItems((l) => l.filter((x) => x.key !== menu!.key)); setMenu(null); }} />
      </Sheet>
    </Screen>
  );
}
