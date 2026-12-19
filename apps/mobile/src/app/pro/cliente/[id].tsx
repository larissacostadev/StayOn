import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useAddCoachKind, useConsultations, useMe, useProClient, useSaveWorkoutTemplate } from '@/api/hooks';
import { OverviewTab } from '@/components/ClientOverview';
import { UseTemplateSheet } from '@/components/WorkoutTemplates';
import type { CoachKind, ProClientDetail } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { Button, IconButton } from '@/components/Button';
import { useMessageTo } from '@/components/Common';
import { Chip } from '@/components/Controls';
import { ConsultationCard } from '@/components/Consult';
import { FilesAiTab, ProgressTab, RoutineTab } from '@/components/ProClient';
import { ScrollView } from 'react-native';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Badge, Card, H2, Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type Tab = 'geral' | 'rotina' | 'evolucao' | 'anexos' | CoachKind;
const DAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

/** Professional: one client. Training and diet tabs follow what the professional does and how they follow this person. */
export default function Cliente() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const q = useProClient(id);
  const t = useTheme();
  const msg = useMessageTo();
  const d = q.data;
  const kinds: CoachKind[] = d ? (['training', 'nutrition'] as const).filter((k) => d.caps[k] || d.kinds.includes(k)) : [];
  const me = useMe();
  const consult = useConsultations(id);
  const [tab, setTab] = useState<Tab>('geral');
  const tabs: { key: Tab; label: string }[] = [{ key: 'geral', label: 'Visão geral' }, { key: 'rotina', label: 'Rotina' }, { key: 'evolucao', label: 'Evolução' }, { key: 'anexos', label: 'Anexos e IA' },
    ...kinds.map((k) => ({ key: k as Tab, label: k === 'training' ? 'Treino' : 'Dieta' }))];
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <TopBar title={d?.client.name.split(' ')[0] ?? 'Cliente'} right={d ? <IconButton name="comment" label={`Mensagem para ${d.client.name}`} onPress={() => msg(d.client.id)} /> : undefined} />
      {q.isLoading ? <Loading /> : (q.isError && !q.data) ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : d ? (
        <>
          <Pressable onPress={() => router.push(`/usuario/${d.client.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar initials={d.client.initials} url={d.client.avatarUrl} tone={d.client.avatarTone} size={60} />
            <View style={{ flex: 1, gap: 4 }}>
              <T style={{ fontSize: 20, fontFamily: fonts.bold }}>{d.client.name}</T>
              <T v="caption" tone="muted">{[d.client.level, d.lastActivity ? `último treino em ${d.lastActivity.split('-').reverse().slice(0, 2).join('/')}` : 'sem treinos ainda'].filter(Boolean).join(' · ')}</T>
            </View>
          </Pressable>
          {consult.data?.[0] ? <ConsultationCard c={consult.data[0]} /> : (
            <Pressable accessibilityRole="button" onPress={() => router.push(`/agendar-consulta?clientId=${d.client.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: t.border, backgroundColor: t.surface }}>
              <Icon name="cal" size={20} color={brand.accent} /><T style={{ flex: 1, fontSize: 15, fontFamily: fonts.semibold }}>Marcar consulta</T><Icon name="chev-r" size={18} color={t.muted} />
            </Pressable>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {tabs.map((x) => <Chip key={x.key} label={x.label} on={tab === x.key} onPress={() => setTab(x.key)} />)}
          </ScrollView>
          {tab === 'geral' ? <OverviewTab client={d.client} onTab={setTab} /> : tab === 'rotina' ? <RoutineTab client={d.client} /> : tab === 'evolucao' ? <ProgressTab client={d.client} meId={me.data?.profile.id ?? 0} /> : tab === 'anexos' ? <FilesAiTab client={d.client} />
            : tab === 'training' ? <TrainingTab d={d} /> : <DietTab d={d} />}
        </>
      ) : null}
    </Screen>
  );
}

