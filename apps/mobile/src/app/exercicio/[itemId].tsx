import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useLastSets, useLogSet, useSession, useWorkout } from '@/api/hooks';
import type { WorkoutItem } from '@/api/types';
import { Button, IconButton } from '@/components/Button';
import { CoachNote, firstName } from '@/components/Common';
import { Chip } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { ExerciseThumb } from '@/components/ExerciseThumb';
import { Icon } from '@/components/Icon';
import { Card, GradientBox, Label, Row, Screen } from '@/components/Layout';
import { T } from '@/components/Text';
import { brDate, num } from '@/lib/format';
import { gymSession } from '@/lib/session';
import { restLabel } from '@/lib/workout';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type Tab = 'how' | 'muscles' | 'history';
const repsNum = (r: string) => (/^\d+$/.test(r.trim()) ? Number(r) : null);
/** Planned reps and load of set n: from the per-set plan when there is one, else the item's single values. */
const planOf = (it: WorkoutItem, n: number) => {
  const p = it.setPlan?.[n - 1] ?? it.setPlan?.[it.setPlan.length - 1];
  return p ? { reps: p.reps, loadKg: p.loadKg } : { reps: it.reps, loadKg: it.targetLoadKg };
};
const kgStr = (v: number | null | undefined) => (v == null ? '' : num(v, v % 1 ? 1 : 0));
const kgNum = (s: string) => { const n = Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) ? n : null; };

