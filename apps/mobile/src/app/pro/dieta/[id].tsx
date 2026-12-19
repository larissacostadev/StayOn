import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useCreateFood, useFoods, useProClient, useSaveDiet } from '@/api/hooks';
import type { DietTargets, Food, MealFood, ProClientDetail } from '@/api/types';
import { Button, IconButton } from '@/components/Button';
import { Field, Stepper } from '@/components/Controls';
import { ErrorState, Loading, Sheet, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Badge, Card, Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type MealDraft = { key: string; id?: number; time: string; name: string; foods: MealFood[] };
let seq = 0;
const fmt = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
const total = (fs: MealFood[]) => fs.reduce((a, f) => ({ kcal: a.kcal + f.kcal * f.qty, p: a.p + f.proteinG * f.qty, c: a.c + f.carbsG * f.qty, f: a.f + f.fatG * f.qty }), { kcal: 0, p: 0, c: 0, f: 0 });
const DEFAULT_MEALS: [string, string][] = [['07:00', 'Café da manhã'], ['10:00', 'Lanche da manhã'], ['13:00', 'Almoço'], ['16:30', 'Lanche da tarde'], ['20:00', 'Jantar']];

export default function Dieta() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const q = useProClient(id);
  if (q.isLoading) return <Screen><TopBar title="Dieta" /><Loading /></Screen>;
  if ((q.isError && !q.data) || !q.data) return <Screen><TopBar title="Dieta" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  return <Editor d={q.data} />;
}

