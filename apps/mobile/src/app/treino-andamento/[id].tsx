import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { useCreateActivity, useLastSets, useLogSet, useSession, useWorkout } from '@/api/hooks';
import type { SetLog, WorkoutItem } from '@/api/types';
import { Button, IconButton } from '@/components/Button';
import { ErrorState, Loading, Sheet, SheetOption, useToast } from '@/components/Feedback';
import { ExerciseThumb } from '@/components/ExerciseThumb';
import { Icon } from '@/components/Icon';
import { GradientBox, Row, Screen } from '@/components/Layout';
import { Ring } from '@/components/Ring';
import { T } from '@/components/Text';
import { clock, num } from '@/lib/format';
import { gymSession } from '@/lib/session';
import { itemDone, restLabel } from '@/lib/workout';
import { brand, fonts } from '@/theme/tokens';
import { modalityOf } from '@/lib/modalities';
import { useTheme } from '@/theme/ThemeProvider';
import { cancelRestEnd, scheduleRestEnd } from '@/lib/restAlert';

const repsNum = (r: string) => { const n = Number(r.replace(/\D/g, '')); return r.trim() && Number.isFinite(n) && n > 0 ? n : null; };
const kgNum = (s: string) => { const n = Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) ? n : null; };
const kgStr = (v: number | null | undefined) => (v == null ? '' : num(v, v % 1 ? 1 : 0));
const MAX_SETS = 20;

/** Workout in progress: session clock, one accordion per exercise with its sets; checking a set starts the rest timer. */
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
  const [extra, setExtra] = useState<Record<number, number>>({});
  const [rest, setRest] = useState<{ until: number; total: number; label: string; next: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => { gymSession.start(id); }, [id]);
  useEffect(() => {
    const h = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(h);
  }, []);

  // Buzz when the rest ends, also with the phone locked; moved by +15 s and cancelled by "next set".
  useEffect(() => {
    if (rest && rest.until > Date.now()) scheduleRestEnd(rest.until, rest.next, rest.label);
    else cancelRestEnd();
  }, [rest]);
  useEffect(() => () => { cancelRestEnd(); }, []);

  if (w.isLoading) return <Screen><Loading /></Screen>;
  if ((w.isError && !w.data) || !w.data) return <Screen><ErrorState error={w.error ?? new Error('Treino não encontrado.')} onRetry={() => w.refetch()} /></Screen>;
  const wk = w.data;
  const setsOf = (it: WorkoutItem) => Math.max(it.sets + (extra[it.id] ?? 0), ...(s.data ?? []).filter((l) => l.workoutItemId === it.id).map((l) => l.setNumber));
  const done = items.filter((it) => itemDone(s.data, it)).length;
  const totalSets = items.reduce((n, it) => n + setsOf(it), 0);
  const doneSets = (s.data ?? []).filter((l) => l.done).length;
  const elapsed = gymSession.elapsedS(id) ?? 0;

  const onSet = async (it: WorkoutItem, n: number, reps: string, kg: string, wasDone: boolean) => {
    try {
      await log.mutateAsync({ workoutItemId: it.id, setNumber: n, reps: repsNum(reps), loadKg: kgNum(kg), done: !wasDone });
    } catch (e) { return toast((e as Error).message, 'error'); }
    if (wasDone) return;
    const isLast = n >= setsOf(it);
    const next = isLast ? items.find((x) => x.id !== it.id && !itemDone(s.data, x)) : null;
    if (next) setOpenId(next.id);
    if (it.restSeconds > 0) setRest({ until: Date.now() + it.restSeconds * 1000, total: it.restSeconds, label: isLast ? (next ? next.name : 'Fim do treino') : `${it.name} · série ${n + 1}`, next: isLast ? 'Próximo exercício' : 'Próxima série' });
  };

  const finish = () => {
    const dur = gymSession.elapsedS(id) ?? (wk.estMinutes ?? 45) * 60;
    create.mutate({ type: modalityOf(wk.modality).type, title: wk.letter ? `Treino ${wk.letter} · ${wk.name}` : wk.name, durationS: Math.max(60, dur), workoutId: id }, {
      onSuccess: (a) => { gymSession.clear(); router.replace({ pathname: '/treino-concluido/[id]', params: { id: String(a.id) } }); },
      onError: (e) => toast(e.message, 'error'),
    });
  };
  const askFinish = () => {
    if (done === items.length) return finish();
    Alert.alert('Concluir o treino?', `Você fez ${done} de ${items.length} exercícios. As séries marcadas ficam salvas.`, [{ text: 'Continuar treinando', style: 'cancel' }, { text: 'Concluir', onPress: finish }]);
  };
  const askLeave = () => Alert.alert('Sair do treino?', 'As séries marcadas ficam salvas e você pode continuar depois.', [
    { text: 'Continuar treinando', style: 'cancel' },
    { text: 'Sair', style: 'destructive', onPress: () => router.replace('/(tabs)/plano') },
  ]);
  const restLeft = rest ? Math.max(0, Math.ceil((rest.until - now) / 1000)) : 0;
  const resting = rest && restLeft > 0 ? rest : null;
  // Until the person opens another one, the first exercise not finished stays open.
  const shownOpen = openId ?? (items.find((it) => !itemDone(s.data, it)) ?? items[0])?.id ?? null;

  return (
    <Screen bottom={
      <View style={{ gap: 10 }}>
        {resting ? (
          <Pressable accessibilityLiveRegion="polite" accessibilityRole="button" accessibilityLabel={`Descanso ${clock(restLeft)}. Mais 15 segundos`}
            onPress={() => setRest((r) => (r ? { ...r, until: r.until + 15000, total: r.total + 15 } : r))}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingLeft: 12, borderRadius: 22, backgroundColor: brand.cacau[0] }}>
            <Ring size={46} frac={restLeft / resting.total} stroke={4} track={brand.cacauLine}>
              <T style={{ fontFamily: fonts.bold, fontSize: 12, color: brand.creme }}>{clock(restLeft)}</T>
            </Ring>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={{ fontFamily: fonts.bold, fontSize: 11, letterSpacing: 0.8, color: brand.heroAccent }}>DESCANSO</T>
              <T style={{ fontFamily: fonts.semibold, fontSize: 14, color: brand.creme }} numberOfLines={1}>{resting.label}</T>
            </View>
            <Button title={resting.next} size="m" onPress={() => setRest(null)} />
          </Pressable>
        ) : null}
        <Button title="Concluir treino" icon="check" full loading={create.isPending} onPress={askFinish} />
      </View>
    }>
      <View style={{ gap: 12 }}>
        <Row gap={10}>
          <IconButton name="chev-d" label="Minimizar treino" onPress={() => router.back()} />
          <T accessibilityLabel={`Tempo de treino ${clock(elapsed)}`} style={{ fontFamily: fonts.display, fontSize: 32, lineHeight: 34 }}>{clock(elapsed)}</T>
          <T style={{ flex: 1, fontFamily: fonts.semibold, fontSize: 13 }} tone="text2" numberOfLines={1}>{doneSets} de {totalSets} séries</T>
          <IconButton name="edit" label="Editar treino" onPress={() => router.push({ pathname: '/biblioteca', params: { workoutId: String(id) } })} />
          <IconButton name="x" label="Sair do treino" color={t.brasaText} onPress={askLeave} />
        </Row>
        <View accessibilityLabel={`${doneSets} de ${totalSets} séries feitas`} style={{ height: 6, borderRadius: 3, backgroundColor: t.surface2, overflow: 'hidden' }}>
          <GradientBox style={{ width: `${totalSets ? Math.min(100, (doneSets / totalSets) * 100) : 0}%`, height: '100%' }} />
        </View>
      </View>
      <View style={{ gap: 10 }}>
        {items.map((it) => (
          <ExerciseAccordion key={it.id} it={it} sets={setsOf(it)} logs={s.data} open={shownOpen === it.id} onToggle={() => setOpenId(shownOpen === it.id ? -1 : it.id)}
            onSet={onSet} busy={log.isPending} workoutId={id}
            onExtra={() => setExtra((e) => ({ ...e, [it.id]: Math.min(MAX_SETS - it.sets, (e[it.id] ?? 0) + 1) }))} />
        ))}
      </View>
    </Screen>
  );
}

