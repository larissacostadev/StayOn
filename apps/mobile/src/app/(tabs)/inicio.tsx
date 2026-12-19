import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useFeed, useMe, useUnread } from '@/api/hooks';
import type { WeekDay } from '@/api/types';
import { Button, IconButton } from '@/components/Button';
import { EmptyHero, ErrorState, Loading, useToast } from '@/components/Feedback';
import { ACTIVITY, Icon } from '@/components/Icon';
import { GradientBox, Hero, Row, Screen } from '@/components/Layout';
import { Logo } from '@/components/Logo';
import { Ring } from '@/components/Ring';
import { PostCard } from '@/components/Social';
import { T } from '@/components/Text';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const WEEKDAYS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const WEEKDAY_NAMES = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

/** Flame with the number of weeks in a row inside, as in the design. */
function StreakFlame({ weeks }: { weeks: number }) {
  return (
    <View style={{ width: 58, alignItems: 'center', gap: 4 }}>
      <View style={{ width: 54, height: 62 }}>
        <Svg width={54} height={62} viewBox="0 0 24 26">
          <Defs>
            <LinearGradient id="streakFlame" x1="0.3" y1="0" x2="0.7" y2="1">
              <Stop offset="0" stopColor={brand.heroAccent} />
              <Stop offset="1" stopColor={brand.brasaSolid} />
            </LinearGradient>
          </Defs>
          <Path d="M12 25c-5.2 0-9-3.7-9-8.6 0-6 4.8-8.4 6-14.4 2.4 2.4 3.6 4.8 3.6 7.2 1.2 0 2.4-1.2 2.4-3.6 2.4 2.4 4.8 6 4.8 10.8 0 4.9-2.6 8.6-7.8 8.6z" fill="url(#streakFlame)" />
        </Svg>
        <T style={{ position: 'absolute', left: 0, right: 0, top: 25, textAlign: 'center', fontFamily: fonts.display, fontSize: 26, lineHeight: 28, color: brand.cacauText }}>{weeks}</T>
      </View>
      <T style={{ fontFamily: fonts.display, fontSize: 15, lineHeight: 16, color: brand.heroAccent }}>{weeks === 1 ? 'SEMANA' : 'SEMANAS'}</T>
    </View>
  );
}

function StreakDay({ d, i }: { d: WeekDay; i: number }) {
  const types = d.types ?? [];
  const first = types[0] ? ACTIVITY[types[0]] ?? ACTIVITY.other : null;
  const dayNum = String(Number(d.date.slice(8, 10)));
  const what = first ? (d.count > 1 ? `${d.count} treinos` : first.label.toLowerCase()) : d.isToday ? 'ainda sem treino' : d.isFuture ? '' : 'sem treino';
  const label = `${WEEKDAY_NAMES[i]}${d.isToday ? ', hoje' : ''}${what ? `: ${what}` : ''}`;
  return (
    <View accessible accessibilityLabel={label} style={{ alignItems: 'center', gap: 8 }}>
      {first ? (
        <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: brand.creme, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={first.icon} size={17} strokeWidth={2.2} color={brand.cacauText} />
          {d.count > 1 && <View style={{ position: 'absolute', top: -4, right: -4, width: 13, height: 13, borderRadius: 7, backgroundColor: brand.heroAccent, borderWidth: 3, borderColor: brand.darkSurface }} />}
        </View>
      ) : (
        <View style={{ width: 32, height: 32, borderRadius: 16, borderWidth: d.isToday ? 2 : 1.5, borderColor: d.isToday ? brand.heroAccent : brand.cacauLine, alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontSize: 13, fontFamily: fonts.semibold, color: d.isToday ? brand.heroAccent : brand.heroFaint }}>{dayNum}</T>
        </View>
      )}
      <T style={{ fontSize: 12, fontFamily: fonts.bold, color: d.isToday ? brand.heroAccent : brand.heroFaint }}>{WEEKDAYS[i]}</T>
    </View>
  );
}

