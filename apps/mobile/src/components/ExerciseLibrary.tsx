import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { ApiError } from '@/api/client';
import { useDeleteExercise, useExerciseGroups, useExercises, useSaveExercise } from '@/api/hooks';
import type { Exercise } from '@/api/types';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from './Button';
import { Chip, Field } from './Controls';
import { Loading, Sheet, useToast } from './Feedback';
import { ExerciseThumb } from './ExerciseThumb';
import { Icon } from './Icon';
import { Badge, GradientBox, Row } from './Layout';
import { T } from './Text';

/**
 * Exercise library: search, filter by group, pick; create / edit / delete your own exercises.
 * With onPickMany, several exercises are ticked and added together.
 */
export function ExerciseLibrary({ visible, onClose, onPick, onPickMany, inline, added }: {
  visible: boolean; onClose: () => void; onPick: (e: Exercise) => void; onPickMany?: (list: Exercise[]) => void;
  /** Shown in the page, open from the start: each tap adds (or, with `added`, removes) at once. */
  inline?: boolean; added?: (e: Exercise) => boolean;
}) {
  const t = useTheme();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<string | undefined>();
  const list = useExercises(q.trim(), group);
  const groups = useExerciseGroups();
  const del = useDeleteExercise();
  const [form, setForm] = useState<Partial<Exercise> | null>(null);
  const [picked, setPicked] = useState<Exercise[]>([]);
  // A new search or group starts again from the first rows.
  const [limit, setLimit] = useState(30);
  const [shownFor, setShownFor] = useState(`${q}|${group}`);
  if (shownFor !== `${q}|${group}`) { setShownFor(`${q}|${group}`); setLimit(30); }
  // The choice starts empty each time the sheet opens.
  const [wasVisible, setWasVisible] = useState(visible);
  if (wasVisible !== visible) { setWasVisible(visible); if (!visible) setPicked([]); }
  const multi = !inline && !!onPickMany;
  const isPicked = (e: Exercise) => (inline ? !!added?.(e) : picked.some((x) => x.id === e.id));
  const tap = (e: Exercise) => (inline ? onPick(e) : onPickMany ? setPicked((l) => (l.some((x) => x.id === e.id) ? l.filter((x) => x.id !== e.id) : [...l, e])) : onPick(e));

  const remove = (e: Exercise, force = false) => del.mutate({ id: e.id, force }, {
    onSuccess: () => toast('Exercício excluído.'),
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        Alert.alert('Exercício em uso', err.message, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Excluir mesmo assim', style: 'destructive', onPress: () => remove(e, true) }]);
      } else toast(err.message, 'error');
    },
  });
  const confirmRemove = (e: Exercise) => Alert.alert('Excluir exercício?', `"${e.name}" sai da sua biblioteca.`, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Excluir', style: 'destructive', onPress: () => remove(e) }]);

  const rows = inline ? list.data?.slice(0, limit) : list.data;
  const body = (
    <>
      {form ? <ExerciseForm initial={form} groups={groups.data ?? []} onDone={(e) => { setForm(null); if (e && !form.id) onPick(e); }} /> : (
        <View style={{ gap: 12 }}>
          <Field placeholder="Buscar exercício" value={q} onChangeText={setQ} autoCorrect={false} accessibilityLabel="Buscar exercício" right={<View style={{ padding: 10 }}><Icon name="search" size={20} color={t.muted} /></View>} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="Todos" on={!group} onPress={() => setGroup(undefined)} />
            {(groups.data ?? []).map((g) => <Chip key={g} label={g} on={group === g} onPress={() => setGroup(g)} />)}
          </ScrollView>
          <ScrollView style={inline ? undefined : { maxHeight: 380 }} scrollEnabled={!inline} keyboardShouldPersistTaps="handled">
            {list.isLoading ? <Loading /> : rows?.length ? rows.map((e) => (
              <Pressable key={e.id} accessibilityRole={multi || inline ? 'checkbox' : 'button'} accessibilityState={multi || inline ? { checked: isPicked(e) } : undefined}
                accessibilityLabel={isPicked(e) ? (inline ? `Tirar ${e.name} do treino` : `Desmarcar ${e.name}`) : multi ? `Marcar ${e.name}` : `Adicionar ${e.name}`} onPress={() => tap(e)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: t.divider }}>
                <ExerciseThumb url={e.mediaUrl} frames={e.mediaFrames} size={48} name={e.name} />
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Row gap={6}><T style={{ fontFamily: fonts.semibold, fontSize: 15, flexShrink: 1 }} numberOfLines={1}>{e.name}</T>{e.mine ? <Badge text="seu" /> : null}</Row>
                  <T v="caption" tone="muted" numberOfLines={1}>{e.muscleGroup} · {e.equipment}</T>
                </View>
                {e.mine ? (
                  <>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${e.name}`} hitSlop={6} onPress={() => setForm(e)} style={{ padding: 6 }}><Icon name="edit" size={20} color={t.text} /></Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Excluir ${e.name}`} hitSlop={6} onPress={() => confirmRemove(e)} style={{ padding: 6 }}><Icon name="trash" size={20} color={t.brasaText} /></Pressable>
                  </>
                ) : (multi || inline) && isPicked(e) ? (
                  <GradientBox style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={15} strokeWidth={3} /></GradientBox>
                ) : <Icon name="plus" size={22} color={t.text} />}
              </Pressable>
            )) : <T v="bodyS" tone="muted" style={{ paddingVertical: 20 }} center>Nenhum exercício encontrado. Crie o seu abaixo.</T>}
          </ScrollView>
          {inline && list.data && list.data.length > limit ? (
            <Button title={`Mostrar mais (${list.data.length - limit})`} kind="ghost" full onPress={() => setLimit((n) => n + 40)} />
          ) : null}
          {multi && picked.length ? (
            <Button title={picked.length === 1 ? 'Adicionar 1 exercício' : `Adicionar ${picked.length} exercícios`} icon="check" full onPress={() => { onPickMany(picked); setPicked([]); }} />
          ) : null}
          <Button title="Criar meu exercício" kind="outline" icon="plus" full onPress={() => setForm({ name: q.trim() })} />
        </View>
      )}
    </>
  );
  if (inline) return <View style={{ gap: 12 }}>{body}</View>;
  return <Sheet visible={visible} onClose={onClose} title="BIBLIOTECA">{body}</Sheet>;
}

