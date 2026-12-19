import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useExercise, useExerciseStats, useWorkout, useWorkoutItems } from '@/api/hooks';
import { Button } from '@/components/Button';
import { LineChart } from '@/components/Charts';
import { Segmented } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { ExerciseThumb } from '@/components/ExerciseThumb';
import { Card, GradientBox, H2, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { monthName, num } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** "Pés na largura dos ombros. Desça..." → one step per sentence. */
const stepsOf = (s: string) => (s.match(/[^.!?]+[.!?]?/g) ?? []).map((x) => x.trim()).filter((x) => x.length > 2);

/** Exercise page from the library: how to do it, the person's record and evolution, and adding it to a workout. */
export default function ExercicioInfo() {
  const t = useTheme();
  const toast = useToast();
  const p = useLocalSearchParams<{ id: string; workoutId?: string }>();
  const id = Number(p.id), workoutId = Number(p.workoutId ?? 0);
  const q = useExercise(id);
  const stats = useExerciseStats(id);
  const w = useWorkout(workoutId);
  const items = useWorkoutItems(workoutId);
  const [metric, setMetric] = useState<'load' | 'reps'>('load');
  if (q.isLoading) return <Screen><TopBar title="EXERCÍCIO" /><Loading /></Screen>;
  if ((q.isError && !q.data) || !q.data) return <Screen><TopBar title="EXERCÍCIO" /><ErrorState error={q.error ?? new Error('Exercício não encontrado.')} onRetry={() => q.refetch()} /></Screen>;
  const e = q.data;
  const steps = stepsOf(e.instructions || e.description || '');
  const rec = stats.data?.record;
  const pts = stats.data?.weeks ?? [];
  const values = pts.map((x) => (metric === 'load' ? x.maxLoad : x.maxReps));
  const labels = pts.map((x, i) => (i === 0 || x.date.slice(5, 7) !== pts[i - 1].date.slice(5, 7) ? monthName(x.date).slice(0, 3) : ''));
  const inWorkout = !!w.data?.items?.some((i) => i.exerciseId === e.id);
  const add = () => items.add.mutate({ exerciseId: e.id }, {
    onSuccess: () => { toast(`${e.name} adicionado ao treino.`); router.back(); },
    onError: (err) => toast(err.message, 'error'),
  });
  return (
    <Screen bottom={workoutId && !inWorkout ? <Button title="Adicionar ao treino" icon="plus" full loading={items.add.isPending} onPress={add} /> : undefined}>
      <TopBar title={e.name} />
      <View>
        <ExerciseThumb url={e.mediaUrl} frames={e.mediaFrames} big name={e.name} />
        {e.mediaUrl ? (
          <View style={{ position: 'absolute', left: 10, bottom: 10, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(32,13,6,0.7)' }}>
            <T style={{ fontSize: 10, fontFamily: fonts.semibold, color: brand.creme }}>Foto: Free Exercise DB · domínio público</T>
          </View>
        ) : null}
      </View>
      <Row gap={8} wrap>
        {[e.muscleGroup, e.equipment, e.difficulty].filter(Boolean).map((l) => (
          <View key={l} style={{ paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: t.borderStrong }}>
            <T style={{ fontSize: 12, fontFamily: fonts.semibold }}>{l}</T>
          </View>
        ))}
      </Row>
      {steps.length ? (
        <Card gap={10}>
          <H2>Como fazer</H2>
          {steps.map((s, i) => (
            <Row key={i} gap={10} style={{ alignItems: 'flex-start' }}>
              <GradientBox style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><T style={{ fontSize: 12, fontFamily: fonts.bold, color: brand.cacauText }}>{i + 1}</T></GradientBox>
              <T v="bodyS" tone="text2" style={{ flex: 1 }}>{s}</T>
            </Row>
          ))}
        </Card>
      ) : null}
      <Card gap={8}>
        <H2>Recorde</H2>
        {rec ? (
          <Row gap={28}>
            <View style={{ gap: 2 }}>
              <T v="label" tone="muted">CARGA</T>
              <Row gap={4} style={{ alignItems: 'baseline' }}><T style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 36 }}>{num(rec.loadKg, rec.loadKg % 1 ? 1 : 0)}</T><T style={{ fontFamily: fonts.bold, fontSize: 14 }}>kg</T></Row>
            </View>
            {rec.reps ? (
              <View style={{ gap: 2 }}>
                <T v="label" tone="muted">REPETIÇÕES NO RECORDE</T>
                <T style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 36 }}>{rec.reps}</T>
              </View>
            ) : null}
          </Row>
        ) : <T v="bodyS" tone="muted">Ainda sem registro. Faça uma série com carga para marcar o primeiro recorde.</T>}
      </Card>
      {pts.length > 1 ? (
        <Card gap={12}>
          <H2>Evolução</H2>
          <Segmented items={[{ key: 'load', label: 'Carga' }, { key: 'reps', label: 'Repetições' }]} value={metric} onChange={setMetric} />
          <LineChart series={[{ values, color: brand.accent }]} xLabels={labels} height={150} fmt={(v) => num(v, Math.abs(v % 1) > 0.05 ? 1 : 0)}
            label={metric === 'load' ? `Carga máxima por semana, de ${num(values.find((v) => v != null) ?? 0)} a ${num(values[values.length - 1] ?? 0)} kg` : 'Repetições máximas por semana'} />
        </Card>
      ) : pts.length === 1 ? <T v="caption" tone="muted" center>O gráfico de evolução aparece a partir da segunda semana com carga registrada.</T> : null}
      {inWorkout ? <T v="caption" tone="muted" center>{`Este exercício já está no ${w.data?.letter ? `treino ${w.data.letter}` : 'treino'}.`}</T> : null}
    </Screen>
  );
}
