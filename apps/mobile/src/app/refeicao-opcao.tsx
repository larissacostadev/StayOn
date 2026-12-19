import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useCompleteMeal, useMealOptions } from '@/api/hooks';
import { Button } from '@/components/Button';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Card, Screen, TopBar } from '@/components/Layout';
import { Accordion, FoodTile, IngredientList, MacroTiles, NoteText, Stepper, StepList } from '@/components/Nutrition';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';

/** Step 2: the chosen option, with ingredients and preparation folded away so finishing is one tap. */
export default function RefeicaoOpcao() {
  const toast = useToast();
  const p = useLocalSearchParams<{ mealId: string; index: string }>();
  const mealId = Number(p.mealId);
  const q = useMealOptions(mealId);
  const complete = useCompleteMeal();
  if (q.isLoading) return <Screen><TopBar title="REFEIÇÃO" /><Loading /></Screen>;
  const o = q.data?.options[Number(p.index)];
  if ((q.isError && !q.data) || !q.data || !o) return <Screen><TopBar title="REFEIÇÃO" /><ErrorState error={q.error ?? new Error('Opção não encontrada.')} onRetry={() => q.refetch()} /></Screen>;
  const { meal } = q.data;
  const finish = () => complete.mutate({ id: meal.id, done: true, optionId: o.id }, {
    onSuccess: () => router.replace({ pathname: '/refeicao-concluida', params: { mealId: String(meal.id), index: p.index } }),
    onError: (e) => toast(e.message, 'error'),
  });
  return (
    <Screen bottom={
      <View style={{ gap: 6 }}>
        <Button title={`Concluir ${meal.name.toLowerCase()}`} icon="check" full loading={complete.isPending} onPress={finish} />
        <T v="caption" tone="muted" center>Não precisa abrir a receita para concluir.</T>
      </View>
    }>
      <TopBar title={meal.name} />
      <Stepper step={1} />
      <Card pad={10} gap={12}>
        <FoodTile category={o.recipeId ? null : 'Café da manhã'} height={190} radius={18} photo={o.photoUrl} />
        <View style={{ paddingHorizontal: 6, gap: 4 }}>
          <T v="label" tone="muted">SUA ESCOLHA · DO SEU PLANO</T>
          <T style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 30 }}>{o.title}</T>
          <T v="bodyS" tone="text2">{o.items}{o.minutes ? ` · ${o.minutes} min` : ''}</T>
        </View>
        <View style={{ paddingHorizontal: 6, paddingBottom: 6 }}><MacroTiles m={o} /></View>
      </Card>
      {o.note ? (
        <Accordion icon="comment" title={q.data.coach ? `Observação de ${q.data.coach.name.split(' ')[0]}` : 'Observação'} sub="Opção de preparo" initiallyOpen><NoteText text={o.note} /></Accordion>
      ) : null}
      {o.ingredients.length ? (
        <Accordion icon="food" title="Ingredientes" sub={`${o.ingredients.length} itens · com quantidades${o.ingredients.some((i) => i.alt) ? ' e trocas' : ''}`} initiallyOpen={o.ingredients.some((i) => i.alt)}><IngredientList items={o.ingredients} /></Accordion>
      ) : null}
      {o.steps.length ? (
        <Accordion icon="clock" title="Modo de preparo" sub={`${o.steps.length} passos${o.minutes ? ` · ${o.minutes} min` : ''}`}><StepList steps={o.steps} /></Accordion>
      ) : null}
      <Pressable accessibilityRole="link" onPress={() => router.back()} style={{ alignSelf: 'center', padding: 8 }}>
        <T style={{ fontFamily: fonts.bold, fontSize: 14 }} tone="brasa">Trocar por outra opção</T>
      </Pressable>
    </Screen>
  );
}
