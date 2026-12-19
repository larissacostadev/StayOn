import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';
import { useDeleteWorkoutTemplate, useSaveWorkoutTemplate, useWorkoutTemplates } from '@/api/hooks';
import type { WorkoutTemplate } from '@/api/types';
import { Button } from '@/components/Button';
import { EmptyHero, ErrorState, Loading, Sheet, SheetOption, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Badge, GradientBox, H2, Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { lettersOf, PickClientSheet, summaryOf } from '@/components/WorkoutTemplates';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const TONES = (): { colors: readonly [string, string]; fg: string }[] => [
  { colors: brand.brasa, fg: '#FFFFFF' }, { colors: brand.ouro, fg: brand.cacauText }, { colors: brand.cacau, fg: brand.heroAccent }, { colors: brand.damasco, fg: brand.cacauText },
];
const copyName = (n: string) => `${n.replace(/ \(cópia\)$/, '')} (cópia)`.slice(0, 60);

function ask(title: string, msg: string, ok: string, run: () => void) {
  if (Platform.OS === 'web') { if (globalThis.confirm?.(`${title}\n\n${msg}`)) run(); return; }
  Alert.alert(title, msg, [{ text: 'Voltar', style: 'cancel' }, { text: ok, style: 'destructive', onPress: run }]);
}

/** Personal trainer's workout templates (A/B/C programs) as cards: their own and the StayOn starting ones. */
export default function ModelosTreino() {
  const q = useWorkoutTemplates();
  const [open, setOpen] = useState<WorkoutTemplate | null>(null);
  const mine = q.data?.mine ?? [];
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}
      bottom={q.data ? <Button title="Novo modelo" icon="plus" full onPress={() => router.push('/pro/modelo-treino/novo')} /> : undefined}>
      <TopBar title="MODELOS DE TREINO" />
      {q.isLoading ? <Loading /> : q.isError && !q.data ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <T v="bodyS" tone="text2">Monte a divisão (A, B, C…) uma vez e use em vários alunos. No aluno, você ajusta cargas e séries só para ele, e o modelo continua igual.</T>
          <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.bold }}>{mine.length}</T>}>Seus modelos</H2>
          {mine.length ? <Grid list={mine} onOpen={setOpen} /> : (
            <EmptyHero icon="dumbbell" title="Nenhum modelo seu ainda" sub="Crie um do zero, duplique um modelo do StayOn abaixo ou salve o plano de um aluno como modelo." />
          )}
          <H2>Modelos do StayOn</H2>
          <Note icon="dumbbell">Pontos de partida com exercícios da lista do StayOn. Duplique para ajustar, ou use direto num aluno.</Note>
          <Grid list={q.data?.starters ?? []} onOpen={setOpen} offset={1} />
        </>
      )}
      {open ? <TemplateSheet tpl={open} onClose={() => setOpen(null)} /> : null}
    </Screen>
  );
}

function Grid({ list, onOpen, offset = 0 }: { list: WorkoutTemplate[]; onOpen: (t: WorkoutTemplate) => void; offset?: number }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {list.map((tpl, i) => {
        const tones = TONES(); const tone = tones[(i + offset) % tones.length];
        return (
          <Pressable key={tpl.id ?? tpl.key} accessibilityRole="button" accessibilityLabel={`${tpl.name}, ${summaryOf(tpl)}`} onPress={() => onOpen(tpl)}
            style={({ pressed }) => ({ width: '48.5%', borderRadius: 22, overflow: 'hidden', backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.85 : 1 })}>
            <GradientBox colors={tone.colors} style={{ paddingHorizontal: 12, paddingVertical: 9 }}>
              <T style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 24, color: tone.fg }} numberOfLines={1}>{tpl.workouts.length ? lettersOf(tpl) : '—'}</T>
            </GradientBox>
            <View style={{ padding: 12, paddingBottom: 14, gap: 8 }}>
              <T style={{ fontFamily: fonts.display, fontSize: 19, lineHeight: 21 }} numberOfLines={2}>{tpl.name}</T>
              <Row gap={6}><Icon name="dumbbell" size={15} color={t.text2} /><T v="caption" tone="text2">{tpl.workouts.length} {tpl.workouts.length === 1 ? 'treino' : 'treinos'}</T></Row>
              {tpl.level ? <T v="caption" tone="muted">{tpl.level}</T> : null}
              {tpl.starter ? <Badge text="StayOn" /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function TemplateSheet({ tpl, onClose }: { tpl: WorkoutTemplate; onClose: () => void }) {
  const toast = useToast();
  const del = useDeleteWorkoutTemplate();
  const save = useSaveWorkoutTemplate();
  const [using, setUsing] = useState(false);
  if (using) return <PickClientSheet tpl={tpl} onClose={onClose} />;
  const duplicate = () => save.mutate({ name: copyName(tpl.name), description: tpl.description, level: tpl.level, fromKey: tpl.key ?? undefined, fromId: tpl.id ?? undefined }, {
    onSuccess: (n) => { onClose(); toast('Cópia criada. Ajuste como quiser.'); router.push(`/pro/modelo-treino/${n.id}`); },
    onError: (e) => toast(e.message, 'error'),
  });
  const remove = () => ask(`Apagar “${tpl.name}”?`, 'Os treinos que você já mandou para alunos continuam como estão.', 'Apagar',
    () => del.mutate(tpl.id!, { onSuccess: () => { onClose(); toast('Modelo apagado.'); }, onError: (e) => toast(e.message, 'error') }));
  return (
    <Sheet visible onClose={onClose} title={tpl.name}>
      <View style={{ gap: 4, marginBottom: 8 }}>
        <T v="bodyS" tone="text2">{summaryOf(tpl)}</T>
        {tpl.description ? <T v="bodyS" tone="muted">{tpl.description}</T> : null}
        {tpl.workouts.map((w, i) => (
          <T key={w.id ?? i} v="caption" tone="text2" numberOfLines={2}><T v="caption" style={{ fontFamily: fonts.bold }}>{w.letter || String.fromCharCode(65 + i)} · {w.name}:</T> {w.exercises.join(', ')}</T>
        ))}
      </View>
      {save.isPending ? <Loading /> : (
        <>
          {tpl.id ? <SheetOption icon="edit" title="Abrir e editar" sub="Muda só o modelo, não os treinos já enviados" onPress={() => { onClose(); router.push(`/pro/modelo-treino/${tpl.id}`); }} /> : null}
          <SheetOption icon="copy" title="Duplicar" sub="Uma cópia para você alterar" onPress={duplicate} />
          <SheetOption icon="users" title="Usar num aluno" sub="Os treinos vão para o plano dele" onPress={() => setUsing(true)} />
          {tpl.id ? <SheetOption icon="trash" title="Apagar modelo" danger onPress={remove} /> : null}
        </>
      )}
    </Sheet>
  );
}
