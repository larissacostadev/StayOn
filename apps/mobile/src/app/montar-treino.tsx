import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { api } from '@/api/client';
import { qk, useDeleteWorkout, usePlan, useSaveWorkout, useWorkout } from '@/api/hooks';
import type { Exercise, SetPlan, Workout } from '@/api/types';
import { useQueryClient } from '@tanstack/react-query';
import { Button, IconButton } from '@/components/Button';
import { Chip, Field, Stepper } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { ExerciseLibrary } from '@/components/ExerciseLibrary';
import { ExerciseThumb } from '@/components/ExerciseThumb';
import { Icon } from '@/components/Icon';
import { Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { restLabel } from '@/lib/workout';
import { brand, fonts } from '@/theme/tokens';
import { MODALITIES } from '@/lib/modalities';
import { useTheme } from '@/theme/ThemeProvider';

/** One row per set: what the person types, kept as text until saving. */
type SetRow = { reps: string; kg: string };
type Draft = { key: string; itemId?: number; exerciseId: number; name: string; mediaUrl: string | null; mediaFrames?: string[]; rows: SetRow[]; restSeconds: number };
const MAX_SETS = 12;
const kgText = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','));
const kgValue = (s: string) => { const n = Number(s.replace(',', '.').trim()); return s.trim() && Number.isFinite(n) && n >= 0 ? Math.min(500, Math.round(n * 10) / 10) : null; };
const toPlan = (rows: SetRow[]): SetPlan => rows.map((r) => ({ reps: r.reps.trim() || '10', loadKg: kgValue(r.kg) }));
/** Older items have only sets × reps (e.g. "12-10-8") and one load: they become one row per set. */
const rowsOf = (i: { sets: number; reps: string; targetLoadKg: number | null; setPlan?: SetPlan | null }): SetRow[] => {
  if (i.setPlan?.length) return i.setPlan.map((p) => ({ reps: p.reps, kg: kgText(p.loadKg) }));
  const parts = i.reps.split('-').map((x) => x.trim()).filter(Boolean);
  const n = Math.max(1, i.sets);
  return Array.from({ length: n }, (_, k) => ({ reps: parts.length === n ? parts[k] : i.reps, kg: kgText(i.targetLoadKg) }));
};
const summary = (rows: SetRow[]) => {
  const reps = rows.map((r) => r.reps.trim() || '10');
  return `${rows.length} ${rows.length === 1 ? 'série' : 'séries'} · ${new Set(reps).size === 1 ? reps[0] : reps.join('-')} reps`;
};
let seq = 0;
const cell = { flex: 1, minWidth: 0, width: 0, height: 44, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, fontFamily: fonts.semibold, fontSize: 16, textAlign: 'center' as const };
/** A copy has the same exercises and sets, as new items of a new workout. */
const copyOf = (w: Workout): Draft[] => (w.items ?? []).map((i) => ({ key: `n${++seq}`, exerciseId: i.exerciseId, name: i.name, mediaUrl: i.mediaUrl, mediaFrames: i.mediaFrames, rows: rowsOf(i), restSeconds: i.restSeconds }));
const copyName = (w: Workout) => `${w.name.replace(/ \(cópia\)$/, "")} (cópia)`.slice(0, 60);
const fromWorkout = (w: Workout): Draft[] => (w.items ?? []).map((i) => ({ key: `i${i.id}`, itemId: i.id, exerciseId: i.exerciseId, name: i.name, mediaUrl: i.mediaUrl, mediaFrames: i.mediaFrames, rows: rowsOf(i), restSeconds: i.restSeconds }));

export default function MontarTreino() {
  const p = useLocalSearchParams<{ id?: string; clientId?: string; from?: string; templateId?: string }>();
  const templateId = Number(p.templateId ?? 0);
  const id = Number(p.id ?? 0);
  const clientId = Number(p.clientId ?? 0);
  // ?from=ID opens a new workout already filled with a copy of that one.
  const fromId = id ? 0 : Number(p.from ?? 0);
  const w = useWorkout(id || fromId);
  const title = id ? 'EDITAR TREINO' : 'NOVO TREINO';
  if ((id || fromId) && w.isLoading) return <Screen><TopBar title={title} /><Loading /></Screen>;
  if ((id || fromId) && (w.isError && !w.data)) return <Screen><TopBar title={title} /><ErrorState error={w.error} onRetry={() => w.refetch()} /></Screen>;
  return <Editor workout={id ? w.data! : null} source={fromId ? w.data ?? null : null} clientId={clientId} templateId={templateId} />;
}

