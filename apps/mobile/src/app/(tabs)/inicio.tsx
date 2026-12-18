import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useFeed, useMe, useTodayOn, useUnread } from '@/api/hooks';
import { Avatar } from '@/components/Avatar';
import { Button, IconButton } from '@/components/Button';
import { Chip } from '@/components/Controls';
import { EmptyHero, ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { GradientBox, Hero, Label, Row, Screen } from '@/components/Layout';
import { Logo } from '@/components/Logo';
import { Ring } from '@/components/Ring';
import { PostCard } from '@/components/Social';
import { T } from '@/components/Text';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const FILTERS = [
  { key: 'following', label: 'Seguindo' },
  { key: 'gym', label: 'Minha academia' },
  { key: 'challenges', label: 'Desafios' },
  { key: 'run', label: 'Corrida' },
] as const;

function TodayOnRow() {
  const t = useTheme();
  const me = useMe();
  const on = useTodayOn();
  const p = me.data?.profile;
  return (
    <View style={{ gap: 10 }} accessibilityLabel="Quem já está on hoje">
      <Label>QUEM JÁ ESTÁ ON HOJE</Label>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 6 }}>
        {p && (
          <Pressable accessibilityRole="button" accessibilityLabel="Iniciar treino" onPress={() => router.push('/iniciar-treino')} style={{ width: 64, alignItems: 'center', gap: 6 }}>
            <View style={{ width: 60, height: 60 }}>
              <Avatar initials={p.initials} url={p.avatarUrl} tone={p.avatarTone} size={60} />
              <GradientBox style={{ position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, borderWidth: 3, borderColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="plus" size={14} strokeWidth={3} />
              </GradientBox>
            </View>
            <T style={{ fontSize: 12, fontFamily: fonts.semibold }}>Você</T>
          </Pressable>
        )}
        {(on.data ?? []).map((u) => (
          <Pressable key={u.id} accessibilityRole="link" accessibilityLabel={`${u.name}, ${Math.round(u.weekFrac * 100)}% da meta da semana`} onPress={() => router.push(`/usuario/${u.id}`)} style={{ width: 64, alignItems: 'center', gap: 6 }}>
            <Avatar initials={u.initials} url={u.avatarUrl} tone={u.avatarTone} size={48} ring={u.weekFrac} />
            <T style={{ fontSize: 12, fontFamily: fonts.semibold }} numberOfLines={1}>{u.name.split(' ')[0]}</T>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const WEEKDAYS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

/** Strava-like streak: weeks in a row with training, the 7 days of this week, and a dot when a day had more than one workout. */
function StreakCard() {
  const me = useMe();
  if (!me.data) return null;
  const { week, weekStreak } = me.data;
  const left = Math.max(0, week.goal - week.done);
  const weeks = weekStreak.current;
  return (
    <Hero gap={16} pad={18}>
      <Row gap={14}>
        <View accessibilityLabel={`${weeks} ${weeks === 1 ? 'semana' : 'semanas'} seguidas com treino`} style={{ alignItems: 'center', width: 64 }}>
          <Icon name="flame" size={40} color="#FFC23D" strokeWidth={2.2} />
          <T style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 22, color: '#FFF3E3' }}>{weeks}</T>
          <T style={{ fontSize: 10, fontFamily: fonts.bold, color: '#F2D9C2' }}>{weeks === 1 ? 'SEMANA' : 'SEMANAS'}</T>
        </View>
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }} accessibilityRole="summary" accessibilityLabel={`Esta semana: ${week.done} de ${week.goal} treinos`}>
          {(week.daily ?? []).map((d, i) => {
            const on = d.count > 0;
            return (
              <View key={d.date} style={{ alignItems: 'center', gap: 6 }}>
                <T style={{ fontSize: 11, fontFamily: fonts.semibold, color: d.isToday ? '#FFC23D' : '#F2D9C2' }}>{WEEKDAYS[i]}</T>
                {on ? (
                  <GradientBox style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="check" size={15} strokeWidth={3} />
                  </GradientBox>
                ) : (
                  <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: d.isToday ? 2 : 1.5, borderColor: d.isToday ? '#FFC23D' : brand.cacauLine, opacity: d.isFuture ? 0.6 : 1 }} />
                )}
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: d.count > 1 ? '#FFC23D' : 'transparent' }} accessibilityLabel={d.count > 1 ? `${d.count} treinos` : undefined} />
              </View>
            );
          })}
        </View>
      </Row>
      <Row gap={12}>
        <T v="bodyS" color="#F2D9C2" style={{ flex: 1 }}>
          {left === 0 ? 'Meta da semana fechada. Agora é manter.' : left === 1 ? 'Falta 1 treino para fechar a semana.' : `Faltam ${left} treinos para fechar a semana.`}
        </T>
        <Button title="Treinar" icon="flame" size="m" onPress={() => router.push('/iniciar-treino')} />
      </Row>
    </Hero>
  );
}

export default function Inicio() {
  const t = useTheme();
  const toast = useToast();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('following');
  const feed = useFeed(filter);
  const unread = useUnread();
  const me = useMe();
  const refresh = () => { feed.refetch(); me.refetch(); unread.refetch(); };
  return (
    <Screen refreshing={feed.isRefetching} onRefresh={refresh}>
      <Row gap={8}>
        <View style={{ flex: 1 }}><Logo height={30} track={t.track} /></View>
        <IconButton name="comment" label={`Mensagens${unread.data?.unread ? `, ${unread.data.unread} novas` : ''}`} badge={unread.data?.unread} onPress={() => router.push('/mensagens')} />
        <IconButton name="bell" label="Notificações" onPress={() => toast('Nenhuma notificação nova.')} />
      </Row>

      <Pressable accessibilityRole="button" accessibilityLabel="Pergunte ao On: como foi a minha semana?" onPress={() => router.push('/assistente')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 12, paddingRight: 10, borderRadius: 22, backgroundColor: t.surface, borderWidth: 1.5, borderColor: '#FFC23D' }}>
        <Ring size={40} frac={0.75} stroke={14} />
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <T v="label" tone="brasa">PERGUNTE AO ON</T>
          <T style={{ fontSize: 15 }} tone="text2">Como foi a minha semana?</T>
        </View>
        <GradientBox style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}><Icon name="chev-r" size={20} strokeWidth={2.6} /></GradientBox>
      </Pressable>

      <TodayOnRow />
      <StreakCard />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
        {FILTERS.map((f) => <Chip key={f.key} label={f.label} on={filter === f.key} onPress={() => setFilter(f.key)} />)}
      </ScrollView>

      {feed.isLoading ? <Loading label="Carregando o feed…" /> : feed.isError ? <ErrorState error={feed.error} onRetry={() => feed.refetch()} /> : feed.data?.length ? (
        feed.data.map((p) => <PostCard key={p.id} post={p} />)
      ) : (
        <EmptyHero icon="users" title={filter === 'following' ? 'FEED VAZIO POR ENQUANTO' : 'NADA AQUI AINDA'}
          sub={filter === 'following' ? 'Siga amigos ou publique o seu primeiro treino para ver o feed ganhar vida.' : 'Nenhuma publicação das pessoas que você segue com esse filtro.'} />
      )}
    </Screen>
  );
}
