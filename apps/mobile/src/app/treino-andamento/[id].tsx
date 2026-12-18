import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { useCreateActivity, useLogSet, useSession, useWorkout } from '@/api/hooks';
import type { SetLog, WorkoutItem } from '@/api/types';
import { Button, IconButton } from '@/components/Button';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { ExerciseThumb } from '@/components/ExerciseThumb';
import { Icon } from '@/components/Icon';
import { GradientBox, Hero, Row, Screen } from '@/components/Layout';
import { T } from '@/components/Text';
import { clock, num } from '@/lib/format';
import { gymSession } from '@/lib/session';
import { itemDone, restLabel } from '@/lib/workout';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const repsNum = (r: string) => { const n = Number(r.replace(/\D/g, '')); return r.trim() && Number.isFinite(n) && n > 0 ? n : null; };
const kgNum = (s: string) => { const n = Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) ? n : null; };
const kgStr = (v: number | null | undefined) => (v == null ? '' : num(v, v % 1 ? 1 : 0));

/** Workout in progress: one accordion per exercise with its sets; checking a set starts the rest timer. */
export default function TreinoAndamento() {
  const t = useTheme();
  const toast = useToast();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const w = useWorkout(id);
  const s = useSession(id);
  const log = useLogSet(id);
  const create = useCreateActivity();
  const items = useMemo(() => w.data?.items ?? [], [w.data]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [rest, setRest] = useState<{ until: number; total: number; label: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => { gymSession.start(id); }, [id]);
  useEffect(() => {
    const h = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(h);
  }, []);

  if (w.isLoading) return <Screen><Loading /></Screen>;
  if (w.isError || !w.data) return <Screen><ErrorState error={w.error ?? new Error('Treino não encontrado.')} onRetry={() => w.refetch()} /></Screen>;
  const wk = w.data;
  const done = items.filter((it) => itemDone(s.data, it)).length;
  const elapsed = gymSession.elapsedS(id) ?? 0;

  const onSet = async (it: WorkoutItem, n: number, reps: string, kg: string, wasDone: boolean) => {
    try {
      await log.mutateAsync({ workoutItemId: it.id, setNumber: n, reps: repsNum(reps), loadKg: kgNum(kg), done: !wasDone });
    } catch (e) { return toast((e as Error).message, 'error'); }
    if (wasDone) return;
    const isLast = n >= it.sets;
    if (isLast) {
      const next = items.find((x) => x.id !== it.id && !itemDone(s.data, x));
      if (next) setOpenId(next.id);
    }
    if (it.restSeconds > 0) setRest({ until: Date.now() + it.restSeconds * 1000, total: it.restSeconds, label: isLast ? 'Próximo exercício' : `${it.name} · série ${n + 1}` });
  };

  const finish = () => {
    const dur = gymSession.elapsedS(id) ?? (wk.estMinutes ?? 45) * 60;
    create.mutate({ type: wk.modality === 'Funcional' ? 'functional' : 'gym', title: wk.letter ? `Treino ${wk.letter} · ${wk.name}` : wk.name, durationS: Math.max(60, dur), workoutId: id }, {
      onSuccess: (a) => { gymSession.clear(); router.replace({ pathname: '/treino-concluido/[id]', params: { id: String(a.id) } }); },
      onError: (e) => toast(e.message, 'error'),
    });
  };
  const askFinish = () => {
    if (done === items.length) return finish();
    Alert.alert('Concluir o treino?', `Você fez ${done} de ${items.length} exercícios. As séries marcadas ficam salvas.`, [{ text: 'Continuar treinando', style: 'cancel' }, { text: 'Concluir', onPress: finish }]);
  };
  const restLeft = rest ? Math.max(0, Math.ceil((rest.until - now) / 1000)) : 0;
  const resting = rest && restLeft > 0 ? rest : null;
  // Until the person opens another one, the first exercise not finished stays open.
  const shownOpen = openId ?? (items.find((it) => !itemDone(s.data, it)) ?? items[0])?.id ?? null;

  return (
    <Screen bottom={
      <View style={{ gap: 10 }}>
        {resting ? (
          <View accessibilityLiveRegion="polite" style={{ gap: 8, padding: 12, borderRadius: 18, backgroundColor: t.surface2 }}>
            <Row gap={10}>
              <Icon name="clock" size={20} color={t.text} />
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: fonts.bold, fontSize: 15 }}>Descanso: {clock(restLeft)}</T>
                <T v="caption" tone="muted" numberOfLines={1}>Depois: {resting.label}</T>
              </View>
              <Button title="+15 s" kind="ghost" size="m" onPress={() => setRest((r) => (r ? { ...r, until: r.until + 15000, total: r.total + 15 } : r))} />
              <Button title="Pular" kind="ghost" size="m" onPress={() => setRest(null)} />
            </Row>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: t.border, overflow: 'hidden' }}>
              <GradientBox style={{ width: `${Math.min(100, (restLeft / resting.total) * 100)}%`, height: '100%' }} />
            </View>
          </View>
        ) : null}
        <Button title="Concluir treino" icon="check" full loading={create.isPending} onPress={askFinish} />
      </View>
    }>
      <Row gap={12}>
        <IconButton name="chev-l" label="Voltar" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <T v="label" tone="muted">EM ANDAMENTO · {clock(elapsed)}</T>
          <T style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 30 }} numberOfLines={1}>{(wk.letter ? `Treino ${wk.letter}` : wk.name).toUpperCase()}</T>
        </View>
      </Row>
      <Hero pad={16} gap={10}>
        <Row>
          <T style={{ flex: 1, fontFamily: fonts.display, fontSize: 22, lineHeight: 24, color: '#FFF3E3' }}>{wk.name.toUpperCase()}</T>
          <T style={{ fontFamily: fonts.display, fontSize: 22, color: '#FFC23D' }}>{done}/{items.length}</T>
        </Row>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: brand.cacauLine, overflow: 'hidden' }}>
          <GradientBox style={{ width: `${items.length ? (done / items.length) * 100 : 0}%`, height: '100%' }} />
        </View>
      </Hero>
      <View style={{ gap: 10 }}>
        {items.map((it, i) => (
          <ExerciseAccordion key={it.id} it={it} index={i} logs={s.data} open={shownOpen === it.id} onToggle={() => setOpenId(shownOpen === it.id ? -1 : it.id)}
            onSet={onSet} busy={log.isPending} workoutId={id} />
        ))}
      </View>
    </Screen>
  );
}

