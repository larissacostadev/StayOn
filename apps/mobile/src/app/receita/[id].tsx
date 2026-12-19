import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useCompleteMeal, useFavoriteRecipe, useNutrition, useRecipe } from '@/api/hooks';
import { Button, IconButton } from '@/components/Button';
import { firstName } from '@/components/Common';
import { CheckCircle } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { Card, H2, Hero, Note, Row, Screen, TopBar } from '@/components/Layout';
import { FoodTile, PlanTag, StepList, TACO_NOTE } from '@/components/Nutrition';
import { Ring } from '@/components/Ring';
import { T } from '@/components/Text';
import { num } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const portionLabel = (p: number) => `${num(p, p % 1 ? 1 : 0)} ${p > 1 ? 'porções' : 'porção'}`;

/** Recipe page: portion macros (scaled by the portion stepper), ingredients to tick off, steps, and finishing the plan meal it belongs to. */
export default function Receita() {
  const t = useTheme();
  const toast = useToast();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const q = useRecipe(id);
  const day = useNutrition();
  const fav = useFavoriteRecipe(id);
  const complete = useCompleteMeal();
  const [portions, setPortions] = useState(1);
  const [got, setGot] = useState<number[]>([]);
  if (q.isLoading) return <Screen><TopBar title="RECEITA" /><Loading /></Screen>;
  if ((q.isError && !q.data) || !q.data) return <Screen><TopBar title="RECEITA" /><ErrorState error={q.error ?? new Error('Receita não encontrada.')} onRetry={() => q.refetch()} /></Screen>;
  const r = q.data;
  const k = portions;
  const tags: [IconName, string][] = [['clock', `${r.minutes} min`], ['target', r.difficulty], ['food', r.category]];
  const dayKcal = day.data?.target?.kcal ?? 0;
  const macros = [
    { name: 'Proteína', v: r.proteinG * k, color: brand.heroAccent },
    { name: 'Carboidrato', v: r.carbsG * k, color: brand.sunrise },
    { name: 'Gordura', v: r.fatG * k, color: brand.accent },
  ];
  const maxM = Math.max(...macros.map((m) => m.v), 1);
  const grams = Number((r.portion.match(/≈\s*(\d+)\s*g/) ?? [])[1] ?? 0);
  const meal = r.planMeal;
  const isFav = fav.isPending ? !!fav.variables : !!r.favorite;
  const finish = () => {
    if (!meal) return;
    complete.mutate({ id: meal.id, done: true, optionId: meal.optionId }, {
      onSuccess: () => router.replace({ pathname: '/refeicao-concluida', params: { mealId: String(meal.id), index: String(Math.max(0, meal.optionIndex)) } }),
      onError: (e) => toast(e.message, 'error'),
    });
  };
  return (
    <Screen bottom={meal ? (
      <View style={{ gap: 8 }}>
        <Button title={`Concluir ${meal.name.toLowerCase()}`} icon="check" full loading={complete.isPending} onPress={finish} />
        <Button title="Trocar opção" kind="ghost" size="m" full onPress={() => router.push({ pathname: '/refeicao/[id]', params: { id: String(meal.id) } })} />
      </View>
    ) : undefined}>
      <TopBar title={r.name} right={
        <IconButton name="heart" label={isFav ? 'Tirar das favoritas' : 'Guardar nas favoritas'} bg={isFav ? brand.heroAccent : undefined}
          onPress={() => fav.mutate(!isFav, { onError: (e) => toast(e.message, 'error') })} />
      } />
      <View>
        <FoodTile category={r.category} height={220} radius={24} photo={r.photoUrl} />
        {r.inPlan ? <View style={{ position: 'absolute', top: 12, left: 12 }}><PlanTag author={r.planAuthor} /></View> : null}
      </View>
      <Row gap={8} wrap>
        {tags.map(([i, l]) => (
          <Row key={l} gap={5} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: t.borderStrong }}>
            <Icon name={i} size={15} color={t.text} /><T style={{ fontSize: 13, fontFamily: fonts.semibold }}>{l}</T>
          </Row>
        ))}
      </Row>
      <Hero pad={16} gap={12}>
        <Row>
          <T v="label" color={brand.heroAccent} style={{ flex: 1 }}>POR PORÇÃO</T>
          <Row gap={0} style={{ borderRadius: 999, backgroundColor: brand.cacauLine }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Menos meia porção" disabled={k <= 0.5} onPress={() => setPortions((p) => Math.max(0.5, p - 0.5))}
              style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.cacauLine, opacity: k <= 0.5 ? 0.5 : 1 }}>
              <T style={{ color: brand.creme, fontFamily: fonts.bold, fontSize: 16 }}>−</T>
            </Pressable>
            <T style={{ minWidth: 84, textAlign: 'center', color: brand.creme, fontFamily: fonts.semibold, fontSize: 13 }}>{portionLabel(k)}</T>
            <Pressable accessibilityRole="button" accessibilityLabel="Mais meia porção" disabled={k >= 4} onPress={() => setPortions((p) => Math.min(4, p + 0.5))}
              style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.heroAccent }}>
              <T style={{ color: brand.cacauText, fontFamily: fonts.bold, fontSize: 16 }}>+</T>
            </Pressable>
          </Row>
        </Row>
        <Row gap={16}>
          <Ring size={92} frac={dayKcal ? (r.kcal * k) / dayKcal : 0} stroke={12} track={brand.cacauLine} label={`${Math.round(r.kcal * k)} quilocalorias`}>
            <T style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 26, color: brand.creme }}>{Math.round(r.kcal * k)}</T>
            <T style={{ fontSize: 10, color: brand.heroMuted }}>kcal</T>
          </Ring>
          <View style={{ flex: 1, gap: 8 }}>
            {macros.map((m) => (
              <View key={m.name} style={{ gap: 4 }}>
                <Row>
                  <T style={{ flex: 1, fontSize: 12, fontFamily: fonts.semibold, color: brand.heroMuted }}>{m.name}</T>
                  <T style={{ fontSize: 12, fontFamily: fonts.bold, color: brand.creme }}>{Math.round(m.v)} g</T>
                </Row>
                <View style={{ height: 6, borderRadius: 999, backgroundColor: brand.cacauLine, overflow: 'hidden' }}>
                  <View style={{ width: `${(m.v / maxM) * 100}%`, height: '100%', borderRadius: 999, backgroundColor: m.color }} />
                </View>
              </View>
            ))}
          </View>
        </Row>
        <T v="caption" color={brand.heroMuted}>
          {[dayKcal ? `${Math.round(((r.kcal * k) / dayKcal) * 100)}% das suas ${num(dayKcal)} kcal do dia` : null, grams ? `peso final ≈ ${Math.round(grams * k)} g` : r.portion || null].filter(Boolean).join(' · ')}
        </T>
      </Hero>
      <Card gap={4}>
        <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="muted">{r.ingredients.length} itens</T>}>Ingredientes</H2>
        {r.ingredients.map((i, n) => {
          const on = got.includes(n);
          return (
            <Pressable key={`${i.name}${n}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${i.name}, ${i.measure}`}
              onPress={() => setGot((g) => (on ? g.filter((x) => x !== n) : [...g, n]))}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderTopWidth: n ? 1 : 0, borderTopColor: t.divider }}>
              <CheckCircle on={on} size={24} />
              <View style={{ flex: 1, gap: 2 }}>
                <T style={{ fontFamily: fonts.semibold, fontSize: 15, textDecorationLine: on ? 'line-through' : 'none' }}>{i.name}</T>
                <T v="caption" tone="muted">{i.measure}</T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <T style={{ fontFamily: fonts.bold, fontSize: 15 }}>{scaleGrams(i.grams, k)}</T>
                <T v="caption" tone="muted">{Math.round(i.kcal * k)} kcal</T>
              </View>
            </Pressable>
          );
        })}
        <T v="caption" tone="muted" style={{ paddingTop: 6 }}>Marque os ingredientes conforme separa.</T>
      </Card>
      <Card gap={8}>
        <H2>Modo de preparo</H2>
        <StepList steps={r.steps} />
      </Card>
      {r.tip ? (
        <Note>{r.planAuthor ? <T v="bodyS" style={{ fontFamily: fonts.bold }}>{firstName(r.planAuthor)}: </T> : null}{r.tip}</Note>
      ) : null}
      <View><T v="caption" tone="muted" center>{TACO_NOTE}</T></View>
    </Screen>
  );
}

/** "30 g" × 1.5 → "45 g"; non-numeric amounts ("—", "a gosto") stay as they are. */
function scaleGrams(g: string, k: number) {
  const m = g.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!m || k === 1) return g;
  return `${num(Number(m[1].replace(',', '.')) * k, 0)} ${m[2]}`.trim();
}
