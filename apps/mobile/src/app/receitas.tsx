import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRecipeSuggestion, useRecipes } from '@/api/hooks';
import type { Recipe } from '@/api/types';
import { IconButton } from '@/components/Button';
import { Chip, Field } from '@/components/Controls';
import { EmptyHero, ErrorState, Loading } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Hero, Row, Screen, TopBar } from '@/components/Layout';
import { FoodTile, MacroLine, PlanTag } from '@/components/Nutrition';
import { T } from '@/components/Text';
import { firstName } from '@/components/Common';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const CATS = ['Todas', 'Café da manhã', 'Pós-treino', 'Doces fit', 'Bebidas'];
const QUICK = [
  { key: 'kcal', label: 'Até 300 kcal', icon: 'drop' as const, ok: (r: Recipe) => r.kcal <= 300 },
  { key: 'prot', label: '+20 g proteína', icon: 'target' as const, ok: (r: Recipe) => r.proteinG >= 20 },
  { key: 'fast', label: 'Até 10 min', icon: 'clock' as const, ok: (r: Recipe) => r.minutes <= 10 },
];
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Recipe catalog: how each one is made, with portion macros. Plan recipes first. */
export default function Receitas() {
  const t = useTheme();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('Todas');
  const [quick, setQuick] = useState<string[]>([]);
  const [favs, setFavs] = useState(false);
  const list = useRecipes(q, cat === 'Todas' ? '' : cat, favs);
  const sug = useRecipeSuggestion();
  const shown = (list.data ?? []).filter((r) => QUICK.every((f) => !quick.includes(f.key) || f.ok(r)));
  const s = sug.data;
  const open = (id: number) => router.push({ pathname: '/receita/[id]', params: { id: String(id) } });
  return (
    <Screen>
      <TopBar title={favs ? 'FAVORITAS' : 'RECEITAS'} right={<IconButton name="heart" label={favs ? 'Mostrar todas as receitas' : 'Mostrar favoritas'} bg={favs ? brand.heroAccent : undefined} onPress={() => setFavs((f) => !f)} />} />
      <Field placeholder="Buscar receita ou ingrediente" value={q} onChangeText={setQ} accessibilityLabel="Buscar receita" returnKeyType="search"
        right={<Icon name="search" size={20} color={t.muted} />} />
      <View style={{ gap: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          {CATS.map((c) => <Chip key={c} label={c} on={cat === c} onPress={() => setCat(c)} />)}
        </ScrollView>
        <Row gap={8} wrap>
          {QUICK.map((f) => <Chip key={f.key} label={f.label} icon={f.icon} on={quick.includes(f.key)} onPress={() => setQuick((o) => (o.includes(f.key) ? o.filter((k) => k !== f.key) : [...o, f.key]))} />)}
        </Row>
      </View>
      {s && !favs && !q && cat === 'Todas' && !quick.length ? (
        <Pressable accessibilityRole="button" onPress={() => open(s.recipe.id)}>
          <Hero pad={16} gap={6}>
            <T v="label" color={brand.heroAccent}>{`Sugestão${s.coach.name ? ` do ${firstName(s.coach.name)}` : ''}${s.coach.proTitle ? ` · ${s.coach.proTitle}` : ''}`}</T>
            <T style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 26, color: brand.creme }}>{`${s.recipe.name} no ${s.meal.toLowerCase().replace(' da manhã', '')}`}</T>
            <T v="bodyS" color={brand.heroMuted}>{s.recipe.kcal} kcal e {s.recipe.proteinG} g de proteína.{s.swapFor ? ` Troca equivalente ao ${lower(s.swapFor)} do seu plano.` : ''}</T>
          </Hero>
        </Pressable>
      ) : null}
      {list.isLoading ? <Loading /> : (list.isError && !list.data) ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : shown.length ? (
        <View style={{ gap: 10 }}>
          {shown.map((r) => (
            <Pressable key={r.id} accessibilityRole="button" accessibilityLabel={`${r.name}, ${r.kcal} quilocalorias por porção${r.inPlan ? ', do seu plano' : ''}`} onPress={() => open(r.id)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, paddingRight: 14, borderRadius: 20, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.85 : 1 })}>
              <FoodTile category={r.category} size={80} photo={r.photoUrl} />
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <T style={{ fontSize: 12, fontFamily: fonts.semibold }} tone="muted">{r.category} · {r.minutes} min</T>
                <T style={{ fontFamily: fonts.bold, fontSize: 16 }}>{r.name}</T>
                <MacroLine m={r} />
                {r.inPlan ? <View style={{ marginTop: 2 }}><PlanTag /></View> : null}
              </View>
              <Icon name="chev-r" size={18} color={t.muted} />
            </Pressable>
          ))}
          <T v="caption" tone="muted" center>Valores por porção, aproximados, calculados pela Tabela TACO.</T>
        </View>
      ) : favs && !q ? <EmptyHero icon="heart" title="NENHUMA FAVORITA" sub="Toque no coração de uma receita para guardar aqui." />
        : <EmptyHero icon="food" title="NENHUMA RECEITA" sub="Nada com esse nome, ingrediente ou filtro. Tente outra busca." />}
    </Screen>
  );
}