function StartKind({ d, kind }: { d: ProClientDetail; kind: CoachKind }) {
  const toast = useToast();
  const add = useAddCoachKind(d.client.id);
  const first = d.client.name.split(' ')[0];
  const what = kind === 'training' ? 'o treino' : 'a dieta';
  return (
    <Card gap={12}>
      <T style={{ fontSize: 17, fontFamily: fonts.bold }}>{kind === 'training' ? 'Treino ainda não é com você' : 'Dieta ainda não é com você'}</T>
      <T v="bodyS" tone="muted">{`Hoje você acompanha ${first} em outra área. Comece a cuidar d${what.slice(0, 1) === 'o' ? 'o' : 'a'} ${what.slice(2)} também e ${first} passa a ver o que você receitar.`}</T>
      <Button title={`Acompanhar ${what}`} icon="plus" full loading={add.isPending} onPress={() => add.mutate(kind, { onSuccess: () => toast(`Agora você cuida d${what.slice(0, 1)} ${what.slice(2)} de ${first}.`), onError: (e) => toast(e.message, 'error') })} />
    </Card>
  );
}

function TrainingTab({ d }: { d: ProClientDetail }) {
  const t = useTheme();
  const toast = useToast();
  const saveTpl = useSaveWorkoutTemplate();
  const [useTpl, setUseTpl] = useState(false);
  if (!d.caps.training) return <Note icon="shield">Receitar treino é para profissionais de educação física (CREF). Inclua a área no seu perfil se for o seu caso.</Note>;
  if (!d.kinds.includes('training')) return <StartKind d={d} kind="training" />;
  const newWorkout = () => router.push(`/montar-treino?clientId=${d.client.id}`);
  const first = d.client.name.split(' ')[0];
  const saveAs = () => saveTpl.mutate({ name: `Plano de ${first}`.slice(0, 60), description: '', level: '', fromClientId: d.client.id }, {
    onSuccess: (n) => { toast('Modelo criado com os treinos de agora. Renomeie como quiser.'); router.push(`/pro/modelo-treino/${n.id}`); },
    onError: (e) => toast(e.message, 'error'),
  });
  return (
    <>
      <Pressable accessibilityRole="button" onPress={newWorkout} style={{ height: 64, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: brand.brasaSolid }}>
        <Icon name="plus" size={22} color={brand.cacauText} /><T style={{ fontSize: 16, fontFamily: fonts.bold, color: brand.cacauText }}>Receitar treino</T>
      </Pressable>
      <Row gap={8}>
        <View style={{ flex: 1 }}><Button title="Usar modelo" icon="copy" kind="outline" full onPress={() => setUseTpl(true)} /></View>
        {d.workouts.length ? <View style={{ flex: 1 }}><Button title="Salvar modelo" icon="download" kind="outline" full loading={saveTpl.isPending} onPress={saveAs} /></View> : null}
      </Row>
      {useTpl ? <UseTemplateSheet clientId={d.client.id} clientName={d.client.name} onClose={() => setUseTpl(false)} /> : null}
      <Card gap={0}>
        <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.bold }}>{d.workouts.length}</T>}>Plano de treino</H2>
        {d.workouts.length ? d.workouts.map((w, i) => (
          <Pressable key={w.id} accessibilityRole="button" accessibilityLabel={`Editar ${w.name}`} onPress={() => router.push(`/montar-treino?id=${w.id}&clientId=${d.client.id}`)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: i === d.workouts.length - 1 ? 0 : 1, borderBottomColor: t.divider }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}>
              {w.letter ? <T style={{ fontSize: 18, fontFamily: fonts.bold }}>{w.letter}</T> : <Icon name="dumbbell" size={20} color={t.text} />}
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <T style={{ fontSize: 15, fontFamily: fonts.semibold }} numberOfLines={1}>{w.name}</T>
              <T v="caption" tone="muted" numberOfLines={1}>{[`${w.exerciseCount} exercícios`, `${w.setCount} séries`, w.weekday != null ? DAYS[w.weekday] : null].filter(Boolean).join(' · ')}</T>
              {!w.byMe ? <Badge text={w.authorName === d.client.name ? `montado por ${d.client.name.split(' ')[0]}` : `por ${w.authorName ?? 'outro profissional'}`} /> : null}
            </View>
            <Icon name="edit" size={20} color={t.muted} />
          </Pressable>
        )) : <T v="bodyS" tone="muted" style={{ paddingVertical: 12 }}>Nenhum treino no plano ainda.</T>}
      </Card>
      <Note icon="dumbbell">Escolha da lista de exercícios do StayOn. Se faltar algum, cadastre o seu na própria lista.</Note>
    </>
  );
}

