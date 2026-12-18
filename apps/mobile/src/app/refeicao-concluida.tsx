import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useCompleteMeal, useMealOptions, useNutrition } from '@/api/hooks';
import { Button } from '@/components/Button';
import { useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Card, GradientBox, H2, Hero, Row, Screen } from '@/components/Layout';
import { Stepper } from '@/components/Nutrition';
import { T } from '@/components/Text';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** Step 3: meal done, with what it added to the day and what comes next. */
export default function RefeicaoConcluida() {
  const t = useTheme();
  const toast = useToast();
  const p = useLocalSearchParams<{ mealId: string; index: string }>();
  const mealId = Number(p.mealId);
  const q = useMealOptions(mealId);
  const day = useNutrition();
  const undo = useCompleteMeal();
  const o = q.data?.options[Number(p.index)];
  const meals = day.data?.meals ?? [];
  const doneCount = meals.filter((m) => m.done).length;
  const next = meals.find((m) => !m.done);
  const back = () => router.dismissTo({ pathname: '/(tabs)/plano', params: { tab: 'dieta' } });
  return (
    <Screen bottom={
      <View style={{ gap: 8 }}>
        <Button title="Voltar para a dieta" full onPress={back} />
        <Button title="Desfazer" kind="ghost" size="m" full loading={undo.isPending}
          onPress={() => undo.mutate({ id: mealId, done: false }, { onSuccess: () => router.back(), onError: (e) => toast(e.message, 'error') })} />
      </View>
    }>
      <Stepper step={2} />
      <Hero pad={24} gap={12} style={{ alignItems: 'center' }}>
        <GradientBox style={{ width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={44} strokeWidth={3} /></GradientBox>
        <T style={{ fontFamily: fonts.display, fontSize: 32, lineHeight: 34, color: '#FFF3E3', textAlign: 'center' }}>{`${q.data?.meal.name ?? 'Refeição'} concluído`.toUpperCase()}</T>
        {o ? <T v="bodyS" color="#F2D9C2" center>{o.title}</T> : null}
        {o ? (
          <Row gap={8}>
            {[[`+${o.kcal}`, 'kcal'], [`+${o.proteinG} g`, 'proteína'], [`${doneCount}/${meals.length || '—'}`, 'refeições']].map(([v, l]) => (
              <View key={l} style={{ alignItems: 'center', gap: 2, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: brand.cacauLine }}>
                <T style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 24, color: '#FFC23D' }}>{v}</T>
                <T style={{ fontSize: 11, color: '#F2D9C2' }}>{l}</T>
              </View>
            ))}
          </Row>
        ) : null}
      </Hero>
      {meals.length ? (
        <Card gap={10}>
          <H2>Seu dia</H2>
          {meals.map((m) => (
            <Row key={m.id} gap={12} style={{ minHeight: 44 }}>
              <T style={{ width: 48, fontFamily: fonts.display, fontSize: 17 }} tone="muted">{m.time.replace(/^0/, '')}</T>
              <View style={{ flex: 1, gap: 1 }}>
                <T style={{ fontFamily: fonts.semibold, fontSize: 15 }}>{m.name}</T>
                <T v="caption" tone="muted" numberOfLines={1}>{m.done ? (m.chosenTitle ?? m.items) : `${m.optionsCount ?? 1} ${(m.optionsCount ?? 1) === 1 ? 'opção' : 'opções'} no plano`}</T>
              </View>
              {m.done ? (
                <GradientBox style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={15} strokeWidth={3} /></GradientBox>
              ) : m.id === next?.id ? (
                <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: t.text }}><T style={{ fontSize: 11, fontFamily: fonts.bold, color: t.bg }}>PRÓXIMA</T></View>
              ) : <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: t.borderStrong }} />}
            </Row>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
