import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useConsultations, useDeleteMeal, useNutrition, usePlan, useRecipes, useSaveMeal, useWater, useWorkout } from '@/api/hooks';
import type { NutritionDay, UserCard, Workout } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { BookConsultationRow, ConsultationCard } from '@/components/Consult';
import { AskOnBanner, CoachNote, MessagesButton, OptionRow, ProCard, WEEKDAYS, firstName, useMessageTo } from '@/components/Common';
import { Field, Segmented } from '@/components/Controls';
import { EmptyHero, ErrorState, Loading, Sheet, SheetOption, useToast } from '@/components/Feedback';
import { ExerciseThumb } from '@/components/ExerciseThumb';
import { Icon } from '@/components/Icon';
import { Card, GradientBox, H2, Hero, LinkMore, Row, Screen, TopBar } from '@/components/Layout';
import { FoodTile, MacroLine, PlanTag } from '@/components/Nutrition';
import { Ring } from '@/components/Ring';
import { T } from '@/components/Text';
import { num } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type Tab = 'treinos' | 'dieta';

export default function PlanoScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === 'dieta' ? 'dieta' : 'treinos');
  useEffect(() => { if (params.tab === 'dieta' || params.tab === 'treinos') setTab(params.tab); }, [params.tab]);
  const plan = usePlan();
  const diet = useNutrition();
  return (
    <Screen refreshing={plan.isRefetching || diet.isRefetching} onRefresh={() => { plan.refetch(); diet.refetch(); }}>
      <TopBar title="MEU PLANO" back={false} right={<MessagesButton />} />
      <Segmented items={[{ key: 'treinos', label: 'Treinos' }, { key: 'dieta', label: 'Dieta' }]} value={tab} onChange={setTab} />
      {tab === 'treinos' ? <Treinos q={plan} /> : <Dieta q={diet} />}
    </Screen>
  );
}

// ================================================================== TREINOS
function Treinos({ q }: { q: ReturnType<typeof usePlan> }) {
  if (q.isLoading) return <Loading />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const plan = q.data!;
  if (!plan.workouts.length) return <PlanoVazio />;
  const letters = plan.workouts.map((w) => w.letter).filter(Boolean).join('');
  return (
    <>
      {plan.coach ? <ProCard pro={plan.coach} role={`${plan.coach.proTitle ?? 'Personal trainer'} · seu plano de treino`} /> : null}
      {plan.coach ? <NextConsult pro={plan.coach} /> : null}
      <Row gap={12}>
        <View style={{ flex: 1, gap: 4 }}>
          <T v="label" tone="muted">SEU PROGRAMA</T>
          <T style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 26 }}>{letters ? `DIVISÃO ${letters}` : 'TREINOS PRÓPRIOS'}</T>
        </View>
        {plan.weekNumber ? <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="muted">semana {plan.weekNumber} de {plan.totalWeeks}</T> : null}
      </Row>
      <WorkoutGrid workouts={plan.workouts} />
      <OwnWorkoutLink />
    </>
  );
}

const CARD_TONES = (): { colors: readonly [string, string]; fg: string }[] => [
  { colors: brand.ouro, fg: brand.cacauText }, { colors: brand.brasa, fg: '#FFFFFF' }, { colors: brand.cacau, fg: brand.heroAccent }, { colors: brand.damasco, fg: brand.cacauText },
];
const DAY_LETTERS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

function statusOf(w: Workout): string {
  if (w.doneThisWeek) return 'Feito na semana';
  if (w.isToday) return 'Hoje';
  if (w.lastDoneAt) {
    const days = Math.round((Date.now() - new Date(`${w.lastDoneAt}T12:00:00`).getTime()) / 86400000);
    return days <= 0 ? 'Hoje' : days === 1 ? 'Ontem' : `Há ${days} dias`;
  }
  return w.weekday != null ? WEEKDAYS[w.weekday][0].toUpperCase() + WEEKDAYS[w.weekday].slice(1) : 'Ainda não feito';
}