/** Weeks in a row with training, this week's days with the activity of each, and what is left for the weekly goal. */
function StreakCard() {
  const me = useMe();
  if (!me.data) return null;
  const { week, weekStreak } = me.data;
  const left = Math.max(0, week.goal - week.done);
  const weeks = weekStreak.current;
  return (
    <Hero gap={16} pad={18}>
      <View accessibilityLabel={`Sua sequência: ${weeks} ${weeks === 1 ? 'semana seguida' : 'semanas seguidas'}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <StreakFlame weeks={weeks} />
        <View style={{ flex: 1, minWidth: 0, gap: 12 }}>
          <T style={{ fontSize: 13, fontFamily: fonts.bold, color: brand.heroMuted }}>Sua sequência</T>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {(week.daily ?? []).map((d, i) => <StreakDay key={d.date} d={d} i={i} />)}
          </View>
        </View>
      </View>
      <Row gap={12} style={{ paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,243,227,0.12)' }}>
        <T style={{ flex: 1, fontSize: 14, lineHeight: 20, color: brand.heroMuted }}>
          {left === 0 ? 'Meta da semana fechada. Agora é manter.' : (
            <>Falta{left === 1 ? '' : 'm'} <T style={{ fontSize: 14, fontFamily: fonts.bold, color: brand.creme }}>{left} {left === 1 ? 'treino' : 'treinos'}</T> para fechar a meta da semana.</>
          )}
        </T>
        <Button title="Treinar" icon="flame" size="m" onPress={() => router.push('/iniciar-treino')} />
      </Row>
    </Hero>
  );
}

export default function Inicio() {
  const t = useTheme();
  const toast = useToast();
  const feed = useFeed('following');
  const unread = useUnread();
  const me = useMe();
  const refresh = () => { feed.refetch(); me.refetch(); unread.refetch(); };
  return (
    <Screen refreshing={feed.isRefetching} onRefresh={refresh} header={
      // Fixed at the top: notifications on the left, logo in the middle, search and messages on the right.
      <Row gap={8} style={{ justifyContent: 'space-between' }}>
        <View style={{ position: 'absolute', left: 0, right: 0, alignItems: 'center' }} pointerEvents="none"><Logo height={28} track={t.track} /></View>
        <IconButton name="bell" label="Notificações" onPress={() => toast('Nenhuma notificação nova.')} />
        <Row gap={8}>
          <IconButton name="search" label="Buscar pessoas" onPress={() => router.push('/busca')} />
          <IconButton name="comment" label={`Mensagens${unread.data?.unread ? `, ${unread.data.unread} novas` : ''}`} badge={unread.data?.unread} onPress={() => router.push('/mensagens')} />
        </Row>
      </Row>
    }>

      <Pressable accessibilityRole="button" accessibilityLabel="Pergunte ao On: como foi a minha semana?" onPress={() => router.push('/assistente')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 12, paddingRight: 10, borderRadius: 22, backgroundColor: t.surface, borderWidth: 1.5, borderColor: brand.heroAccent }}>
        <Ring size={40} frac={0.75} stroke={14} />
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <T v="label" tone="brasa">PERGUNTE AO ON</T>
          <T style={{ fontSize: 15 }} tone="text2">Como foi a minha semana?</T>
        </View>
        <GradientBox style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}><Icon name="chev-r" size={20} strokeWidth={2.6} /></GradientBox>
      </Pressable>

      <StreakCard />

      {feed.isLoading ? <Loading label="Carregando o feed…" /> : (feed.isError && !feed.data) ? <ErrorState error={feed.error} onRetry={() => feed.refetch()} /> : feed.data?.length ? (
        feed.data.map((p) => <PostCard key={p.id} post={p} />)
      ) : (
        <EmptyHero icon="users" title="FEED VAZIO POR ENQUANTO" sub="Siga amigos ou publique o seu primeiro treino para ver o feed ganhar vida." />
      )}
    </Screen>
  );
}