/** Builds a workout for yourself, or, with clientId, a professional prescribes it for a client. */
function Editor({ workout, source, clientId, templateId }: { workout: Workout | null; source: Workout | null; clientId: number; templateId: number }) {
  const t = useTheme();
  const toast = useToast();
  const qc = useQueryClient();
  const saveW = useSaveWorkout();
  const delW = useDeleteWorkout();
  const plan = usePlan();
  const [name, setName] = useState(workout?.name ?? (source ? copyName(source) : ''));
  const [modality, setModality] = useState(workout?.modality ?? source?.modality ?? 'Musculação');
  const [letter, setLetter] = useState(workout?.letter ?? '');
  const [weekday, setWeekday] = useState<number | null>(workout?.weekday ?? null);
  const [items, setItems] = useState<Draft[]>(() => (workout ? fromWorkout(workout) : source ? copyOf(source) : []));
  const [open, setOpen] = useState<string | null>(() => items[0]?.key ?? null);
  const [copying, setCopying] = useState<number | null>(null);
  // Your workouts, to start a new one from a copy. Not when prescribing for a client.
  const bases = !workout && !clientId && !templateId ? (plan.data?.workouts ?? []).filter((x) => x.exerciseCount > 0) : [];
  const startFrom = async (id: number) => {
    setCopying(id);
    try {
      const src = await qc.fetchQuery({ queryKey: qk.workout(id), queryFn: () => api<Workout>(`/workouts/${id}`) });
      const drafts = copyOf(src);
      setItems(drafts); setOpen(drafts[0]?.key ?? null); setModality(src.modality); setErr(null);
      if (!name.trim() || bases.some((b) => name === copyName(b))) setName(copyName(src));
      toast(`${drafts.length} exercícios copiados. Ajuste o que quiser.`);
    } catch (e) { toast((e as Error).message, 'error'); } finally { setCopying(null); }
  };
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const patch = (key: string, p: Partial<Draft>) => setItems((l) => l.map((d) => (d.key === key ? { ...d, ...p } : d)));
  const draftOf = (e: Exercise): Draft => ({ key: `n${++seq}`, exerciseId: e.id, name: e.name, mediaUrl: e.mediaUrl, mediaFrames: e.mediaFrames, rows: Array.from({ length: 3 }, () => ({ reps: '10', kg: '' })), restSeconds: 60 });
  const has = (e: Exercise) => items.some((d) => d.exerciseId === e.id);
  /** A tap in the list adds the exercise at the end, or takes it out if it is already in the workout. */
  const toggle = (e: Exercise) => {
    if (has(e)) { setItems((l) => l.filter((d) => d.exerciseId !== e.id)); toast(`${e.name} saiu do treino.`); return; }
    const d = draftOf(e);
    setItems((l) => [...l, d]);
    setOpen(d.key); setErr(null);
    toast(`${e.name} adicionado.`);
  };
  const setRow = (key: string, n: number, p: Partial<SetRow>) => setItems((l) => l.map((d) => (d.key === key ? { ...d, rows: d.rows.map((r, k) => (k === n ? { ...r, ...p } : r)) } : d)));
  const addRow = (d: Draft) => { if (d.rows.length < MAX_SETS) patch(d.key, { rows: [...d.rows, { ...d.rows[d.rows.length - 1] ?? { reps: '10', kg: '' } }] }); };
  const delRow = (d: Draft, n: number) => { if (d.rows.length > 1) patch(d.key, { rows: d.rows.filter((_, k) => k !== n) }); };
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
      const body = (d: Draft) => ({ restSeconds: d.restSeconds, setPlan: toPlan(d.rows) });
      if (!workout) {
        const created = await saveW.mutateAsync({ name: name.trim(), modality, clientId: clientId || undefined, templateId: templateId || undefined, letter: letter || null, weekday, items: items.map((d) => ({ exerciseId: d.exerciseId, ...body(d) })) });
        if (templateId) {
          await Promise.all([qc.invalidateQueries({ queryKey: ['workoutTemplate', templateId] }), qc.invalidateQueries({ queryKey: ['workoutTemplates'] })]);
          toast('Treino adicionado ao modelo.');
          router.back();
          return;
        }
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
          if (b.restSeconds !== d.restSeconds || JSON.stringify(toPlan(b.rows)) !== JSON.stringify(toPlan(d.rows))) await api(`/workout-items/${d.itemId}`, { method: 'PATCH', json: body(d) });
          ids.push(d.itemId);
        } else {
          const w2 = await api<Workout>(`/workouts/${workout.id}/items`, { method: 'POST', json: { exerciseId: d.exerciseId, ...body(d) } });
          ids.push(w2.items![w2.items!.length - 1].id);
        }
      }
      await api(`/workouts/${workout.id}/reorder`, { method: 'POST', json: { itemIds: ids } });
      await Promise.all([qc.invalidateQueries({ queryKey: qk.workout(workout.id) }), qc.invalidateQueries({ queryKey: qk.plan }), qc.invalidateQueries({ queryKey: ['proClient'] }), qc.invalidateQueries({ queryKey: ['workoutTemplate'] }), qc.invalidateQueries({ queryKey: ['workoutTemplates'] })]);
      toast('Treino atualizado.');
      router.back();
    } catch (e) {
      fail((e as Error).message);
    } finally { setSaving(false); }
  };
  const remove = () => Alert.alert('Excluir treino?', templateId ? 'O treino sai do modelo. Os alunos que já receberam continuam com ele.' : clientId ? 'O treino sai do plano do cliente. Os treinos já feitos continuam no histórico.' : 'O treino sai do seu plano. O histórico de treinos feitos continua salvo.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Excluir', style: 'destructive', onPress: () => delW.mutate(workout!.id, { onSuccess: () => { toast('Treino excluído.'); if (templateId) { qc.invalidateQueries({ queryKey: ['workoutTemplate', templateId] }); qc.invalidateQueries({ queryKey: ['workoutTemplates'] }); router.back(); } else if (clientId) { qc.invalidateQueries({ queryKey: ['proClient', clientId] }); router.back(); } else router.replace('/plano'); }, onError: (e) => toast(e.message, 'error') }) },
  ]);

  return (
    <Screen bottom={<Button title="Salvar treino" icon="check" full loading={saving} onPress={save} />}>
      <TopBar title={templateId ? (workout ? 'Editar treino do modelo' : 'Treino do modelo') : clientId ? (workout ? 'Editar treino' : 'Receitar treino') : workout ? 'EDITAR TREINO' : 'NOVO TREINO'} right={workout ? <IconButton name="trash" label="Excluir treino" color={t.brasaText} onPress={remove} /> : undefined} />
      <Field label="Nome do treino" value={name} onChangeText={setName} placeholder="Treino E · Pernas em casa" />
      <View style={{ gap: 8 }}>
        <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Modalidade</T>
        <Row gap={8} wrap>
          {MODALITIES.map((m) => <Chip key={m.label} label={m.label} icon={m.icon} on={modality === m.label} onPress={() => setModality(m.label)} />)}
        </Row>
      </View>
      {clientId || templateId ? (
        <>
          <View style={{ gap: 8 }}>
            <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Letra do treino</T>
            <Row gap={8} wrap>{['A', 'B', 'C', 'D', 'E', 'F'].map((l) => <Chip key={l} label={l} on={letter === l} onPress={() => setLetter(letter === l ? '' : l)} />)}</Row>
          </View>
          {clientId ? (
          <View style={{ gap: 8 }}>
            <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Dia da semana</T>
            <Row gap={8} wrap>{['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((l, i) => <Chip key={l} label={l} on={weekday === i} onPress={() => setWeekday(weekday === i ? null : i)} />)}</Row>
          </View>
          ) : null}
        </>
      ) : null}
      {bases.length && !items.length ? (
        <View style={{ gap: 8 }}>
          <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Começar de um treino seu</T>
          <Row gap={8} wrap>
            {bases.map((b) => <Chip key={b.id} icon="copy" label={copying === b.id ? 'Copiando…' : b.letter ? `${b.letter} · ${b.name}` : b.name} onPress={() => { if (!copying) startFrom(b.id); }} />)}
          </Row>
          <T v="caption" tone="muted">Copia os exercícios e as séries. O treino original não muda.</T>
        </View>
      ) : null}
      {items.length ? <T v="label" tone="muted" style={{ fontSize: 11 }}>EXERCÍCIOS DO TREINO · {items.length}</T> : null}
      {items.map((d, i) => {
        const isOpen = open === d.key;
        const arrow = (dir: -1 | 1) => {
          const off = dir < 0 ? i === 0 : i === items.length - 1;
          return (
            <Pressable accessibilityRole="button" accessibilityLabel={`${dir < 0 ? 'Subir' : 'Descer'} ${d.name}`} disabled={off} hitSlop={4} onPress={() => move(d.key, dir)}
              style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface2, opacity: off ? 0.35 : 1 }}>
              <Icon name={dir < 0 ? 'chev-u' : 'chev-d'} size={18} color={t.text} />
            </Pressable>
          );
        };
        return (
          <View key={d.key} style={{ gap: 14, padding: isOpen ? 14 : 12, borderRadius: 20, backgroundColor: t.surface, borderWidth: isOpen ? 2 : 1, borderColor: isOpen ? brand.ouroDeep : t.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpen(isOpen ? null : d.key)} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <ExerciseThumb url={d.mediaUrl} frames={d.mediaFrames} size={52} name={d.name} />
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <T style={{ fontFamily: fonts.bold, fontSize: 15 }} numberOfLines={2}>{i + 1}. {d.name}</T>
                  <T v="caption" tone="muted">{summary(d.rows)} · descanso {restLabel(d.restSeconds)}</T>
                </View>
              </Pressable>
              {arrow(-1)}
              {arrow(1)}
            </View>
            {isOpen ? (
              <>
                <View style={{ gap: 8 }}>
                  <Row gap={8}>
                    <T v="label" tone="muted" style={{ fontSize: 11, width: 46 }}>SÉRIE</T>
                    <T v="label" tone="muted" style={{ fontSize: 11, flex: 1 }}>CARGA (KG)</T>
                    <T v="label" tone="muted" style={{ fontSize: 11, flex: 1 }}>REPETIÇÕES</T>
                    <View style={{ width: 34 }} />
                  </Row>
                  {d.rows.map((r, n) => (
                    <Row key={n} gap={8}>
                      <View style={{ width: 46, height: 44, borderRadius: 14, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}>
                        <T style={{ fontFamily: fonts.display, fontSize: 18 }}>{n + 1}</T>
                      </View>
                      <TextInput value={r.kg} onChangeText={(v) => setRow(d.key, n, { kg: v.replace(/[^\d,.]/g, '').slice(0, 5) })} keyboardType="decimal-pad" placeholder="—" placeholderTextColor={t.faint}
                        accessibilityLabel={`Carga da série ${n + 1} em quilos`} style={[cell, { borderColor: t.borderStrong, color: t.text, backgroundColor: t.bg }]} />
                      <TextInput value={r.reps} onChangeText={(v) => setRow(d.key, n, { reps: v.replace(/[^\d-]/g, '').slice(0, 7) })} keyboardType="numbers-and-punctuation" placeholder="10" placeholderTextColor={t.faint}
                        accessibilityLabel={`Repetições da série ${n + 1}`} style={[cell, { borderColor: t.borderStrong, color: t.text, backgroundColor: t.bg }]} />
                      <Pressable accessibilityRole="button" accessibilityLabel={`Tirar a série ${n + 1}`} disabled={d.rows.length < 2} hitSlop={4} onPress={() => delRow(d, n)}
                        style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center', opacity: d.rows.length < 2 ? 0.3 : 1 }}>
                        <Icon name="x" size={18} color={t.muted} />
                      </Pressable>
                    </Row>
                  ))}
                  {d.rows.length < MAX_SETS ? (
                    <Pressable accessibilityRole="button" onPress={() => addRow(d)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.borderStrong }}>
                      <Icon name="plus" size={18} color={t.text} />
                      <T style={{ fontFamily: fonts.semibold, fontSize: 14 }}>Adicionar série</T>
                    </Pressable>
                  ) : null}
                </View>
                <Row gap={10}>
                  <Stepper label="DESCANSO ENTRE SÉRIES" value={restLabel(d.restSeconds)} onMinus={() => patch(d.key, { restSeconds: Math.max(15, d.restSeconds - 15) })} onPlus={() => patch(d.key, { restSeconds: Math.min(300, d.restSeconds + 15) })} />
                </Row>
                <Row gap={8}>
                  <T style={{ fontSize: 12, flex: 1 }} tone="muted">Carga opcional · reps como 10 ou 8-12</T>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remover ${d.name} do treino`} hitSlop={6} onPress={() => setItems((l) => l.filter((x) => x.key !== d.key))} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, padding: 4 }}>
                    <Icon name="trash" size={16} color={t.brasaText} />
                    <T style={{ fontSize: 13, fontFamily: fonts.semibold, color: t.brasaText }}>Remover</T>
                  </Pressable>
                </Row>
              </>
            ) : null}
          </View>
        );
      })}
      {err ? <T v="bodyS" tone="brasa">{err}</T> : null}
      <View style={{ gap: 4, marginTop: 6 }}>
        <T style={{ fontFamily: fonts.bold, fontSize: 17 }}>Escolha os exercícios</T>
        <T v="caption" tone="muted">Toque para pôr no treino. Toque de novo para tirar.</T>
      </View>
      <ExerciseLibrary inline visible onClose={() => {}} onPick={toggle} added={has} />
      <Note icon="users">{clientId || templateId ? 'Não achou um exercício na lista? Toque em “Criar meu exercício” e cadastre o seu.' : 'Treinos que você monta ficam marcados como “por você”. Se contratar um personal, ele pode revisar.'}</Note>
    </Screen>
  );
}