/** Who built the workout: the personal trainer's face and name, or "Por você". */
function AuthorLine({ w, full }: { w: Workout; full?: boolean }) {
  const t = useTheme();
  if (w.author && !w.byMe) return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`Montado por ${w.author.name}`}>
      <Avatar initials={w.author.initials} url={w.author.avatarUrl} tone={w.author.avatarTone} size={20} />
      <T v="caption" tone="text2" numberOfLines={1} style={{ flex: 1, fontFamily: fonts.semibold }}>{full ? `${w.author.name}${w.author.proTitle ? ` · ${w.author.proTitle}` : ''}` : `Por ${firstName(w.author.name)}`}</T>
    </View>
  );
  return <Row gap={6}><Icon name="user" size={15} color={t.text2} /><T v="caption" tone="text2">Por você</T></Row>;
}

/** Training split as cards (A, B, C…). Tapping a card opens the sheet with the exercises and the actions. */
function WorkoutGrid({ workouts }: { workouts: Workout[] }) {
  const t = useTheme();
  const [open, setOpen] = useState<Workout | null>(null);
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {workouts.map((w, i) => {
          const tones = CARD_TONES(); const tone = tones[i % tones.length];
          return (
            <Pressable key={w.id} accessibilityRole="button" accessibilityLabel={`Treino ${w.letter ?? ''} ${w.name}, ${statusOf(w)}`} onPress={() => setOpen(w)}
              style={({ pressed }) => ({ width: '48.5%', borderRadius: 22, overflow: 'hidden', backgroundColor: t.surface, borderWidth: 1, borderColor: w.isToday ? brand.ouroDeep : t.border, opacity: pressed ? 0.85 : 1 })}>
              <GradientBox colors={tone.colors} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 9 }}>
                <Row gap={5}><Icon name={w.doneThisWeek ? 'check' : 'clock'} size={14} color={tone.fg} strokeWidth={2.4} /><T style={{ fontSize: 12, fontFamily: fonts.bold, color: tone.fg }}>{statusOf(w)}</T></Row>
                <T style={{ fontFamily: fonts.display, fontSize: 18, lineHeight: 20, color: tone.fg }}>{w.letter ?? '·'}</T>
              </GradientBox>
              <View style={{ padding: 12, paddingBottom: 14, gap: 8 }}>
                <T style={{ fontFamily: fonts.display, fontSize: 21, lineHeight: 22 }} numberOfLines={2}>{w.name}</T>
                {w.setCount ? <Row gap={6}><Icon name="target" size={15} color={t.text2} /><T v="caption" tone="text2">{w.setCount} séries</T></Row> : null}
                <Row gap={6}><Icon name="dumbbell" size={15} color={t.text2} /><T v="caption" tone="text2">{w.exerciseCount} exercícios</T></Row>
                <AuthorLine w={w} />
                <View style={{ flexDirection: 'row', gap: 4 }} accessibilityLabel={w.weekday != null ? `Dia do treino: ${WEEKDAYS[w.weekday]}` : 'Sem dia fixo'}>
                  {DAY_LETTERS.map((d, k) => (
                    <View key={k} style={{ width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: w.weekday === k ? t.text : 'transparent', borderWidth: w.weekday === k ? 0 : 1, borderColor: t.border }}>
                      <T style={{ fontSize: 9, fontFamily: fonts.bold, color: w.weekday === k ? t.bg : t.muted }}>{d}</T>
                    </View>
                  ))}
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
      {open ? <WorkoutSheet w={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function WorkoutSheet({ w, onClose }: { w: Workout; onClose: () => void }) {
  const t = useTheme();
  const q = useWorkout(w.id);
  const items = q.data?.items ?? [];
  const go = (path: Parameters<typeof router.push>[0]) => { onClose(); router.push(path); };
  return (
    <Sheet visible onClose={onClose}>
      <Row gap={12} style={{ marginBottom: 6 }}>
        {w.letter ? (
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: brand.cacau[1], alignItems: 'center', justifyContent: 'center' }}>
            <T style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 26, color: brand.heroAccent }}>{w.letter}</T>
          </View>
        ) : null}
        <View style={{ flex: 1, gap: 2 }}>
          <T style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 30 }}>{w.name}</T>
          <T v="caption" tone="muted">{[`${w.exerciseCount} exercícios`, w.setCount ? `${w.setCount} séries` : null, w.estMinutes ? `~${w.estMinutes} min` : null].filter(Boolean).join(' · ')}</T>
          <AuthorLine w={w} full />
        </View>
      </Row>
      {w.notes && w.author && !w.byMe ? <CoachNote name={firstName(w.author.name)} text={w.notes} /> : null}
      {q.isLoading ? <Loading /> : (
        <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 8 }}>
          {items.map((it) => (
            <Pressable key={it.id} accessibilityRole="button" accessibilityLabel={`Ver como fazer ${it.name}`}
              onPress={() => go({ pathname: '/exercicio/[itemId]', params: { itemId: String(it.id), workoutId: String(w.id) } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 18, backgroundColor: t.surface2 }}>
              <ExerciseThumb url={it.mediaUrl} frames={it.mediaFrames} size={56} radius={14} name={it.name} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <T style={{ fontFamily: fonts.semibold, fontSize: 15 }}>{it.name}</T>
                <T v="caption" tone="muted">{it.sets} × {it.reps}{it.targetLoadKg ? ` · ${num(it.targetLoadKg)} kg` : ''}</T>
              </View>
              <Icon name="chev-r" size={18} color={t.muted} />
            </Pressable>
          ))}
          {!items.length ? <T v="bodyS" tone="muted">Este treino ainda não tem exercícios.</T> : null}
        </ScrollView>
      )}
      <View style={{ gap: 8, marginTop: 10 }}>
        <Button title="Começar treino" icon="dumbbell" full disabled={!items.length} onPress={() => go({ pathname: '/treino-andamento/[id]', params: { id: String(w.id) } })} />
        <Button title="Editar treino" kind="ghost" icon="edit" full onPress={() => go({ pathname: '/biblioteca', params: { workoutId: String(w.id) } })} />
      </View>
    </Sheet>
  );
}