/** Nutritionist: daily targets and the meals, built from the StayOn food list (or foods they register). */
function Editor({ d }: { d: ProClientDetail }) {
  const t = useTheme();
  const toast = useToast();
  const save = useSaveDiet(d.client.id);
  const first = d.client.name.split(' ')[0];
  const [tg, setTg] = useState<DietTargets>(d.diet.targets ?? { kcal: 2000, proteinG: 120, carbsG: 230, fatG: 65, waterMl: 2500, freeMeals: 1, note: '' });
  const [meals, setMeals] = useState<MealDraft[]>(() => {
    const mine = d.diet.meals.filter((m) => !m.byClient);
    return mine.length ? mine.map((m) => ({ key: `m${m.id}`, id: m.id, time: m.time, name: m.name, foods: m.foods })) : DEFAULT_MEALS.map(([time, name]) => ({ key: `n${++seq}`, time, name, foods: [] }));
  });
  const [picking, setPicking] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const sum = useMemo(() => total(meals.flatMap((m) => m.foods)), [meals]);
  const patch = (key: string, p: Partial<MealDraft>) => setMeals((l) => l.map((m) => (m.key === key ? { ...m, ...p } : m)));
  const setFood = (key: string, i: number, qty: number) => setMeals((l) => l.map((m) => (m.key === key ? { ...m, foods: qty <= 0 ? m.foods.filter((_, k) => k !== i) : m.foods.map((f, k) => (k === i ? { ...f, qty } : f)) } : m)));
  const addFood = (f: Food) => {
    if (!picking) return;
    setMeals((l) => l.map((m) => (m.key === picking ? { ...m, foods: [...m.foods, { foodId: f.id, name: f.name, measure: f.measure, grams: f.grams, qty: 1, kcal: f.kcal, proteinG: f.proteinG, carbsG: f.carbsG, fatG: f.fatG }] } : m)));
    toast(`${f.name} adicionado.`);
    setPicking(null);
  };
  const submit = () => {
    const used = meals.filter((m) => m.foods.length);
    if (!used.length) return setErr('Adicione alimentos em pelo menos uma refeição.');
    const bad = used.find((m) => !/^\d{2}:\d{2}$/.test(m.time) || m.name.trim().length < 2);
    if (bad) return setErr('Confira o nome e o horário (HH:MM) de cada refeição.');
    setErr(null);
    save.mutate({ targets: { ...tg, note: tg.note.trim() }, meals: used.map((m) => ({ id: m.id, time: m.time, name: m.name.trim(), foods: m.foods })) }, {
      onSuccess: () => { toast(`Dieta de ${first} salva. ${first} já vê no app.`); router.back(); },
      onError: (e) => setErr(e.message),
    });
  };
  const step = (k: keyof DietTargets, by: number, min: number, max: number) => setTg((o) => ({ ...o, [k]: Math.min(max, Math.max(min, ((o[k] as number | undefined) ?? 1) + by)) }));
  const diff = Math.round(sum.kcal - tg.kcal);

  return (
    <Screen bottom={<Button title="Salvar dieta" icon="check" full loading={save.isPending} onPress={submit} />}>
      <TopBar title={`Dieta de ${first}`} />
      <Card gap={12}>
        <T style={{ fontSize: 17, fontFamily: fonts.bold }}>Metas do dia</T>
        <Row gap={10}>
          <Stepper label="KCAL" value={String(tg.kcal)} onMinus={() => step('kcal', -50, 800, 6000)} onPlus={() => step('kcal', 50, 800, 6000)} />
          <Stepper label="ÁGUA" value={`${fmt(tg.waterMl / 1000)} L`} onMinus={() => step('waterMl', -250, 500, 8000)} onPlus={() => step('waterMl', 250, 500, 8000)} />
        </Row>
        <Row gap={10}>
          <Stepper label="PROTEÍNA" value={`${tg.proteinG} g`} onMinus={() => step('proteinG', -5, 0, 500)} onPlus={() => step('proteinG', 5, 0, 500)} />
          <Stepper label="CARBO" value={`${tg.carbsG} g`} onMinus={() => step('carbsG', -5, 0, 1000)} onPlus={() => step('carbsG', 5, 0, 1000)} />
        </Row>
        <Row gap={10}>
          <Stepper label="GORDURA" value={`${tg.fatG} g`} onMinus={() => step('fatG', -5, 0, 400)} onPlus={() => step('fatG', 5, 0, 400)} />
          <Stepper label="LIVRES/SEMANA" value={String(tg.freeMeals ?? 1)} onMinus={() => step('freeMeals', -1, 0, 7)} onPlus={() => step('freeMeals', 1, 0, 7)} />
        </Row>
        <Field label="Recado para o cliente" value={tg.note} onChangeText={(v) => setTg((o) => ({ ...o, note: v }))} placeholder="Ex.: Semana de treino forte. Não pule o pré-treino." multiline />
      </Card>
      <View style={{ padding: 14, borderRadius: 18, backgroundColor: t.surface2, gap: 4 }}>
        <T style={{ fontSize: 14, fontFamily: fonts.bold }}>Somando as refeições: {Math.round(sum.kcal)} kcal</T>
        <T v="caption" tone="text2">P {Math.round(sum.p)} g · C {Math.round(sum.c)} g · G {Math.round(sum.f)} g · {diff === 0 ? 'na meta' : diff > 0 ? `${diff} kcal acima da meta` : `${-diff} kcal abaixo da meta`}</T>
      </View>
      {meals.map((m) => {
        const s = total(m.foods);
        return (
          <Card key={m.key} gap={12}>
            <Row gap={8}>
              <Field value={m.time} onChangeText={(v) => patch(m.key, { time: v })} placeholder="07:00" containerStyle={{ width: 86 }} accessibilityLabel="Horário" maxLength={5} keyboardType="numbers-and-punctuation" />
              <Field value={m.name} onChangeText={(v) => patch(m.key, { name: v })} placeholder="Nome da refeição" containerStyle={{ flex: 1 }} accessibilityLabel="Nome da refeição" />
              <IconButton name="trash" label={`Remover ${m.name}`} color={t.brasaText} onPress={() => setMeals((l) => l.filter((x) => x.key !== m.key))} />
            </Row>
            {m.foods.map((f, i) => (
              <Row key={`${f.name}${i}`} gap={10} style={{ paddingVertical: 4 }}>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <T style={{ fontSize: 15, fontFamily: fonts.semibold }} numberOfLines={1}>{f.name}</T>
                  <T v="caption" tone="muted" numberOfLines={1}>{f.qty === 1 ? f.measure : `${fmt(f.qty)} × ${f.measure}`}{f.grams ? ` · ${f.grams}` : ''} · {Math.round(f.kcal * f.qty)} kcal</T>
                </View>
                <Row gap={4}>
                  {f.qty <= 0.5 ? <IconButton name="trash" size={34} label={`Tirar ${f.name}`} color={t.brasaText} onPress={() => setFood(m.key, i, 0)} /> : (
                    <Pressable accessibilityRole="button" accessibilityLabel={`Menos ${f.name}`} onPress={() => setFood(m.key, i, f.qty - 0.5)} style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: t.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
                      <T style={{ fontSize: 20, lineHeight: 22, fontFamily: fonts.semibold }}>−</T>
                    </Pressable>
                  )}
                  <T style={{ width: 30, fontSize: 14, fontFamily: fonts.bold }} center>{fmt(f.qty)}</T>
                  <IconButton name="plus" size={34} label={`Mais ${f.name}`} onPress={() => setFood(m.key, i, Math.min(20, f.qty + 0.5))} />
                </Row>
              </Row>
            ))}
            <Pressable accessibilityRole="button" onPress={() => setPicking(m.key)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 16, borderWidth: 1.5, borderColor: t.borderStrong }}>
              <Icon name="search" size={18} color={t.text} /><T style={{ fontSize: 14, fontFamily: fonts.semibold }}>Adicionar alimento</T>
            </Pressable>
            {m.foods.length ? <T v="caption" tone="text2">{Math.round(s.kcal)} kcal · P {Math.round(s.p)} g · C {Math.round(s.c)} g · G {Math.round(s.f)} g</T> : null}
          </Card>
        );
      })}
      <Button title="Adicionar refeição" kind="outline" icon="plus" full onPress={() => setMeals((l) => [...l, { key: `n${++seq}`, time: '', name: '', foods: [] }])} />
      {err ? <T v="bodyS" tone="brasa">{err}</T> : null}
      <Note icon="food">Refeições sem alimentos não são salvas. As que {first} cadastrou por conta própria continuam como estão.</Note>
      <FoodPicker visible={!!picking} onClose={() => setPicking(null)} onPick={addFood} />
    </Screen>
  );
}