function ExerciseForm({ initial, groups, onDone }: { initial: Partial<Exercise>; groups: string[]; onDone: (e?: Exercise) => void }) {
  const save = useSaveExercise();
  const toast = useToast();
  const [f, setF] = useState({ name: '', muscleGroup: '', equipment: '', instructions: '' });
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { setF({ name: initial.name ?? '', muscleGroup: initial.muscleGroup ?? '', equipment: initial.equipment ?? '', instructions: initial.instructions ?? '' }); }, [initial]);
  const submit = () => {
    if (f.name.trim().length < 2) return setErr('Dê um nome ao exercício.');
    if (f.muscleGroup.trim().length < 2) return setErr('Escolha ou digite o grupo muscular.');
    save.mutate({ id: initial.id, name: f.name.trim(), muscleGroup: f.muscleGroup.trim(), category: f.muscleGroup.trim(), equipment: f.equipment.trim() || 'Nenhum', instructions: f.instructions.trim() }, {
      onSuccess: (e) => { toast(initial.id ? 'Exercício atualizado.' : 'Exercício criado.'); onDone(e); },
      onError: (e) => setErr(e.message),
    });
  };
  return (
    <ScrollView style={{ maxHeight: 560 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
      <Field label="Nome" value={f.name} onChangeText={(v) => setF((o) => ({ ...o, name: v }))} placeholder="Ex.: Agachamento búlgaro" />
      <Field label="Grupo muscular" value={f.muscleGroup} onChangeText={(v) => setF((o) => ({ ...o, muscleGroup: v }))} placeholder="Ex.: Pernas" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {groups.map((g) => <Chip key={g} label={g} on={f.muscleGroup === g} onPress={() => setF((o) => ({ ...o, muscleGroup: g }))} />)}
      </ScrollView>
      <Field label="Equipamento" value={f.equipment} onChangeText={(v) => setF((o) => ({ ...o, equipment: v }))} placeholder="Ex.: Halteres" />
      <Field label="Como fazer" value={f.instructions} onChangeText={(v) => setF((o) => ({ ...o, instructions: v }))} multiline placeholder="Dicas de execução" />
      {err ? <T v="caption" tone="brasa">{err}</T> : null}
      <Row gap={8}>
        <Button title="Voltar" kind="ghost" onPress={() => onDone()} />
        <Button title="Salvar exercício" icon="check" full loading={save.isPending} onPress={submit} />
      </Row>
    </ScrollView>
  );
}
