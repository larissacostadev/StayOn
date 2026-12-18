import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useRecipe } from '@/api/hooks';
import { ErrorState, Loading } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { Card, H2, Note, Row, Screen, TopBar } from '@/components/Layout';
import { FoodTile, IngredientList, MacroTiles, StepList, TACO_NOTE } from '@/components/Nutrition';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export default function Receita() {
  const t = useTheme();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const q = useRecipe(id);
  if (q.isLoading) return <Screen><TopBar title="RECEITA" /><Loading /></Screen>;
  if (q.isError || !q.data) return <Screen><TopBar title="RECEITA" /><ErrorState error={q.error ?? new Error('Receita não encontrada.')} onRetry={() => q.refetch()} /></Screen>;
  const r = q.data;
  const tags: [IconName, string][] = [['clock', `${r.minutes} min`], ['target', r.difficulty], ['food', r.category]];
  return (
    <Screen>
      <TopBar title={r.name.toUpperCase()} />
      <FoodTile category={r.category} height={200} radius={24} />
      <Row gap={8} wrap>
        {tags.map(([i, l]) => (
          <Row key={l} gap={5} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: t.borderStrong }}>
            <Icon name={i} size={15} color={t.text} /><T style={{ fontSize: 13, fontFamily: fonts.semibold }}>{l}</T>
          </Row>
        ))}
      </Row>
      <Card gap={12}>
        <Row><T v="label" tone="muted" style={{ flex: 1 }}>POR PORÇÃO</T><T v="caption" tone="muted">{r.portion}</T></Row>
        <MacroTiles m={r} />
      </Card>
      <Card gap={4}>
        <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="muted">{r.ingredients.length} itens</T>}>Ingredientes</H2>
        <IngredientList items={r.ingredients} />
      </Card>
      <Card gap={8}>
        <H2>Modo de preparo</H2>
        <StepList steps={r.steps} />
      </Card>
      {r.tip ? <Note>{r.tip}</Note> : null}
      <View><T v="caption" tone="muted" center>{TACO_NOTE}</T></View>
    </Screen>
  );
}