function ExerciseAccordion({ it, sets, logs, open, onToggle, onSet, onExtra, busy, workoutId }: {
  it: WorkoutItem; sets: number; logs: SetLog[] | undefined; open: boolean; onToggle: () => void; onExtra: () => void; busy: boolean; workoutId: number;
  onSet: (it: WorkoutItem, n: number, reps: string, kg: string, wasDone: boolean) => void;
}) {
  const t = useTheme();
  const last = useLastSets(open ? it.exerciseId : 0);
  const mine = (logs ?? []).filter((l) => l.workoutItemId === it.id);
  const doneSets = mine.filter((l) => l.done).length;
  const complete = doneSets >= it.sets;
  const [vals, setVals] = useState<Record<number, { kg: string; reps: string }>>({});
  const [menu, setMenu] = useState<number | null>(null);
  const val = (n: number) => {
    const l = mine.find((x) => x.setNumber === n);
    return vals[n] ?? { kg: kgStr(l?.loadKg ?? it.targetLoadKg), reps: l?.reps != null ? String(l.reps) : String(repsNum(it.reps) ?? it.reps) };
  };
  const isDone = (n: number) => mine.some((l) => l.setNumber === n && l.done);
  const nums = Array.from({ length: sets }, (_, k) => k + 1);
  const currentSet = nums.find((n) => !isDone(n)) ?? null;
  const lastFor = (n: number) => last.data?.sets.find((x) => x.setNumber === n) ?? null;
  const pill = { flex: 1, height: 44, borderRadius: 14, backgroundColor: t.surface2, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 4 };
  const input = { minWidth: 36, padding: 0, textAlign: 'right' as const, fontFamily: fonts.display, fontSize: 18, color: t.text };
  const copyDown = (n: number) => setVals((o) => {
    const v = val(n); const next = { ...o };
    nums.filter((k) => k > n && !isDone(k)).forEach((k) => { next[k] = { ...v }; });
    return next;
  });
  return (
    <View style={{ borderRadius: 20, backgroundColor: t.surface, borderWidth: open ? 2 : 1, borderColor: open ? brand.ouroDeep : t.border, overflow: 'hidden' }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${it.name}, ${doneSets} de ${sets} séries`} onPress={onToggle}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingRight: 14 }}>
        <ExerciseThumb url={it.mediaUrl} frames={it.mediaFrames} size={44} radius={12} name={it.name} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T style={{ fontFamily: fonts.bold, fontSize: 15 }} numberOfLines={1}>{it.name}</T>
          <T v="caption" tone="muted">{it.sets} × {it.reps}{open ? ` · descanso ${restLabel(it.restSeconds)}` : ''}</T>
        </View>
        {complete && !open ? (
          <GradientBox style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={15} strokeWidth={3} /></GradientBox>
        ) : <T style={{ fontFamily: fonts.bold, fontSize: 13 }} tone={open ? 'text' : 'muted'}>{doneSets}/{sets}</T>}
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="chev-d" size={18} color={t.muted} /></View>
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: 12, paddingBottom: 14, gap: 8 }}>
          <Row gap={8}>
            <View style={{ width: 36 }} />
            <T v="label" tone="muted" style={{ flex: 1, textAlign: 'center' }}>PESO</T>
            <T v="label" tone="muted" style={{ flex: 1, textAlign: 'center' }}>REPS</T>
            <View style={{ width: 28 }} />
          </Row>
          {nums.map((n) => {
            const ok = isDone(n);
            const cur = n === currentSet;
            const v = val(n);
            const prev = cur ? lastFor(n) : null;
            return (
              <View key={n} style={{ gap: 4 }}>
                <Row gap={8}>
                  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ok, busy }} accessibilityLabel={`Série ${n} feita`} disabled={busy}
                    onPress={() => onSet(it, n, v.reps, v.kg, ok)} hitSlop={6}>
                    {ok ? (
                      <GradientBox style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={18} strokeWidth={3} /></GradientBox>
                    ) : (
                      <View style={{ width: 36, height: 36, borderRadius: 18, borderWidth: cur ? 2 : 1.5, borderColor: cur ? brand.ouroDeep : t.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
                        <T style={{ fontFamily: fonts.bold, fontSize: 14 }} tone={cur ? 'text' : 'muted'}>{n}</T>
                      </View>
                    )}
                  </Pressable>
                  <View style={pill}>
                    <TextInput value={v.kg} onChangeText={(kg) => setVals((o) => ({ ...o, [n]: { ...val(n), kg } }))} keyboardType="decimal-pad" placeholder="—" placeholderTextColor={t.muted}
                      accessibilityLabel={`Peso da série ${n} em quilos`} style={input} editable={!ok} />
                    <T v="caption" tone="muted">kg</T>
                  </View>
                  <View style={pill}>
                    <TextInput value={v.reps} onChangeText={(reps) => setVals((o) => ({ ...o, [n]: { ...val(n), reps } }))} keyboardType="number-pad" placeholder="—" placeholderTextColor={t.muted}
                      accessibilityLabel={`Repetições da série ${n}`} style={input} editable={!ok} />
                    <T v="caption" tone="muted">reps</T>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Opções da série ${n}`} onPress={() => setMenu(n)} hitSlop={8} style={{ width: 28, alignItems: 'center' }}>
                    <Icon name="more" size={20} color={t.muted} />
                  </Pressable>
                </Row>
                {prev?.loadKg != null ? (
                  <T v="caption" tone="muted" style={{ paddingLeft: 44 }}>Última vez: {kgStr(prev.loadKg)} kg{prev.reps ? ` × ${prev.reps}` : ''}</T>
                ) : null}
              </View>
            );
          })}
          {sets < MAX_SETS ? <Button title="Série extra" icon="plus" kind="ghost" size="m" full onPress={onExtra} /> : null}
          <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/exercicio-info/[id]', params: { id: String(it.exerciseId), workoutId: String(workoutId) } })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 6 }}>
            <T style={{ fontFamily: fonts.bold, fontSize: 14 }} tone="brasa">Ver execução</T>
            <Icon name="chev-r" size={14} color={t.brasaText} />
          </Pressable>
        </View>
      ) : null}
      <Sheet visible={menu != null} onClose={() => setMenu(null)} title={menu != null ? `Série ${menu}` : undefined}>
        {menu != null ? (
          <>
            <SheetOption icon="refresh" title="Usar nas próximas séries" sub="Copia peso e repetições para as séries que faltam" onPress={() => { copyDown(menu); setMenu(null); }} />
            {isDone(menu) ? <SheetOption icon="x" title="Desmarcar série" onPress={() => { const v = val(menu); onSet(it, menu, v.reps, v.kg, true); setMenu(null); }} /> : null}
          </>
        ) : null}
      </Sheet>
    </View>
  );
}
