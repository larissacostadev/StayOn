import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';
import { useDeleteDietTemplate, useDietTemplates } from '@/api/hooks';
import type { DietTemplate } from '@/api/types';
import { Button } from '@/components/Button';
import { EmptyHero, ErrorState, Loading, Sheet, SheetOption, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Badge, GradientBox, H2, Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const TONES = (): { colors: readonly [string, string]; fg: string }[] => [
  { colors: brand.ouro, fg: brand.cacauText }, { colors: brand.brasa, fg: '#FFFFFF' }, { colors: brand.cacau, fg: brand.heroAccent }, { colors: brand.damasco, fg: brand.cacauText },
];

function ask(title: string, msg: string, ok: string, run: () => void) {
  if (Platform.OS === 'web') { if (globalThis.confirm?.(`${title}\n\n${msg}`)) run(); return; }
  Alert.alert(title, msg, [{ text: 'Voltar', style: 'cancel' }, { text: ok, style: 'destructive', onPress: run }]);
}

/** Nutritionist's diet templates as cards: the StayOn starting ones and their own. */
export default function ModelosDieta() {
  const q = useDietTemplates();
  const [open, setOpen] = useState<DietTemplate | null>(null);
  const mine = q.data?.filter((t) => t.mine) ?? [];
  const starters = q.data?.filter((t) => t.starter) ?? [];
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}
      bottom={q.data ? <Button title="Novo modelo" icon="plus" full onPress={() => router.push('/pro/modelo-dieta')} /> : undefined}>
      <TopBar title="MODELOS DE DIETA" />
      {q.isLoading ? <Loading /> : q.isError && !q.data ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <T v="bodyS" tone="text2">Monte uma vez, use para vários pacientes. Ao aplicar num paciente, você adapta só para ele, e o modelo continua igual.</T>
          <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.bold }}>{mine.length}</T>}>Seus modelos</H2>
          {mine.length ? <Grid list={mine} onOpen={setOpen} /> : (
            <EmptyHero icon="food" title="Nenhum modelo seu ainda" sub="Crie um do zero ou duplique um modelo do StayOn abaixo." />
          )}
          <H2>Modelos do StayOn</H2>
          <Note icon="food">Pontos de partida montados com a lista de alimentos do StayOn (tabela TACO). Duplique e revise as porções antes de usar.</Note>
          <Grid list={starters} onOpen={setOpen} offset={1} />
        </>
      )}
      {open ? <TemplateSheet t={open} onClose={() => setOpen(null)} /> : null}
    </Screen>
  );
}

function Grid({ list, onOpen, offset = 0 }: { list: DietTemplate[]; onOpen: (t: DietTemplate) => void; offset?: number }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {list.map((tpl, i) => {
        const tones = TONES(); const tone = tones[(i + offset) % tones.length];
        return (
          <Pressable key={tpl.id} accessibilityRole="button" accessibilityLabel={`${tpl.name}, ${tpl.kcal} quilocalorias, ${tpl.mealCount} refeições`} onPress={() => onOpen(tpl)}
            style={({ pressed }) => ({ width: '48.5%', borderRadius: 22, overflow: 'hidden', backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.85 : 1 })}>
            <GradientBox colors={tone.colors} style={{ paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
              <T style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 24, color: tone.fg }}>{tpl.kcal.toLocaleString('pt-BR')}</T>
              <T style={{ fontSize: 12, fontFamily: fonts.bold, color: tone.fg }}>kcal</T>
            </GradientBox>
            <View style={{ padding: 12, paddingBottom: 14, gap: 8 }}>
              <T style={{ fontFamily: fonts.display, fontSize: 19, lineHeight: 21 }} numberOfLines={2}>{tpl.name}</T>
              <Row gap={6}><Icon name="food" size={15} color={t.text2} /><T v="caption" tone="text2">{tpl.mealCount} refeições</T></Row>
              <T v="caption" tone="muted">P {tpl.proteinG} g · C {tpl.carbsG} g · G {tpl.fatG} g</T>
              {tpl.starter ? <Badge text="StayOn" /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function TemplateSheet({ t: tpl, onClose }: { t: DietTemplate; onClose: () => void }) {
  const toast = useToast();
  const del = useDeleteDietTemplate();
  const go = (path: Parameters<typeof router.push>[0]) => { onClose(); router.push(path); };
  const remove = () => ask(`Apagar “${tpl.name}”?`, 'As dietas que você já mandou para pacientes continuam como estão.', 'Apagar',
    () => del.mutate(tpl.id, { onSuccess: () => { onClose(); toast('Modelo apagado.'); }, onError: (e) => toast(e.message, 'error') }));
  return (
    <Sheet visible onClose={onClose} title={tpl.name}>
      <View style={{ gap: 4, marginBottom: 8 }}>
        <T v="bodyS" tone="text2">{tpl.kcal} kcal · {tpl.mealCount} refeições · P {tpl.proteinG} g · C {tpl.carbsG} g · G {tpl.fatG} g</T>
        {tpl.description ? <T v="bodyS" tone="muted">{tpl.description}</T> : null}
        {tpl.meals.map((m) => (
          <T key={`${m.time}${m.name}`} v="caption" tone="text2" numberOfLines={1}><T v="caption" style={{ fontFamily: fonts.bold }}>{m.time} {m.name}:</T> {m.foods.map((f) => f.name).join(', ')}</T>
        ))}
      </View>
      {tpl.mine ? <SheetOption icon="edit" title="Editar modelo" sub="Muda só o modelo, não as dietas já enviadas" onPress={() => go({ pathname: '/pro/modelo-dieta', params: { id: String(tpl.id) } })} /> : null}
      <SheetOption icon="copy" title="Duplicar" sub="Uma cópia para você alterar" onPress={() => go({ pathname: '/pro/modelo-dieta', params: { from: String(tpl.id) } })} />
      <SheetOption icon="users" title="Usar num paciente" sub="Abra o paciente, toque em Dieta e escolha o modelo" onPress={() => go('/pro/clientes')} />
      {tpl.mine ? <SheetOption icon="trash" title="Apagar modelo" onPress={remove} /> : null}
    </Sheet>
  );
}