/** Search the StayOn food list; register a food that is missing (portion + macros). */
function FoodPicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (f: Food) => void }) {
  const t = useTheme();
  const [q, setQ] = useState('');
  const list = useFoods(q.trim());
  const [form, setForm] = useState(false);
  useEffect(() => { if (!visible) { setForm(false); setQ(''); } }, [visible]);
  return (
    <Sheet visible={visible} onClose={onClose} title={form ? 'Cadastrar alimento' : 'Alimentos'}>
      {form ? <FoodForm name={q.trim()} onDone={(f) => { setForm(false); if (f) onPick(f); }} /> : (
        <View style={{ gap: 12 }}>
          <Field placeholder="Buscar alimento" value={q} onChangeText={setQ} autoCorrect={false} accessibilityLabel="Buscar alimento" right={<View style={{ padding: 10 }}><Icon name="search" size={20} color={t.muted} /></View>} />
          <ScrollView style={{ maxHeight: 400 }} keyboardShouldPersistTaps="handled">
            {list.isLoading ? <Loading /> : list.data?.length ? list.data.map((f) => (
              <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={`Adicionar ${f.name}`} onPress={() => onPick(f)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: t.divider }}>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Row gap={6}><T style={{ fontSize: 15, fontFamily: fonts.semibold, flexShrink: 1 }} numberOfLines={1}>{f.name}</T>{f.mine ? <Badge text="seu" /> : null}</Row>
                  <T v="caption" tone="muted" numberOfLines={1}>{f.measure}{f.grams ? ` (${f.grams})` : ''} · {Math.round(f.kcal)} kcal · P {fmt(f.proteinG)} · C {fmt(f.carbsG)} · G {fmt(f.fatG)}</T>
                </View>
                <Icon name="plus" size={22} color={t.text} />
              </Pressable>
            )) : <T v="bodyS" tone="muted" style={{ paddingVertical: 20 }} center>Não achamos “{q}”. Cadastre abaixo.</T>}
          </ScrollView>
          <Button title="Cadastrar alimento que falta" kind="outline" icon="plus" full onPress={() => setForm(true)} />
        </View>
      )}
    </Sheet>
  );
}

function FoodForm({ name, onDone }: { name: string; onDone: (f?: Food) => void }) {
  const create = useCreateFood();
  const [f, setF] = useState({ name, measure: '', grams: '', kcal: '', p: '', c: '', g: '' });
  const [err, setErr] = useState<string | null>(null);
  const n = (s: string) => Number(s.replace(',', '.'));
  const set = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));
  const submit = () => {
    if (f.name.trim().length < 2) return setErr('Dê um nome ao alimento.');
    if (!f.measure.trim()) return setErr('Diga a porção, por exemplo “1 unidade” ou “2 colheres de sopa”.');
    if (!f.kcal.trim() || Number.isNaN(n(f.kcal))) return setErr('Informe as calorias da porção.');
    if ([f.p, f.c, f.g].some((x) => x.trim() && Number.isNaN(n(x)))) return setErr('Use só números nos macros.');
    create.mutate({ name: f.name.trim(), measure: f.measure.trim(), grams: f.grams.trim(), kcal: n(f.kcal), proteinG: n(f.p || '0'), carbsG: n(f.c || '0'), fatG: n(f.g || '0') }, {
      onSuccess: (food) => onDone(food), onError: (e) => setErr(e.message),
    });
  };
  return (
    <ScrollView style={{ maxHeight: 560 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
      <Field label="Nome" value={f.name} onChangeText={set('name')} placeholder="Ex.: Pão de queijo" />
      <Row gap={10}>
        <Field label="Porção" value={f.measure} onChangeText={set('measure')} placeholder="1 unidade" containerStyle={{ flex: 1.4 }} />
        <Field label="Peso" value={f.grams} onChangeText={set('grams')} placeholder="40 g" containerStyle={{ flex: 1 }} />
      </Row>
      <T v="caption" tone="muted">Valores da porção acima.</T>
      <Row gap={10}>
        <Field label="Kcal" value={f.kcal} onChangeText={set('kcal')} keyboardType="decimal-pad" placeholder="0" containerStyle={{ flex: 1 }} />
        <Field label="Proteína (g)" value={f.p} onChangeText={set('p')} keyboardType="decimal-pad" placeholder="0" containerStyle={{ flex: 1 }} />
      </Row>
      <Row gap={10}>
        <Field label="Carbo (g)" value={f.c} onChangeText={set('c')} keyboardType="decimal-pad" placeholder="0" containerStyle={{ flex: 1 }} />
        <Field label="Gordura (g)" value={f.g} onChangeText={set('g')} keyboardType="decimal-pad" placeholder="0" containerStyle={{ flex: 1 }} />
      </Row>
      {err ? <T v="caption" tone="brasa">{err}</T> : null}
      <Row gap={8}>
        <Button title="Voltar" kind="ghost" onPress={() => onDone()} />
        <Button title="Salvar alimento" icon="check" full loading={create.isPending} onPress={submit} />
      </Row>
    </ScrollView>
  );
}
