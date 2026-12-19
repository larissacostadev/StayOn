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
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type Tab = 'how' | 'muscles' | 'history';
const repsNum = (r: string) => (/^\d+$/.test(r.trim()) ? Number(r) : null);
/** Planned reps and load of set n: from the per-set plan when there is one, else the item's single values. */
const planOf = (it: WorkoutItem, n: number) => {
  const p = it.setPlan?.[n - 1] ?? it.setPlan?.[it.setPlan.length - 1];
  return p ? { reps: p.reps, loadKg: p.loadKg } : { reps: it.reps, loadKg: it.targetLoadKg };
};
const kgStr = (v: number | null | undefined) => (v == null ? '' : num(v, v % 1 ? 1 : 0));
/** A light fill of an accent color behind the kg field. */
const alphaBg = (hex: string) => `${hex}1F`;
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
        // Suggest the last weight lifted: this set last time, else the last set done then, else the plan.
        const prevSets = (last.data?.sets ?? []).filter((x) => x.loadKg != null);
        const lastTime = prevSets.find((x) => x.setNumber === n)?.loadKg ?? prevSets[prevSets.length - 1]?.loadKg ?? null;
        next[n] = kgStr(l?.loadKg ?? lastTime ?? planOf(it, n).loadKg ?? null);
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
  /** How set n compares: a new record (above the best before today), or up from this set last time. */
  const evo = (n: number): { kind: 'record' | 'up'; gain: number; from: number } | null => {
    const v = kgNum(loads[n] ?? '');
    if (v == null || v <= 0) return null;
    const best = last.data?.bestKg ?? null;
    if (best != null && v > best) return { kind: 'record', gain: v - best, from: best };
    const prevKg = last.data?.sets.find((x) => x.setNumber === n)?.loadKg ?? null;
    return prevKg != null && v > prevKg ? { kind: 'up', gain: v - prevKg, from: prevKg } : null;
  };
  const cheer = (n: number) => {
    const e = evo(n); if (!e) return;
    toast(e.kind === 'record' ? `🏆 Novo recorde: ${loads[n]} kg! Antes era ${kgStr(e.from)} kg.` : `Você evoluiu: +${kgStr(e.gain)} kg em relação à última vez.`);
  };
  const toggle = (n: number) => { const was = isDone(n); setLog(n, !was).then(() => { if (!was) cheer(n); }).catch((e: Error) => toast(e.message, 'error')); };

  const goExercise = (target: WorkoutItem) => router.replace({ pathname: '/exercicio/[itemId]', params: { itemId: String(target.id), workoutId: String(workoutId) } });
  const skip = () => (next ? goExercise(next) : router.back());
  const doneAndRest = async () => {
    if (!nowSet) return next ? goExercise(next) : router.back();
    try { await setLog(nowSet, true); cheer(nowSet); } catch (e) { return toast((e as Error).message, 'error'); }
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
  const evos = Array.from({ length: total }, (_, i) => evo(i + 1)).filter((x): x is NonNullable<typeof x> => !!x);
  const topEvo = evos.find((x) => x.kind === 'record') ?? evos.sort((x, y) => y.gain - x.gain)[0] ?? null;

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
          const now = n === nowSet;
          const prev = last.data?.sets.find((x) => x.setNumber === n);
          const e = evo(n);
          const tone = e?.kind === 'record' ? brand.sunrise : e ? brand.accent : null;
          return (
            <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 16,
              backgroundColor: ok ? t.okBg : now ? t.surfaceSunk : 'transparent', borderWidth: now ? 2 : 0, borderColor: brand.ouroDeep }}>
              <View style={{ width: 30, alignItems: 'center', gap: 1 }}>
                <T style={{ fontFamily: fonts.display, fontSize: 20 }} tone={now || ok ? undefined : 'muted'}>{n}</T>
                {now ? <T style={{ fontSize: 9, fontFamily: fonts.bold, color: brand.ouroDeep }}>AGORA</T> : null}
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <T style={{ fontSize: 15, fontFamily: fonts.semibold, textDecorationLine: ok ? 'line-through' : 'none' }}>{planOf(it, n).reps} reps</T>
                <T style={{ fontSize: 12 }} tone="muted">{prev ? `Última vez: ${prev.loadKg != null ? `${kgStr(prev.loadKg)} kg × ` : ''}${prev.reps ?? '—'}` : 'Sem registro anterior'}</T>
              </View>
              <View style={{ alignItems: 'center' }}>
                {e ? (
                  <View accessibilityLabel={e.kind === 'record' ? 'Novo recorde' : `Mais ${kgStr(e.gain)} kg que da última vez`}
                    style={{ position: 'absolute', top: -11, zIndex: 1, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: tone! }}>
                    <Icon name={e.kind === 'record' ? 'trophy' : 'trend'} size={11} color="#FFFFFF" strokeWidth={2.6} />
                    <T style={{ fontSize: 10, fontFamily: fonts.bold, color: '#FFFFFF' }}>{e.kind === 'record' ? 'Recorde' : `+${kgStr(e.gain)}`}</T>
                  </View>
                ) : null}
                <Row gap={4}>
                  <TextInput value={loads[n] ?? ''} onChangeText={(v) => setLoads((o) => ({ ...o, [n]: v }))} onEndEditing={() => { if (ok) setLog(n, true).catch(() => {}); }}
                    placeholder="kg" placeholderTextColor={t.faint} keyboardType="decimal-pad" accessibilityLabel={`Peso da série ${n} em kg`}
                    style={{ width: 76, height: 46, borderRadius: 14, backgroundColor: tone ? alphaBg(tone) : t.surfaceSunk, borderWidth: tone ? 2 : 1, borderColor: tone ?? t.borderStrong, textAlign: 'center', fontFamily: fonts.semibold, fontSize: 16, color: t.text }} />
                  <T v="caption" tone="muted">kg</T>
                </Row>
              </View>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ok }} accessibilityLabel={ok ? `Série ${n} feita. Toque para desmarcar` : `Marcar série ${n} como feita`} hitSlop={6} onPress={() => toggle(n)}>
                {ok ? <GradientBox style={{ width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={24} strokeWidth={3} /></GradientBox>
                  : (
                    <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: t.surface, borderWidth: 2, borderColor: now ? brand.ouroDeep : t.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="check" size={22} strokeWidth={2.6} color={now ? brand.ouroDeep : t.faint} />
                    </View>
                  )}
              </Pressable>
            </View>
          );
        })}
        <Pressable accessibilityRole="button" onPress={() => setExtra((e) => e + 1)} style={{ alignSelf: 'flex-start', height: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: t.surface2, justifyContent: 'center' }}>
          <T style={{ fontSize: 14, fontFamily: fonts.semibold }}>+ Série extra</T>
        </Pressable>
      </Card>
      {topEvo ? (
        <Row gap={10} style={{ paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: t.okBg, borderWidth: 1.5, borderColor: topEvo.kind === 'record' ? brand.sunrise : brand.accent }}>
          <Icon name={topEvo.kind === 'record' ? 'trophy' : 'trend'} size={22} color={topEvo.kind === 'record' ? brand.sunrise : brand.accent} />
          <T v="bodyS" style={{ flex: 1 }}>
            {topEvo.kind === 'record'
              ? <>Novo recorde! <T v="bodyS" style={{ fontFamily: fonts.bold }}>{kgStr(topEvo.from + topEvo.gain)} kg</T>, antes era {kgStr(topEvo.from)} kg. Você evoluiu.</>
              : <>Você evoluiu: <T v="bodyS" style={{ fontFamily: fonts.bold }}>+{kgStr(topEvo.gain)} kg</T> em relação à última vez.</>}
          </T>
        </Row>
      ) : gain > 0 ? (
        <Row gap={10} style={{ paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: t.okBg }}>
          <Icon name="trend" size={20} color={t.okText} />
          <T v="bodyS" style={{ flex: 1 }}>Você está usando <T v="bodyS" style={{ fontFamily: fonts.bold }}>+{kgStr(gain)} kg</T> que na semana passada.</T>
        </Row>
      ) : null}
      {it.notes ? <CoachNote name={w.data?.author && !w.data.byMe ? firstName(w.data.author.name) : 'Nota'} text={it.notes} /> : null}
    </Screen>
  );
}
