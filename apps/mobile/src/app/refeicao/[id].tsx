import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useMealOptions } from '@/api/hooks';
import type { MealOption } from '@/api/types';
import { MessagesButton, firstName } from '@/components/Common';
import { ErrorState, Loading } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Hero, Note, Row, Screen, TopBar } from '@/components/Layout';
import { FoodTile, Stepper, TACO_NOTE } from '@/components/Nutrition';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** Step 1 of a meal: pick one of the options the nutritionist allowed. */
export default function RefeicaoEscolher() {
  const t = useTheme();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const q = useMealOptions(id);
  if (q.isLoading) return <Screen><TopBar title="REFEIÇÃO" /><Loading /></Screen>;
  if (q.isError || !q.data) return <Screen><TopBar title="REFEIÇÃO" /><ErrorState error={q.error ?? new Error('Refeição não encontrada.')} onRetry={() => q.refetch()} /></Screen>;
  const { meal, options, coach, done, chosenOptionId } = q.data;
  const open = (o: MealOption, i: number) => router.push({ pathname: '/refeicao-opcao', params: { mealId: String(meal.id), index: String(i) } });
  return (
    <Screen>
      <TopBar title={meal.name.toUpperCase()} right={coach ? <MessagesButton /> : undefined} />
      <Stepper step={0} />
      <Hero pad={16} gap={4}>
        <T v="label" color="#FFC23D">META DESTA REFEIÇÃO · {meal.time.replace(/^0(\d)/, '$1')}</T>
        <T style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: '#FFF3E3' }}>≈ {meal.kcal} KCAL</T>
        <T v="caption" color="#F2D9C2">{meal.proteinG} g de proteína · {meal.carbsG} g de carboidrato · {meal.fatG} g de gordura</T>
      </Hero>
      {done ? (
        <Note icon="check">Você já concluiu esta refeição hoje. Escolher outra opção troca o registro.</Note>
      ) : coach && options.length > 1 ? (
        <Note><T v="bodyS" style={{ fontFamily: fonts.bold }}>{firstName(coach.name)}:</T> separei {options.length} opções equivalentes. Escolha a que combina com o seu dia.</Note>
      ) : null}
      <View style={{ gap: 10 }}>
        <Row>
          <T v="h2" style={{ flex: 1 }}>O que vai ser hoje?</T>
          <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="muted">{options.length} {options.length === 1 ? 'opção' : 'opções do plano'}</T>
        </Row>
        {options.map((o, i) => {
          const chosen = done && o.id === chosenOptionId;
          return (
            <Pressable key={o.id ?? `m${i}`} accessibilityRole="button" accessibilityLabel={`${o.title}, ${o.kcal} quilocalorias, ${o.proteinG} gramas de proteína${chosen ? ', escolhida hoje' : ''}`} onPress={() => open(o, i)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingRight: 14, borderRadius: 20, backgroundColor: t.surface, borderWidth: chosen ? 2 : 1, borderColor: chosen ? '#FFA21A' : t.border, opacity: pressed ? 0.85 : 1 })}>
              <FoodTile category={o.recipeId ? null : 'Café da manhã'} size={72} />
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <T style={{ fontFamily: fonts.bold, fontSize: 16 }}>{o.title}</T>
                <T v="caption" tone="text2" numberOfLines={2}>{o.items}</T>
                <Row gap={8}>
                  <T style={{ fontSize: 12, fontFamily: fonts.bold }}>{o.kcal} kcal</T>
                  <T style={{ fontSize: 12 }} tone="muted">{o.proteinG} g proteína</T>
                </Row>
                <Row gap={6} wrap>
                  {o.isDefault && options.length > 1 ? <Tag text="Padrão do plano" /> : null}
                  {o.recipeId ? <Tag text="Com receita" strong /> : null}
                  {chosen ? <Tag text="Escolhida hoje" strong /> : null}
                </Row>
              </View>
              <Icon name="chev-r" size={20} color={t.muted} />
            </Pressable>
          );
        })}
      </View>
      <T v="caption" tone="muted" center>{coach ? 'Opções e quantidades definidas pelo seu nutricionista. Valores aproximados (Tabela TACO).' : TACO_NOTE}</T>
    </Screen>
  );
}

function Tag({ text, strong }: { text: string; strong?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: strong ? '#FFEFC7' : t.surface2 }}>
      <T style={{ fontSize: 11, fontFamily: fonts.bold, color: strong ? '#8A5A00' : t.text2 }}>{text}</T>
    </View>
  );
}