export default function ExercicioScreen() {
  const t = useTheme();
  const toast = useToast();
  const p = useLocalSearchParams<{ itemId: string; workoutId: string }>();
  const itemId = Number(p.itemId), workoutId = Number(p.workoutId);
  const w = useWorkout(workoutId);
  const s = useSession(workoutId);
  const log = useLogSet(workoutId);
  const items = w.data?.items ?? [];
  const idx = items.findIndex((i) => i.id === itemId);
  const it = items[idx] as WorkoutItem | undefined;
  const last = useLastSets(it?.exerciseId ?? 0);
  const [tab, setTab] = useState<Tab>('how');
  const [extra, setExtra] = useState(0);
  const [loads, setLoads] = useState<Record<number, string>>({});

  useEffect(() => { gymSession.start(workoutId); }, [workoutId]);
  const logs = useMemo(() => (s.data ?? []).filter((l) => l.workoutItemId === itemId), [s.data, itemId]);
  const loggedSets = logs.reduce((m, l) => Math.max(m, l.setNumber), 0);
  const total = Math.max((it?.sets ?? 0) + extra, loggedSets);
  useEffect(() => {
    if (!it) return;
    setLoads((old) => {
      const next = { ...old };
      for (let n = 1; n <= total; n++) {
        if (next[n] !== undefined) continue;
        const l = logs.find((x) => x.setNumber === n);
        next[n] = kgStr(l?.loadKg ?? planOf(it, n).loadKg ?? last.data?.sets.find((x) => x.setNumber === n)?.loadKg ?? null);
      }
      return next;
    });
  }, [it, total, logs, last.data]);

  if (w.isLoading) return <Screen><Loading /></Screen>;
  if ((w.isError && !w.data) || !it) return <Screen><ErrorState error={w.error ?? new Error('Exercício não encontrado neste treino.')} onRetry={() => w.refetch()} /></Screen>;

  const isDone = (n: number) => logs.some((l) => l.setNumber === n && l.done);
  const nowSet = Array.from({ length: total }, (_, i) => i + 1).find((n) => !isDone(n));
  const next = items[idx + 1];
  const setLog = (n: number, done: boolean) => log.mutateAsync({ workoutItemId: it.id, setNumber: n, reps: repsNum(planOf(it, n).reps), loadKg: kgNum(loads[n] ?? ''), done });
  const toggle = (n: number) => setLog(n, !isDone(n)).catch((e: Error) => toast(e.message, 'error'));

  const goExercise = (target: WorkoutItem) => router.replace({ pathname: '/exercicio/[itemId]', params: { itemId: String(target.id), workoutId: String(workoutId) } });
  const skip = () => (next ? goExercise(next) : router.back());
  const doneAndRest = async () => {
    if (!nowSet) return next ? goExercise(next) : router.back();
    try { await setLog(nowSet, true); } catch (e) { return toast((e as Error).message, 'error'); }
    const remaining = nowSet < total;
    if (!remaining && !next) { toast('Último exercício feito. Finalize o treino.'); return router.back(); }
    const nextLabel = remaining ? `${it.name} · série ${nowSet + 1}` : `${next!.name} · série 1`;
    const nextDetail = remaining ? `${planOf(it, nowSet + 1).reps} reps${loads[nowSet + 1] ? ` · ${loads[nowSet + 1]} kg` : ''}` : `${planOf(next!, 1).reps} reps${planOf(next!, 1).loadKg ? ` · ${kgStr(planOf(next!, 1).loadKg)} kg` : ''}`;
    if (!remaining) goExercise(next!);
    router.push({ pathname: '/descanso', params: { seconds: String(it.restSeconds), label: `SÉRIE ${nowSet} DE ${total}`, next: nextLabel, detail: nextDetail, mediaUrl: (remaining ? it.mediaUrl : next!.mediaUrl) ?? '', coach: w.data?.author && !w.data.byMe ? firstName(w.data.author.name) : '' } });
  };

  const nowMax = Math.max(0, ...Object.values(loads).map((v) => kgNum(v) ?? 0));
  const prevWeek = last.data?.previousWeekMaxKg ?? null;
  const gain = prevWeek && nowMax > prevWeek ? nowMax - prevWeek : 0;

  return (
    <Screen bottom={
      <Row gap={8}>
        <Button title="Pular" kind="ghost" onPress={skip} />
        <Button title={nowSet ? `Feito: descansar ${restLabel(it.restSeconds)}` : next ? 'Próximo exercício' : 'Voltar ao treino'} icon={nowSet ? 'clock' : 'chev-r'} full loading={log.isPending} onPress={doneAndRest} />
      </Row>
    }>
      <Row gap={12}>
        <IconButton name="chev-l" label="Voltar" onPress={() => router.back()} />
        <View style={{ flex: 1, gap: 2 }}>
          <T v="label" tone="muted">EXERCÍCIO {idx + 1} DE {items.length}</T>
          <T style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 30 }} numberOfLines={2} adjustsFontSizeToFit>{it.name}</T>
        </View>
      </Row>
      <ExerciseThumb url={it.mediaUrl} frames={it.mediaFrames} big name={it.name} />
      <Row gap={8}>
        <Chip label="Como fazer" icon="video" on={tab === 'how'} onPress={() => setTab('how')} />
        <Chip label="Músculos" on={tab === 'muscles'} onPress={() => setTab('muscles')} />
        <Chip label="Histórico" icon="trend" on={tab === 'history'} onPress={() => setTab('history')} />
      </Row>
      {tab === 'how' ? (
        <T v="bodyS" tone="text2">{it.instructions || 'Instruções ainda não cadastradas para este exercício.'}</T>
      ) : tab === 'muscles' ? (
        <View style={{ gap: 4 }}>
          <T v="bodyS"><T v="bodyS" style={{ fontFamily: fonts.bold }}>Grupo muscular:</T> {it.muscleGroup}</T>
          {it.equipment ? <T v="bodyS"><T v="bodyS" style={{ fontFamily: fonts.bold }}>Equipamento:</T> {it.equipment}</T> : null}
        </View>
      ) : (
        <View style={{ gap: 4 }}>
          {last.data?.date ? (
            <>
              <T v="bodyS" style={{ fontFamily: fonts.bold }}>Última vez: {brDate(last.data.date)}</T>
              {last.data.sets.map((x) => <T key={x.setNumber} v="bodyS" tone="text2">Série {x.setNumber}: {x.loadKg != null ? `${kgStr(x.loadKg)} kg × ` : ''}{x.reps ?? '—'}</T>)}
            </>
          ) : <T v="bodyS" tone="muted">Primeira vez com este exercício. O histórico aparece a partir do próximo treino.</T>}
        </View>
      )}
      <Row gap={8}>
        {([['SÉRIES', String(it.sets)], ['REPETIÇÕES', it.reps], ['DESCANSO', restLabel(it.restSeconds)]] as const).map(([l, v]) => (
          <View key={l} style={{ flex: 1, gap: 4, padding: 12, borderRadius: 16, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
            <Label>{l}</Label>
            <T style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 26 }}>{v}</T>
          </View>
        ))}
      </Row>
      <Card pad={16} gap={6}>
        <Row>
          <T v="h2" style={{ flex: 1 }}>Séries</T>
          <T v="caption" tone="muted">Peso é opcional</T>
        </Row>
        {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
          const ok = isDone(n);
          const prev = last.data?.sets.find((x) => x.setNumber === n);
          return (
            <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 16, backgroundColor: n === nowSet ? t.surfaceSunk : 'transparent' }}>
              <T style={{ width: 26, fontFamily: fonts.display, fontSize: 20 }} tone="muted">{n}</T>
              <View style={{ flex: 1, gap: 1 }}>
                <T style={{ fontSize: 15, fontFamily: fonts.semibold }}>{planOf(it, n).reps} reps</T>
                <T style={{ fontSize: 12 }} tone="muted">{prev ? `Última vez: ${prev.loadKg != null ? `${kgStr(prev.loadKg)} kg × ` : ''}${prev.reps ?? '—'}` : 'Sem registro anterior'}</T>
              </View>
              <Row gap={4}>
                <TextInput value={loads[n] ?? ''} onChangeText={(v) => setLoads((o) => ({ ...o, [n]: v }))} onEndEditing={() => { if (ok) setLog(n, true).catch(() => {}); }}
                  placeholder="kg" placeholderTextColor={t.faint} keyboardType="decimal-pad" accessibilityLabel={`Peso da série ${n} em kg`}
                  style={{ width: 76, height: 46, borderRadius: 14, backgroundColor: t.surfaceSunk, borderWidth: 1, borderColor: t.borderStrong, textAlign: 'center', fontFamily: fonts.semibold, fontSize: 16, color: t.text }} />
                <T v="caption" tone="muted">kg</T>
              </Row>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ok }} accessibilityLabel={ok ? `Série ${n} feita` : `Marcar série ${n}`} onPress={() => toggle(n)}>
                {ok ? <GradientBox style={{ width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={22} strokeWidth={3} /></GradientBox>
                  : <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: t.surface, borderWidth: 2, borderColor: t.borderStrong }} />}
              </Pressable>
            </View>
          );
        })}
        <Pressable accessibilityRole="button" onPress={() => setExtra((e) => e + 1)} style={{ alignSelf: 'flex-start', height: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: t.surface2, justifyContent: 'center' }}>
          <T style={{ fontSize: 14, fontFamily: fonts.semibold }}>+ Série extra</T>
        </Pressable>
      </Card>
      {gain > 0 ? (
        <Row gap={10} style={{ paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: t.okBg }}>
          <Icon name="trend" size={20} color={t.okText} />
          <T v="bodyS" style={{ flex: 1 }}>Você está usando <T v="bodyS" style={{ fontFamily: fonts.bold }}>+{kgStr(gain)} kg</T> que na semana passada.</T>
        </Row>
      ) : null}
      {it.notes ? <CoachNote name={w.data?.author && !w.data.byMe ? firstName(w.data.author.name) : 'Nota'} text={it.notes} /> : null}
    </Screen>
  );
}
