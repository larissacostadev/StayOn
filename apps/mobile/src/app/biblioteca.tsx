import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useExerciseGroups, useExercises, useWorkout, useWorkoutItems } from '@/api/hooks';
import type { Exercise } from '@/api/types';
import { Button } from '@/components/Button';
import { Chip, Field } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { ExerciseThumb } from '@/components/ExerciseThumb';
import { Icon } from '@/components/Icon';
import { Card, GradientBox, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { plural } from '@/lib/format';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** Edit a workout from the library: search, filter by group, add or take out exercises in one tap. */
export default function Biblioteca() {
  const t = useTheme();
  const toast = useToast();
  const workoutId = Number(useLocalSearchParams<{ workoutId: string }>().workoutId);
  const w = useWorkout(workoutId);
  const items = useWorkoutItems(workoutId);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<string | undefined>();
  const list = useExercises(q.trim(), group);
  const groups = useExerciseGroups();
  const [busy, setBusy] = useState<number | null>(null);
  if (w.isLoading) return <Screen><TopBar title="EDITAR TREINO" /><Loading /></Screen>;
  if ((w.isError && !w.data) || !w.data) return <Screen><TopBar title="EDITAR TREINO" /><ErrorState error={w.error ?? new Error('Treino não encontrado.')} onRetry={() => w.refetch()} /></Screen>;
  const wk = w.data;
  const inW = wk.items ?? [];
  const label = wk.letter ? `treino ${wk.letter}` : 'treino';
  const toggle = (e: Exercise) => {
    const it = inW.find((i) => i.exerciseId === e.id);
    setBusy(e.id);
    const done = { onSettled: () => setBusy(null), onError: (err: Error) => toast(err.message, 'error') };
    if (it) items.remove.mutate(it.id, { ...done, onSuccess: () => toast(`${e.name} saiu do ${label}.`) });
    else items.add.mutate({ exerciseId: e.id }, { ...done, onSuccess: () => toast(`${e.name} entrou no ${label}.`) });
  };
  const data = list.data ?? [];
  const sections = Object.entries(data.reduce<Record<string, Exercise[]>>((a, e) => ({ ...a, [e.muscleGroup]: [...(a[e.muscleGroup] ?? []), e] }), {}));
  return (
    <Screen bottom={<Button title="Salvar treino" icon="check" full onPress={() => router.back()} />}>
      <TopBar title={`Editar ${label}`} />
      <Field placeholder="Buscar exercício ou aparelho" value={q} onChangeText={setQ} autoCorrect={false} accessibilityLabel="Buscar exercício ou aparelho"
        right={<View style={{ padding: 10 }}><Icon name="search" size={20} color={t.muted} /></View>} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
        <Chip label="Todos" on={!group} onPress={() => setGroup(undefined)} />
        {(groups.data ?? []).map((g) => <Chip key={g} label={g} on={group === g} onPress={() => setGroup(g)} />)}
      </ScrollView>
      <Card pad={16} gap={12}>
        <Row>
          <T v="h2" style={{ flex: 1 }}>{wk.letter ? `No treino ${wk.letter}` : 'No treino'}</T>
          <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="muted">{plural(inW.length, 'exercício', 'exercícios')}</T>
        </Row>
        {inW.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 6, paddingRight: 6 }}>
            {inW.map((i, k) => (
              <View key={i.id} accessible accessibilityLabel={`${k + 1}. ${i.name}`}>
                <ExerciseThumb url={i.mediaUrl} frames={i.mediaFrames} size={48} radius={12} name={i.name} />
                <View style={{ position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: t.text, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: t.surface }}>
                  <T style={{ fontSize: 10, fontFamily: fonts.bold, color: t.bg }}>{k + 1}</T>
                </View>
              </View>
            ))}
          </ScrollView>
        ) : <T v="bodyS" tone="muted">Nenhum exercício ainda. Toque no + para adicionar.</T>}
        <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/montar-treino', params: { id: String(workoutId) } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}>
          <T style={{ fontFamily: fonts.bold, fontSize: 13 }} tone="brasa">Ajustar séries, ordem e carga</T>
          <Icon name="chev-r" size={14} color={t.brasaText} />
        </Pressable>
      </Card>
      {list.isLoading ? <Loading /> : (list.isError && !list.data) ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : sections.length ? sections.map(([g, ex]) => (
        <Card key={g} pad={14} gap={0}>
          <T v="label" tone="muted" style={{ paddingBottom: 6 }}>{`${g} · ${plural(ex.length, 'exercício', 'exercícios')}`}</T>
          {ex.map((e, k) => {
            const on = inW.some((i) => i.exerciseId === e.id);
            return (
              <Row key={e.id} gap={12} style={{ paddingVertical: 8, borderTopWidth: k ? 1 : 0, borderTopColor: t.divider }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Ver ${e.name}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0 }}
                  onPress={() => router.push({ pathname: '/exercicio-info/[id]', params: { id: String(e.id), workoutId: String(workoutId) } })}>
                  <ExerciseThumb url={e.mediaUrl} frames={e.mediaFrames} size={44} radius={12} name={e.name} />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <T style={{ fontFamily: fonts.semibold, fontSize: 15 }} numberOfLines={1}>{e.name}</T>
                    <T v="caption" tone="muted" numberOfLines={1}>{e.equipment} · {e.muscleGroup.toLowerCase()}</T>
                  </View>
                </Pressable>
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on, busy: busy === e.id }} accessibilityLabel={on ? `Tirar ${e.name} do treino` : `Adicionar ${e.name} ao treino`}
                  disabled={busy != null} onPress={() => toggle(e)} hitSlop={6}>
                  {on ? (
                    <GradientBox style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={16} strokeWidth={3} /></GradientBox>
                  ) : (
                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center', opacity: busy === e.id ? 0.5 : 1 }}>
                      <Icon name="plus" size={18} color={t.text} />
                    </View>
                  )}
                </Pressable>
              </Row>
            );
          })}
        </Card>
      )) : <T v="bodyS" tone="muted" center>Nenhum exercício com esse nome ou aparelho.</T>}
    </Screen>
  );
}