function OwnWorkoutLink() {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push('/montar-treino')}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 20, borderWidth: 1.5, borderColor: t.borderStrong }}>
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={22} color={t.text} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontFamily: fonts.semibold, fontSize: 15 }}>Criar treino por conta própria</T>
        <T v="caption" tone="muted">Escolha os exercícios na biblioteca</T>
      </View>
    </Pressable>
  );
}

function PlanoVazio() {
  const toast = useToast();
  return (
    <>
      <EmptyHero icon="dumbbell" title="NENHUM TREINO AINDA" sub="Seu plano aparece aqui. Escolha como quer começar:" />
      <View style={{ gap: 10 }}>
        <OptionRow primary icon="users" title="Tenho um profissional" sub="Digite o código de convite e o plano dele chega aqui" onPress={() => router.push('/onboarding/profissional?from=plano')} />
        <OptionRow icon="search" title="Encontrar um profissional" sub="Personal, treinador de corrida ou nutricionista" onPress={() => toast('A busca de profissionais ainda não está disponível nesta versão.')} />
        <OptionRow icon="edit" title="Montar meu próprio treino" sub="Escolha exercícios, séries e descanso" onPress={() => router.push('/montar-treino')} />
        <OptionRow icon="plan" title="Usar um plano pronto" sub="Iniciante na academia, primeiros 5 km e outros" onPress={() => toast('Planos prontos ainda não estão disponíveis nesta versão.')} />
      </View>
      <AskOnBanner>Em dúvida? <T v="bodyS" style={{ fontFamily: fonts.bold }}>Pergunte ao On</T> qual caminho combina com você.</AskOnBanner>
    </>
  );
}

// ================================================================== DIETA
function Macro({ name, v, tot, color }: { name: string; v: number; tot: number; color: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Row>
        <T style={{ flex: 1, fontSize: 13, fontFamily: fonts.semibold, color: brand.heroMuted }}>{name}</T>
        <T style={{ fontSize: 13, fontFamily: fonts.bold, color: brand.creme }}>{v} / {tot} g</T>
      </Row>
      <View style={{ height: 8, borderRadius: 999, backgroundColor: brand.cacauLine, overflow: 'hidden' }}>
        <View style={{ width: `${Math.min(100, tot ? (v / tot) * 100 : 0)}%`, height: '100%', borderRadius: 999, backgroundColor: color }} />
      </View>
    </View>
  );
}

type Meal = NutritionDay['meals'][number];

