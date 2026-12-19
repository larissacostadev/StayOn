import { router, useLocalSearchParams } from 'expo-router';
import { Alert, Pressable, View } from 'react-native';
import { useCreateActivity, usePlan, useSession, useWorkout } from '@/api/hooks';
import type { WorkoutItem } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { Button, IconButton } from '@/components/Button';
import { CoachNote, WEEKDAYS, firstName } from '@/components/Common';
import { EmptyHero, ErrorState, Loading, useToast } from '@/components/Feedback';
import { ExerciseThumb } from '@/components/ExerciseThumb';
import { Icon } from '@/components/Icon';
import { GradientBox, Hero, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { num } from '@/lib/format';
import { gymSession } from '@/lib/session';
import { itemDone, restLabel } from '@/lib/workout';
import { brand, fonts } from '@/theme/tokens';
import { modalityOf } from '@/lib/modalities';
import { useTheme } from '@/theme/ThemeProvider';


export default function TreinoScreen() {
  const t = useTheme();
  const toast = useToast();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const w = useWorkout(id);
  const s = useSession(id);
  const plan = usePlan();
  const create = useCreateActivity();
  if (w.isLoading) return <Screen><TopBar title="TREINO" /><Loading /></Screen>;
  if (w.isError && !w.data) return <Screen><TopBar title="TREINO" /><ErrorState error={w.error} onRetry={() => w.refetch()} /></Screen>;
  const wk = w.data!;
  const items = wk.items ?? [];
  const done = items.filter((it) => itemDone(s.data, it)).length;
  const current = items.find((it) => !itemDone(s.data, it));
  const anyLogged = (s.data ?? []).some((l) => l.done);
  const isToday = wk.weekday != null && plan.data?.todayWeekday === wk.weekday;
  const title = wk.letter ? `TREINO ${wk.letter}` : wk.name;

  const open = (it: WorkoutItem) => { gymSession.start(id); router.push({ pathname: '/exercicio/[itemId]', params: { itemId: String(it.id), workoutId: String(id) } }); };
  const finish = () => {
    const dur = gymSession.elapsedS(id) ?? (wk.estMinutes ?? 45) * 60;
    create.mutate({ type: modalityOf(wk.modality).type, title: wk.letter ? `Treino ${wk.letter} · ${wk.name}` : wk.name, durationS: Math.max(60, dur), workoutId: id }, {
      onSuccess: (a) => { gymSession.clear(); router.replace({ pathname: '/publicar', params: { activityId: String(a.id) } }); },
      onError: (e) => toast(e.message, 'error'),
    });
  };
  const askFinish = () => {
    if (done === items.length) return finish();
    Alert.alert('Finalizar o treino?', `Você fez ${done} de ${items.length} exercícios. As séries marcadas ficam salvas.`, [{ text: 'Continuar treinando', style: 'cancel' }, { text: 'Finalizar', onPress: finish }]);
  };

  return (
    <Screen padTop
      bottom={items.length ? (
        current ? (
          <View style={{ gap: 8 }}>
            <Button title={`${anyLogged ? 'Continuar' : 'Começar'}: ${current.name}`} icon="dumbbell" full onPress={() => open(current)} />
            {anyLogged ? <Button title="Finalizar treino" kind="ghost" size="m" full loading={create.isPending} onPress={askFinish} /> : null}
          </View>
        ) : <Button title="Finalizar treino" icon="check" full loading={create.isPending} onPress={askFinish} />
      ) : undefined}>
      <TopBar title={title} right={(
        <Row gap={8}>
          <IconButton name="copy" label="Duplicar treino" onPress={() => router.push({ pathname: '/montar-treino', params: { from: String(id) } })} />
          <IconButton name="edit" label="Editar treino" onPress={() => router.push({ pathname: '/biblioteca', params: { workoutId: String(id) } })} />
        </Row>
      )} />
      <Hero gap={12}>
        <Row gap={14}>
          <GradientBox style={{ width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}>
            {wk.letter ? <T style={{ fontFamily: fonts.display, fontSize: 32, color: brand.cacauText }}>{wk.letter}</T> : <Icon name="dumbbell" size={28} />}
          </GradientBox>
          <View style={{ flex: 1, gap: 3 }}>
            <T v="label" color={brand.heroAccent}>{isToday ? `Hoje · ${WEEKDAYS[wk.weekday!]}` : ((w: string) => w.charAt(0).toUpperCase() + w.slice(1))(wk.weekday != null ? WEEKDAYS[wk.weekday] : wk.modality)}</T>
            <T style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 28, color: brand.creme }}>{wk.name}</T>
          </View>
        </Row>
        <Row gap={14} wrap>
          <Row gap={6}><Icon name="dumbbell" size={16} color={brand.heroMuted} /><T v="caption" color={brand.heroMuted}>{items.length} exercícios</T></Row>
          {wk.estMinutes ? <Row gap={6}><Icon name="clock" size={16} color={brand.heroMuted} /><T v="caption" color={brand.heroMuted}>~{wk.estMinutes} min</T></Row> : null}
          {wk.byMe || !wk.author ? <Row gap={6}><Icon name="user" size={16} color={brand.heroMuted} /><T v="caption" color={brand.heroMuted}>por você</T></Row> : (
            <Row gap={6}><Avatar initials={wk.author.initials} url={wk.author.avatarUrl} tone={wk.author.avatarTone} size={20} /><T v="caption" color={brand.heroMuted}>montado por {wk.author.name}</T></Row>
          )}
        </Row>
      </Hero>
      {wk.notes ? <CoachNote name={wk.byMe || !wk.author ? 'Nota' : firstName(wk.author.name)} text={wk.notes} /> : null}
      <View style={{ gap: 10 }}>
        <Row>
          <T v="h2" style={{ flex: 1 }}>Exercícios</T>
          <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="muted">{done} de {items.length} {done === 1 ? 'feito' : 'feitos'}</T>
        </Row>
        {items.length ? items.map((it, i) => {
          const ok = itemDone(s.data, it);
          const now = !ok && current?.id === it.id && anyLogged;
          return (
            <Pressable key={it.id} accessibilityRole="button" accessibilityLabel={`${i + 1}. ${it.name}${ok ? ', feito' : ''}`} onPress={() => open(it)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 20, backgroundColor: t.surface, borderWidth: now ? 2 : 1, borderColor: now ? brand.ouroDeep : t.border }}>
              <ExerciseThumb url={it.mediaUrl} frames={it.mediaFrames} size={64} name={it.name} />
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <T style={{ fontFamily: fonts.bold, fontSize: 15 }}>{i + 1}. {it.name}</T>
                <T v="caption" tone="muted">{it.sets} × {it.reps} · {it.targetLoadKg ? `${num(it.targetLoadKg)} kg` : '—'} · descanso {restLabel(it.restSeconds)}</T>
              </View>
              {ok ? (
                <GradientBox style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={16} strokeWidth={3} /></GradientBox>
              ) : now ? (
                <GradientBox colors={brand.brasa} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}><T style={{ fontSize: 11, fontFamily: fonts.bold, color: '#FFF' }}>AGORA</T></GradientBox>
              ) : <Icon name="chev-r" size={20} color={t.muted} />}
            </Pressable>
          );
        }) : (
          <>
            <EmptyHero icon="dumbbell" title="TREINO SEM EXERCÍCIOS" sub="Adicione exercícios da biblioteca para começar." />
            <Button title="Adicionar exercícios" icon="plus" full onPress={() => router.push({ pathname: '/biblioteca', params: { workoutId: String(id) } })} />
          </>
        )}
      </View>
    </Screen>
  );
}
