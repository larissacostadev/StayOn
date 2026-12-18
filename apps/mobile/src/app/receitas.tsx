import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRecipes } from '@/api/hooks';
import { Chip, Field } from '@/components/Controls';
import { EmptyHero, ErrorState, Loading } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Row, Screen, TopBar } from '@/components/Layout';
import { FoodTile } from '@/components/Nutrition';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const CATS = ['Todas', 'Café da manhã', 'Pós-treino', 'Doces fit', 'Bebidas'];

/** Recipe catalog: how each one is made, with portion macros. */
export default function Receitas() {
  const t = useTheme();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('Todas');
  const list = useRecipes(q, cat === 'Todas' ? '' : cat);
  return (
    <Screen>
      <TopBar title="RECEITAS" />
      <Field placeholder="Buscar receita ou ingrediente" value={q} onChangeText={setQ} accessibilityLabel="Buscar receita" returnKeyType="search" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
        {CATS.map((c) => <Chip key={c} label={c} on={cat === c} onPress={() => setCat(c)} />)}
      </ScrollView>
      {list.isLoading ? <Loading /> : list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : list.data?.length ? (
        <View style={{ gap: 10 }}>
          {list.data.map((r) => (
            <Pressable key={r.id} accessibilityRole="button" accessibilityLabel={`${r.name}, ${r.kcal} quilocalorias por porção`} onPress={() => router.push({ pathname: '/receita/[id]', params: { id: String(r.id) } })}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, paddingRight: 14, borderRadius: 20, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.85 : 1 })}>
              <FoodTile category={r.category} size={80} />
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <T style={{ fontSize: 12, fontFamily: fonts.semibold }} tone="muted">{r.category} · {r.minutes} min</T>
                <T style={{ fontFamily: fonts.bold, fontSize: 16 }}>{r.name}</T>
                <Row gap={8} wrap>
                  <T style={{ fontSize: 12, fontFamily: fonts.bold }}>{r.kcal} kcal</T>
                  <T style={{ fontSize: 12 }} tone="muted">P {r.proteinG} g</T>
                  <T style={{ fontSize: 12 }} tone="muted">C {r.carbsG} g</T>
                  <T style={{ fontSize: 12 }} tone="muted">G {r.fatG} g</T>
                </Row>
              </View>
              <Icon name="chev-r" size={18} color={t.muted} />
            </Pressable>
          ))}
          <T v="caption" tone="muted" center>Valores por porção, aproximados (Tabela TACO).</T>
        </View>
      ) : <EmptyHero icon="food" title="NENHUMA RECEITA" sub="Nada com esse nome ou ingrediente. Tente outra busca." />}
    </Screen>
  );
}