function Dieta({ q }: { q: ReturnType<typeof useNutrition> }) {
  const t = useTheme();
  const toast = useToast();
  const del = useDeleteMeal();
  const msg = useMessageTo();
  const [menu, setMenu] = useState<Meal | null>(null);
  const [editing, setEditing] = useState<Partial<Meal> | null>(null);
  if (q.isLoading) return <Loading />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data!;
  if (!d.target && !d.meals.length) return <DietaVazia d={d} onAdd={() => setEditing({})} editing={editing} close={() => setEditing(null)} />;
  const tgt = d.target ?? { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, waterMl: 2500 };
  const eaten = d.meals.filter((m) => m.done).reduce((a, m) => ({ kcal: a.kcal + m.kcal, p: a.p + m.proteinG, c: a.c + m.carbsG, f: a.f + m.fatG }), { kcal: 0, p: 0, c: 0, f: 0 });
  const confirmDelete = (m: Meal) => {
    setMenu(null);
    Alert.alert('Excluir refeição?', `"${m.name}" sai do seu plano.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => del.mutate(m.id, { onSuccess: () => toast('Refeição excluída.'), onError: (e) => toast(e.message, 'error') }) },
    ]);
  };
  return (
    <>
      {d.coach ? <ProCard pro={d.coach} role={`${d.coach.proTitle ?? 'Nutricionista'} · seu plano alimentar`} /> : null}
      {d.coach ? <NextConsult pro={d.coach} /> : null}
      {d.coach && d.note ? <CoachNote name={firstName(d.coach.name)} text={d.note} /> : null}
      <Hero gap={16}>
        <Row gap={18}>
          <Ring size={112} frac={tgt.kcal ? eaten.kcal / tgt.kcal : 0} track={brand.cacauLine} stroke={12} label={`${eaten.kcal} de ${tgt.kcal} kcal`}>
            <T style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 28, color: brand.creme }}>{num(eaten.kcal)}</T>
            <T style={{ fontSize: 11, color: brand.heroMuted }}>de {num(tgt.kcal)} kcal</T>
          </Ring>
          <View style={{ flex: 1, gap: 12 }}>
            <Macro name="Proteína" v={eaten.p} tot={tgt.proteinG} color={brand.heroAccent} />
            <Macro name="Carboidrato" v={eaten.c} tot={tgt.carbsG} color={brand.sunrise} />
            <Macro name="Gordura" v={eaten.f} tot={tgt.fatG} color={brand.accent} />
          </View>
        </Row>
      </Hero>
      <View style={{ gap: 10 }}>
        <H2 right={d.coach ? <LinkMore label="Substituições" onPress={() => msg(d.coach!.id)} /> : undefined}>Refeições de hoje</H2>
        {d.meals.map((m) => {
          const now = !m.done && m.id === d.nextMealId;
          return (
            <Pressable key={m.id} onPress={() => router.push({ pathname: '/refeicao/[id]', params: { id: String(m.id) } })} onLongPress={() => setMenu(m)} delayLongPress={350}
              accessibilityRole="button" accessibilityLabel={`${m.name}, ${m.time}${m.done ? ', concluída' : ''}`} accessibilityHint="Abre as opções. Toque e segure para editar."
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: 16, borderRadius: 20, backgroundColor: t.surface, borderWidth: now ? 2 : 1, borderColor: now ? brand.ouroSolid : t.border, opacity: pressed ? 0.85 : 1 })}>
              <T style={{ width: 48, fontFamily: fonts.bold, fontSize: 16 }} tone="text2">{m.time.replace(/^0/, '')}</T>
              {m.dishPhoto ? <FoodTile size={44} radius={12} photo={m.dishPhoto} /> : null}
              <View style={{ flex: 1, minWidth: 0, paddingVertical: m.dishPhoto ? 10 : 0 }}>
                <T style={{ fontFamily: fonts.semibold, fontSize: 16 }}>{m.name}</T>
                {m.dishPhoto ? <T v="caption" tone="muted" numberOfLines={1}>{m.chosenTitle ?? `${m.optionsCount ?? 1} ${(m.optionsCount ?? 1) === 1 ? 'opção' : 'opções'} · ≈ ${m.kcal} kcal`}</T> : null}
              </View>
              {m.free ? <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: brand.peach }}><T style={{ fontSize: 11, fontFamily: fonts.bold, color: brand.okText }}>livre</T></View>
                : m.done ? <Icon name="check" size={18} strokeWidth={3} color={brand.accent} /> : null}
              <Icon name="chev-r" size={20} color={t.muted} />
            </Pressable>
          );
        })}
      </View>
      <OptionRow icon="food" title="Lista de compras" sub="Da semana e do mês, com o que a nutri passou" onPress={() => router.push('/lista-compras')} />
      <RecipesStrip kcalLeft={tgt.kcal - eaten.kcal} proteinLeft={tgt.proteinG - eaten.p} />
      <WaterCard d={d} />
      <Sheet visible={!!menu} onClose={() => setMenu(null)} title={menu?.name}>
        {menu?.byMe ? (
          <>
            <SheetOption icon="edit" title="Editar refeição" onPress={() => { setEditing(menu); setMenu(null); }} />
            <SheetOption icon="trash" title="Excluir refeição" danger onPress={() => confirmDelete(menu)} />
          </>
        ) : (
          <SheetOption icon="comment" title="Pedir substituição" sub="Refeições do nutricionista só ele altera" onPress={() => { setMenu(null); if (d.coach) msg(d.coach.id); }} />
        )}
      </Sheet>
      <MealForm meal={editing} close={() => setEditing(null)} />
    </>
  );
}

function RecipesStrip({ kcalLeft, proteinLeft }: { kcalLeft: number; proteinLeft: number }) {
  const t = useTheme();
  const q = useRecipes();
  if (!q.data?.length) return null;
  // What still fits today's targets; plan recipes come first (the API already sorts them).
  const fits = q.data.filter((r) => kcalLeft <= 0 || r.kcal <= kcalLeft);
  const list = (fits.length ? fits : q.data).slice(0, 6);
  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 4 }}>
        <H2 right={<LinkMore label="Ver todas" onPress={() => router.push('/receitas')} />}>Receitas</H2>
        {kcalLeft > 0 ? (
          <T v="bodyS" tone="text2">Opções que cabem nas suas metas de hoje: ainda faltam <T v="bodyS" style={{ fontFamily: fonts.bold }}>{num(kcalLeft)} kcal</T>{proteinLeft > 0 ? <> e <T v="bodyS" style={{ fontFamily: fonts.bold }}>{proteinLeft} g de proteína</T></> : null}.</T>
        ) : <T v="bodyS" tone="text2">Ideias leves para quando bater a fome.</T>}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
        {list.map((r) => (
          <Pressable key={r.id} accessibilityRole="button" accessibilityLabel={`${r.name}, ${r.kcal} quilocalorias${r.inPlan ? ', do seu plano' : ''}`} onPress={() => router.push({ pathname: '/receita/[id]', params: { id: String(r.id) } })}
            style={{ width: 180, gap: 6, padding: 6, paddingBottom: 12, borderRadius: 20, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
            <View>
              <FoodTile category={r.category} height={110} photo={r.photoUrl} />
              {r.inPlan ? <View style={{ position: 'absolute', top: 8, left: 8 }}><PlanTag /></View> : null}
              <View style={{ position: 'absolute', right: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(46,20,10,0.75)' }}>
                <Icon name="clock" size={11} color={brand.creme} /><T style={{ fontSize: 10, fontFamily: fonts.bold, color: brand.creme }}>{r.minutes} min</T>
              </View>
            </View>
            <View style={{ paddingHorizontal: 4, gap: 2 }}>
              <T style={{ fontFamily: fonts.bold, fontSize: 14 }} numberOfLines={1}>{r.name}</T>
              <MacroLine m={r} />
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

function WaterCard({ d }: { d: NutritionDay }) {
  const t = useTheme();
  const water = useWater();
  const goal = d.target?.waterMl ?? 2500;
  const cups = Math.round(goal / 250);
  const filled = Math.floor(d.waterMl / 250);
  const L = (ml: number) => num(ml / 1000, 1);
  return (
    <Card gap={18}>
      <H2 right={<T style={{ fontFamily: fonts.bold, fontSize: 14 }}>{L(d.waterMl)} de {L(goal)} L</T>}>Água</H2>
      <View style={{ flexDirection: 'row', gap: 5 }}>
        {Array.from({ length: cups }, (_, i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={i === filled - 1 ? 'Desfazer último copo' : `Copo ${i + 1}`} disabled={i !== filled - 1} onPress={() => water.undo.mutate()}
            style={{ flex: 1, height: 34, borderRadius: 10, backgroundColor: i < filled ? brand.ouroSolid : t.track, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="drop" size={16} color={i < filled ? brand.cacauText : t.faint} />
          </Pressable>
        ))}
      </View>
      <Button title="+ 250 ml" kind="ghost" size="m" loading={water.add.isPending} onPress={() => water.add.mutate(250)} />
      <Pressable accessibilityRole="link" onPress={() => router.push('/conta/lembretes')} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        <Icon name="bell" size={15} color={t.muted} />
        <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="muted">Lembrar de beber água</T>
      </Pressable>
    </Card>
  );
}

function DietaVazia({ d, onAdd, editing, close }: { d: NutritionDay; onAdd: () => void; editing: Partial<Meal> | null; close: () => void }) {
  return (
    <>
      <EmptyHero icon="food" title="SEM PLANO ALIMENTAR" sub="Dieta no StayOn é sempre feita por nutricionista. Enquanto isso, dá para cuidar do básico:" />
      <View style={{ gap: 10 }}>
        <OptionRow primary icon="users" title="Conectar meu nutricionista" sub="Com o código de convite dele" onPress={() => router.push('/onboarding/profissional?from=plano')} />
        <OptionRow icon="edit" title="Anotar minhas refeições" sub="Registre o que você come no dia" onPress={onAdd} />
      </View>
      <WaterCard d={d} />
      <MealForm meal={editing} close={close} />
    </>
  );
}

function MealForm({ meal, close }: { meal: Partial<Meal> | null; close: () => void }) {
  const save = useSaveMeal();
  const toast = useToast();
  const [f, setF] = useState({ time: '', name: '', items: '', kcal: '', proteinG: '', carbsG: '', fatG: '' });
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (meal) setF({ time: meal.time ?? '', name: meal.name ?? '', items: meal.items ?? '', kcal: meal.kcal ? String(meal.kcal) : '', proteinG: meal.proteinG ? String(meal.proteinG) : '', carbsG: meal.carbsG ? String(meal.carbsG) : '', fatG: meal.fatG ? String(meal.fatG) : '' });
    setErr(null);
  }, [meal]);
  const n = (s: string) => (s.trim() ? Math.round(Number(s.replace(',', '.'))) : 0);
  const submit = () => {
    const time = f.time.trim().replace(/^(\d):/, '0$1:');
    if (!/^\d{2}:\d{2}$/.test(time)) return setErr('Horário no formato HH:MM, por exemplo 13:00.');
    if (f.name.trim().length < 2 || f.items.trim().length < 2) return setErr('Preencha o nome e o que vai na refeição.');
    save.mutate({ id: meal?.id, time, name: f.name.trim(), items: f.items.trim(), kcal: n(f.kcal), proteinG: n(f.proteinG), carbsG: n(f.carbsG), fatG: n(f.fatG) }, {
      onSuccess: () => { toast(meal?.id ? 'Refeição atualizada.' : 'Refeição adicionada.'); close(); },
      onError: (e) => setErr(e.message),
    });
  };
  const set = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));
  return (
    <Sheet visible={!!meal} onClose={close} title={meal?.id ? 'EDITAR REFEIÇÃO' : 'NOVA REFEIÇÃO'}>
      <View style={{ gap: 12 }}>
        <Row gap={10}>
          <Field label="Horário" placeholder="13:00" value={f.time} onChangeText={set('time')} keyboardType="numbers-and-punctuation" containerStyle={{ width: 100 }} />
          <Field label="Nome" placeholder="Almoço" value={f.name} onChangeText={set('name')} containerStyle={{ flex: 1 }} />
        </Row>
        <Field label="O que vai no prato" placeholder="Arroz, feijão, frango grelhado" value={f.items} onChangeText={set('items')} />
        <Row gap={8}>
          {([['kcal', 'Kcal'], ['proteinG', 'Prot. g'], ['carbsG', 'Carb. g'], ['fatG', 'Gord. g']] as const).map(([k, l]) => (
            <Field key={k} label={l} value={f[k]} onChangeText={set(k)} keyboardType="number-pad" containerStyle={{ flex: 1 }} />
          ))}
        </Row>
        {err ? <T v="caption" tone="brasa">{err}</T> : null}
        <Button title="Salvar refeição" icon="check" full loading={save.isPending} onPress={submit} />
      </View>
    </Sheet>
  );
}


/** The next consultation with this professional, or the button to book one. */
function NextConsult({ pro }: { pro: UserCard }) {
  const q = useConsultations();
  const next = q.data?.find((c) => c.pro.id === pro.id);
  if (q.isLoading) return null;
  return next ? <ConsultationCard c={next} /> : <BookConsultationRow pro={pro} />;
}
