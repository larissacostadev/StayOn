import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useState } from 'react';
import { useCompleteMeal, useMealOptions } from '@/api/hooks';
import type { MealOption } from '@/api/types';
import { MessagesButton, firstName } from '@/components/Common';
import { Button } from '@/components/Button';
import { Field } from '@/components/Controls';
import { ErrorState, Loading, Sheet, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Hero, Note, Row, Screen, TopBar } from '@/components/Layout';
import { Accordion, FoodTile, NoteText, Stepper, TACO_NOTE } from '@/components/Nutrition';
import { T } from '@/components/Text';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** Step 1 of a meal: pick one of the options the nutritionist allowed. */
export default function RefeicaoEscolher() {
  const t = useTheme();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const q = useMealOptions(id);
  const toast = useToast();
  const complete = useCompleteMeal();
  const [freeOpen, setFreeOpen] = useState(false);
  const [freeNote, setFreeNote] = useState('');
  if (q.isLoading) return <Screen><TopBar title="REFEIÇÃO" /><Loading /></Screen>;
  if ((q.isError && !q.data) || !q.data) return <Screen><TopBar title="REFEIÇÃO" /><ErrorState error={q.error ?? new Error('Refeição não encontrada.')} onRetry={() => q.refetch()} /></Screen>;
  const { meal, options, coach, done, chosenOptionId, free, freeNote: savedNote, freeWeek } = q.data;
  const fw = freeWeek ?? { used: 0, allowed: 1 };
  const over = !free && fw.used >= fw.allowed;
  const logFree = () => complete.mutate({ id: meal.id, done: true, free: true, freeNote: freeNote.trim() || null }, {
    onSuccess: () => { setFreeOpen(false); toast(`${meal.name} marcado como refeição livre. Aproveite!`); router.back(); },
    onError: (e) => toast(e.message, 'error'),
  });
  const open = (o: MealOption, i: number) => router.push({ pathname: '/refeicao-opcao', params: { mealId: String(meal.id), index: String(i) } });
  return (
    <Screen>
      <TopBar title={meal.name} right={coach ? <MessagesButton /> : undefined} />
      <Stepper step={0} />
      <Hero pad={16} gap={4}>
        <T v="label" color={brand.heroAccent}>META DESTA REFEIÇÃO · {meal.time.replace(/^0(\d)/, '$1')}</T>
        <T style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: brand.creme }}>≈ {meal.kcal} KCAL</T>
        <T v="caption" color={brand.heroMuted}>{meal.proteinG} g de proteína · {meal.carbsG} g de carboidrato · {meal.fatG} g de gordura</T>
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
          const chosen = done && !free && o.id === chosenOptionId;
          return (
            <Pressable key={o.id ?? `m${i}`} accessibilityRole="button" accessibilityLabel={`${o.title}, ${o.kcal} quilocalorias, ${o.proteinG} gramas de proteína${chosen ? ', escolhida hoje' : ''}`} onPress={() => open(o, i)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingRight: 14, borderRadius: 20, backgroundColor: t.surface, borderWidth: chosen ? 2 : 1, borderColor: chosen ? brand.accent : t.border, opacity: pressed ? 0.85 : 1 })}>
              <FoodTile category={o.recipeId ? null : 'Café da manhã'} size={72} photo={o.photoUrl} />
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
      {meal.note ? (
        <Accordion icon="comment" title={coach ? `Orientações de ${firstName(coach.name)}` : 'Orientações'} sub="Vale para todas as opções desta refeição"><NoteText text={meal.note} /></Accordion>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel={`Refeição livre. ${fw.used} de ${fw.allowed} usadas nesta semana`} onPress={() => { setFreeNote(savedNote ?? ''); setFreeOpen(true); }}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: t.surface, borderWidth: free ? 2 : 1, borderStyle: free ? 'solid' : 'dashed', borderColor: free ? brand.sunrise : t.border, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: brand.peach, alignItems: 'center', justifyContent: 'center' }}><Icon name="spark" size={24} color={brand.sunrise} /></View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T style={{ fontFamily: fonts.bold, fontSize: 16 }}>Refeição livre</T>
          <T v="caption" tone="text2" numberOfLines={2}>{free ? `Registrada hoje${savedNote ? `: ${savedNote}` : ''}` : 'Comeu algo fora do plano? Registre sem culpa.'}</T>
          <T style={{ fontSize: 12, fontFamily: fonts.bold, color: over ? t.brasaText : t.muted }}>{`${fw.used} de ${fw.allowed} ${fw.allowed === 1 ? 'livre' : 'livres'} nesta semana`}</T>
        </View>
        <Icon name="chev-r" size={20} color={t.muted} />
      </Pressable>
      <Sheet visible={freeOpen} onClose={() => setFreeOpen(false)} title="Refeição livre">
        <View style={{ gap: 14 }}>
          <T v="bodyS" tone="text2">{over ? `Você já usou ${fw.used} de ${fw.allowed} refeições livres nesta semana. Dá para registrar mesmo assim: ${coach ? firstName(coach.name) : 'seu nutricionista'} vai ver.` : `Ela não conta nas metas do dia${coach ? ` e ${firstName(coach.name)} vê no acompanhamento` : ''}.`}</T>
          <Field label="O que você comeu? (opcional)" value={freeNote} onChangeText={setFreeNote} placeholder="Ex.: pizza com os amigos" />
          <Button title="Registrar refeição livre" icon="spark" full loading={complete.isPending} onPress={logFree} />
        </View>
      </Sheet>
      <T v="caption" tone="muted" center>{coach ? 'Opções e quantidades definidas pelo seu nutricionista. Valores aproximados (Tabela TACO).' : TACO_NOTE}</T>
    </Screen>
  );
}

function Tag({ text, strong }: { text: string; strong?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: strong ? brand.peach : t.surface2 }}>
      <T style={{ fontSize: 11, fontFamily: fonts.bold, color: strong ? brand.okText : t.text2 }}>{text}</T>
    </View>
  );
}