function DietTab({ d }: { d: ProClientDetail }) {
  const t = useTheme();
  if (!d.caps.nutrition) return <Note icon="shield">Receitar dieta é para nutricionistas (CRN). Inclua a área no seu perfil se for o seu caso.</Note>;
  if (!d.kinds.includes('nutrition')) return <StartKind d={d} kind="nutrition" />;
  const tg = d.diet.targets;
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => router.push(`/pro/dieta/${d.client.id}`)} style={{ height: 64, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: brand.brasaSolid }}>
        <Icon name={d.diet.meals.length ? 'edit' : 'plus'} size={22} color={brand.cacauText} /><T style={{ fontSize: 16, fontFamily: fonts.bold, color: brand.cacauText }}>{d.diet.meals.length ? 'Editar dieta' : 'Receitar dieta'}</T>
      </Pressable>
      {tg ? (
        <Card gap={10}>
          <H2>Metas do dia</H2>
          <Row gap={8}>
            {([['kcal', `${tg.kcal}`], ['proteína', `${tg.proteinG} g`], ['carbo', `${tg.carbsG} g`], ['gordura', `${tg.fatG} g`]] as const).map(([l, v]) => (
              <View key={l} style={{ flex: 1, paddingVertical: 10, borderRadius: 14, backgroundColor: t.surface2, alignItems: 'center', gap: 2 }}>
                <T style={{ fontSize: 16, fontFamily: fonts.bold }}>{v}</T><T style={{ fontSize: 11 }} tone="muted">{l}</T>
              </View>
            ))}
          </Row>
          {tg.note ? <T v="bodyS" tone="text2">“{tg.note}”</T> : null}
          {d.diet.authorName && !d.diet.byMe ? <T v="caption" tone="muted">Definidas por {d.diet.authorName}.</T> : null}
        </Card>
      ) : null}
      <Card gap={0}>
        <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.bold }}>{d.diet.meals.length}</T>}>Refeições</H2>
        {d.diet.meals.length ? d.diet.meals.map((m, i) => (
          <View key={m.id} style={{ flexDirection: 'row', gap: 12, paddingVertical: 12, borderBottomWidth: i === d.diet.meals.length - 1 ? 0 : 1, borderBottomColor: t.divider }}>
            <T style={{ width: 46, fontSize: 14, fontFamily: fonts.bold }}>{m.time}</T>
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <Row gap={6}><T style={{ fontSize: 15, fontFamily: fonts.semibold, flexShrink: 1 }} numberOfLines={1}>{m.name}</T>{m.byClient ? <Badge text={`de ${d.client.name.split(' ')[0]}`} /> : null}</Row>
              <T v="caption" tone="muted" numberOfLines={2}>{m.items}</T>
              <T v="caption" tone="text2">{m.kcal} kcal · P {m.proteinG} g · C {m.carbsG} g · G {m.fatG} g</T>
            </View>
          </View>
        )) : <T v="bodyS" tone="muted" style={{ paddingVertical: 12 }}>Nenhuma refeição receitada ainda.</T>}
      </Card>
      <Note icon="food">Monte as refeições com a lista de alimentos do StayOn. Se faltar algum, cadastre o seu com a porção e os macros.</Note>
    </>
  );
}
