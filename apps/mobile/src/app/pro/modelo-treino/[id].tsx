import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSaveWorkoutTemplate, useWorkoutTemplate } from '@/api/hooks';
import type { WorkoutTemplate } from '@/api/types';
import { Button } from '@/components/Button';
import { Chip, Field } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Card, H2, Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { PickClientSheet } from '@/components/WorkoutTemplates';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const LEVELS = ['Iniciante', 'Intermediário', 'Avançado'];

/** One workout template: its name and level, and its workouts (each one built in the workout editor). `novo` creates one. */
export default function ModeloTreino() {
  const raw = useLocalSearchParams<{ id: string }>().id;
  const id = raw === 'novo' ? 0 : Number(raw);
  const q = useWorkoutTemplate(id);
  if (id && q.isLoading) return <Screen><TopBar title="Modelo de treino" /><Loading /></Screen>;
  if (id && !q.data) return <Screen><TopBar title="Modelo de treino" /><ErrorState error={q.error ?? new Error('Modelo não encontrado.')} onRetry={() => q.refetch()} /></Screen>;
  return <Editor key={id} tpl={q.data ?? null} />;
}

function Editor({ tpl }: { tpl: WorkoutTemplate | null }) {
  const t = useTheme();
  const toast = useToast();
  const save = useSaveWorkoutTemplate();
  const [name, setName] = useState(tpl?.name ?? '');
  const [description, setDescription] = useState(tpl?.description ?? '');
  const [level, setLevel] = useState(tpl?.level ?? '');
  const [err, setErr] = useState<string | null>(null);
  const [using, setUsing] = useState(false);
  const changed = !tpl || name !== tpl.name || description !== tpl.description || level !== tpl.level;

  const submit = () => {
    if (name.trim().length < 2) return setErr('Dê um nome ao modelo, por exemplo “ABC hipertrofia”.');
    setErr(null);
    save.mutate({ id: tpl?.id ?? undefined, name: name.trim(), description: description.trim(), level }, {
      onSuccess: (n) => {
        if (tpl) { toast('Modelo salvo.'); return; }
        toast('Modelo criado. Agora adicione os treinos.');
        router.replace(`/pro/modelo-treino/${n.id}`);
      },
      onError: (e) => setErr(e.message),
    });
  };
  const addWorkout = () => router.push(`/montar-treino?templateId=${tpl!.id}`);

  return (
    <Screen bottom={tpl && !changed ? <Button title="Usar num aluno" icon="users" full disabled={!tpl.workouts.length} onPress={() => setUsing(true)} />
      : <Button title={tpl ? 'Salvar alterações' : 'Criar modelo'} icon="check" full loading={save.isPending} onPress={submit} />}>
      <TopBar title={tpl ? 'Modelo de treino' : 'Novo modelo de treino'} />
      <Field label="Nome do modelo" value={name} onChangeText={setName} placeholder="ABC hipertrofia" maxLength={60} />
      <Field label="Descrição (opcional)" value={description} onChangeText={setDescription} placeholder="Para quem é, frequência na semana…" multiline maxLength={300} />
      <View style={{ gap: 8 }}>
        <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Nível</T>
        <Row gap={8} wrap>{LEVELS.map((l) => <Chip key={l} label={l} on={level === l} onPress={() => setLevel(level === l ? '' : l)} />)}</Row>
      </View>
      {err ? <T v="bodyS" tone="brasa">{err}</T> : null}
      {tpl ? (
        <>
          <Card gap={0}>
            <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.bold }}>{tpl.workouts.length}</T>}>Treinos do modelo</H2>
            {tpl.workouts.length ? tpl.workouts.map((w, i) => (
              <Pressable key={w.id ?? i} accessibilityRole="button" accessibilityLabel={`Editar ${w.name}`} onPress={() => router.push(`/montar-treino?id=${w.id}&templateId=${tpl.id}`)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: i === tpl.workouts.length - 1 ? 0 : 1, borderBottomColor: t.divider }}>
                <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}>
                  {w.letter ? <T style={{ fontSize: 18, fontFamily: fonts.bold }}>{w.letter}</T> : <Icon name="dumbbell" size={20} color={t.text} />}
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <T style={{ fontSize: 15, fontFamily: fonts.semibold }} numberOfLines={1}>{w.name}</T>
                  <T v="caption" tone="muted" numberOfLines={1}>{w.modality} · {w.exerciseCount} exercícios · {w.setCount} séries</T>
                </View>
                <Icon name="edit" size={20} color={t.muted} />
              </Pressable>
            )) : <T v="bodyS" tone="muted" style={{ paddingVertical: 12 }}>Nenhum treino ainda. Adicione o treino A, depois o B…</T>}
          </Card>
          <Pressable accessibilityRole="button" onPress={addWorkout} style={{ height: 56, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: brand.brasaSolid }}>
            <Icon name="plus" size={20} color={t.brasaText} /><T style={{ fontSize: 15, fontFamily: fonts.bold }} tone="brasa">Adicionar treino</T>
          </Pressable>
          <Note icon="shield">Mudar o modelo não mexe nos treinos que os alunos já receberam.</Note>
        </>
      ) : <Note icon="dumbbell">Depois de criar, você adiciona os treinos (A, B, C…) com os exercícios da lista do StayOn.</Note>}
      {using && tpl ? <PickClientSheet tpl={tpl} onClose={() => setUsing(false)} /> : null}
    </Screen>
  );
}