function ExerciseAccordion({ it, index, logs, open, onToggle, onSet, busy, workoutId }: {
  it: WorkoutItem; index: number; logs: SetLog[] | undefined; open: boolean; onToggle: () => void; busy: boolean; workoutId: number;
  onSet: (it: WorkoutItem, n: number, reps: string, kg: string, wasDone: boolean) => void;
}) {
  const t = useTheme();
  const mine = (logs ?? []).filter((l) => l.workoutItemId === it.id);
  const doneSets = mine.filter((l) => l.done).length;
  const complete = doneSets >= it.sets;
  const [vals, setVals] = useState<Record<number, { kg: string; reps: string }>>({});
  const val = (n: number) => {
    const l = mine.find((x) => x.setNumber === n);
    return vals[n] ?? { kg: kgStr(l?.loadKg ?? it.targetLoadKg), reps: l?.reps != null ? String(l.reps) : String(repsNum(it.reps) ?? it.reps) };
  };
  const input = { width: 64, height: 44, borderRadius: 12, backgroundColor: t.surfaceSunk, borderWidth: 1, borderColor: t.borderStrong, textAlign: 'center' as const, fontFamily: fonts.semibold, fontSize: 16, color: t.text };
  return (
    <View style={{ borderRadius: 20, backgroundColor: t.surface, borderWidth: open ? 2 : 1, borderColor: open ? brand.ouroDeep : t.border, overflow: 'hidden' }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${index + 1}. ${it.name}, ${doneSets} de ${it.sets} séries`} onPress={onToggle}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingRight: 14 }}>
        <ExerciseThumb url={it.mediaUrl} frames={it.mediaFrames} size={52} radius={14} name={it.name} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T style={{ fontFamily: fonts.bold, fontSize: 15 }} numberOfLines={1}>{index + 1}. {it.name}</T>
          <T v="caption" tone="muted">{it.sets} × {it.reps} · descanso {restLabel(it.restSeconds)}</T>
        </View>
        {complete ? (
          <GradientBox style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={15} strokeWidth={3} /></GradientBox>
        ) : <T style={{ fontFamily: fonts.bold, fontSize: 13 }} tone="muted">{doneSets}/{it.sets}</T>}
        <Icon name={open ? 'chev-d' : 'chev-r'} size={18} color={t.muted} />
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 8 }}>
          <Row gap={10} style={{ paddingHorizontal: 4 }}>
            <T v="label" tone="muted" style={{ width: 56 }}>SÉRIE</T>
            <T v="label" tone="muted" style={{ width: 64, textAlign: 'center' }}>KG</T>
            <T v="label" tone="muted" style={{ width: 64, textAlign: 'center' }}>REPS</T>
          </Row>
          {Array.from({ length: it.sets }, (_, k) => k + 1).map((n) => {
            const isDone = mine.some((l) => l.setNumber === n && l.done);
            const v = val(n);
            return (
              <Row key={n} gap={10} style={{ paddingHorizontal: 4, opacity: isDone ? 0.75 : 1 }}>
                <T style={{ width: 56, fontFamily: fonts.displayBold, fontSize: 18 }}>{n}</T>
                <TextInput value={v.kg} onChangeText={(kg) => setVals((o) => ({ ...o, [n]: { ...val(n), kg } }))} keyboardType="decimal-pad" placeholder="—" placeholderTextColor={t.muted}
                  accessibilityLabel={`Carga da série ${n} em quilos`} style={input} editable={!isDone} />
                <TextInput value={v.reps} onChangeText={(reps) => setVals((o) => ({ ...o, [n]: { ...val(n), reps } }))} keyboardType="number-pad" placeholder="—" placeholderTextColor={t.muted}
                  accessibilityLabel={`Repetições da série ${n}`} style={input} editable={!isDone} />
                <View style={{ flex: 1 }} />
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: isDone, busy }} accessibilityLabel={`Série ${n} feita`} disabled={busy}
                  onPress={() => onSet(it, n, v.reps, v.kg, isDone)} hitSlop={6}>
                  {isDone ? (
                    <GradientBox style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={20} strokeWidth={3} /></GradientBox>
                  ) : <View style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: t.borderStrong }} />}
                </Pressable>
              </Row>
            );
          })}
          <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/exercicio/[itemId]', params: { itemId: String(it.id), workoutId: String(workoutId) } })} style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
            <T style={{ fontFamily: fonts.bold, fontSize: 14 }} tone="brasa">Ver como fazer</T>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
