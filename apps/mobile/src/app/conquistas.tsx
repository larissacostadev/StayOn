import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useAchievements, useChallenges, useJoinChallenge, useRanking } from '@/api/hooks';
import type { Challenge } from '@/api/types';
import { Button } from '@/components/Button';
import { ErrorState, Loading, Sheet, useToast } from '@/components/Feedback';
import { Medal, levelFrac } from '@/components/Gamification';
import { Icon, type IconName } from '@/components/Icon';
import { Card, GradientBox, H2, Hero, ProgressBar, Row, Screen, TopBar } from '@/components/Layout';
import { Ring } from '@/components/Ring';
import { T } from '@/components/Text';
import { ddmm, num } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export default function Conquistas() {
  const t = useTheme();
  const a = useAchievements();
  const ch = useChallenges();
  const joined = (ch.data ?? []).filter((c) => c.joined);
  // Joined challenges get the big card; with none joined, the first one does, so there is always one in view.
  const big = joined.length ? joined : (ch.data ?? []).slice(0, 1);
  const others = (ch.data ?? []).filter((c) => !big.includes(c));
  if (a.isLoading) return <Screen><TopBar title="CONQUISTAS" /><Loading /></Screen>;
  if (a.isError && !a.data) return <Screen><TopBar title="CONQUISTAS" /><ErrorState error={a.error} onRetry={() => a.refetch()} /></Screen>;
  const d = a.data!;
  const l = d.level;
  const toNext = Math.max(0, l.nextLevelXp - l.xp);
  const medals = d.all.filter((x) => x.kind === 'medal');
  const badges = d.all.filter((x) => x.kind === 'badge');
  const earnedMedals = medals.filter((m) => m.earned).length;
  return (
    <Screen refreshing={a.isRefetching} onRefresh={() => { a.refetch(); ch.refetch(); }}>
      <TopBar title="CONQUISTAS" back="/progresso" />
      <Hero pad={22} gap={16}>
        <Row gap={16}>
          <Ring size={104} frac={levelFrac(l)} track={brand.cacauLine} stroke={13} label={`${l.label}, ${num(l.xp - l.levelStartXp)} de ${num(l.nextLevelXp - l.levelStartXp)} XP para o próximo`}>
            <T style={{ fontFamily: fonts.bold, fontSize: 10, letterSpacing: 0.8, color: brand.heroAccent }}>NÍVEL</T>
            <T style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 38, color: brand.creme }}>{l.number}</T>
          </Ring>
          <View style={{ flex: 1, gap: 4 }}>
            <T style={{ fontFamily: fonts.semibold, fontSize: 13, color: brand.heroAccent }}>{`Fase ${l.tier}`}</T>
            <T style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 34, color: brand.creme }}>{l.label}</T>
            <T v="bodyS" color={brand.heroMuted}>{`Faltam ${num(toNext)} XP para o nível ${l.number + 1}.`}</T>
          </View>
        </Row>
        <View style={{ gap: 6 }}>
          <ProgressBar frac={levelFrac(l)} track={brand.cacauLine} />
          <Row>
            <T style={{ flex: 1, fontSize: 12, fontFamily: fonts.semibold, color: brand.heroMuted }}>{`${num(l.xp)} XP no total`}</T>
            <T style={{ fontSize: 12, fontFamily: fonts.semibold, color: brand.heroMuted }}>{l.nextTier ? `Fase ${l.nextTier.name} no nível ${l.nextTier.level}` : 'Fase máxima'}</T>
          </Row>
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {d.tiers.map((tr, i) => {
            const done = i < l.tierIndex; const now = i === l.tierIndex;
            return (
              <View key={tr.name} style={{ flex: 1, alignItems: 'center', gap: 6, opacity: i <= l.tierIndex ? 1 : 0.5 }}>
                {now ? (
                  <GradientBox colors={brand.ouro} style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' }}>
                    <T style={{ fontFamily: fonts.display, fontSize: 14, color: brand.cacauText }}>{tr.from}</T>
                  </GradientBox>
                ) : (
                  <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: done ? brand.heroAccent : brand.cacauLine }}>
                    {done ? <Icon name="check" size={16} color={brand.heroAccent} strokeWidth={3} /> : <T style={{ fontFamily: fonts.display, fontSize: 14, color: brand.creme }}>{tr.from}</T>}
                  </View>
                )}
                <T style={{ fontSize: 10, fontFamily: fonts.semibold, color: brand.creme, textAlign: 'center' }} numberOfLines={1} adjustsFontSizeToFit>{tr.name}</T>
              </View>
            );
          })}
        </View>
      </Hero>

      <Card gap={10}>
        <H2>Como ganhar XP</H2>
        {([['dumbbell', `+${d.xpRules.activity} XP`, 'a cada treino registrado'], ['clock', `+${d.xpRules.perTenMinutes} XP`, 'a cada 10 minutos ativos'], ['medal', `+${d.xpRules.achievement} XP`, 'a cada medalha ou selo conquistado']] as [IconName, string, string][]).map(([ic, xp, what]) => (
          <Row key={what} gap={12}>
            <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={18} color={t.text} /></View>
            <T style={{ fontFamily: fonts.bold, fontSize: 15, width: 64 }}>{xp}</T>
            <T v="bodyS" tone="text2" style={{ flex: 1 }}>{what}</T>
          </Row>
        ))}
      </Card>

      {ch.isLoading ? <Loading /> : big.map((c) => <ChallengeCard key={c.id} c={c} />)}

      <Card gap={18}>
        <H2 right={<T style={{ fontSize: 14, fontFamily: fonts.bold }}>{earnedMedals} de {medals.length}</T>}>Medalhas</H2>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 }}>
          {medals.map((m) => (
            <View key={m.code} style={{ width: '33.33%', alignItems: 'center', gap: 8, paddingHorizontal: 4 }}>
              <Medal size={78} icon={m.icon as IconName} locked={!m.earned} label={m.title} />
              <T style={{ fontSize: 13, fontFamily: fonts.semibold, textAlign: 'center', color: m.earned ? t.text : t.muted }}>{m.title}</T>
            </View>
          ))}
        </View>
      </Card>

      {badges.length ? (
        <Card gap={18}>
          <H2>Selos</H2>
          <Row gap={8} wrap>
            {badges.map((b) => (
              <View key={b.code} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: t.surface2, opacity: b.earned ? 1 : 0.5 }}
                accessibilityLabel={`${b.title}${b.earned ? '' : ' (ainda não conquistado)'}`}>
                <Icon name={b.icon as IconName} size={16} color={t.text} />
                <T style={{ fontSize: 13, fontFamily: fonts.semibold }}>{b.title}</T>
              </View>
            ))}
          </Row>
        </Card>
      ) : null}

      {others.length ? (
        <Card gap={4}>
          <H2>Outros desafios</H2>
          {others.map((c, i) => <OtherChallenge key={c.id} c={c} first={i === 0} />)}
        </Card>
      ) : null}
    </Screen>
  );
}

/** Challenges the person has not joined: one compact row each, below the medals. */
function OtherChallenge({ c, first }: { c: Challenge; first: boolean }) {
  const t = useTheme();
  const toast = useToast();
  const join = useJoinChallenge();
  return (
    <Row gap={12} style={{ paddingVertical: 10, borderTopWidth: first ? 0 : 1, borderTopColor: t.divider }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontFamily: fonts.bold, fontSize: 15 }}>{c.title}</T>
        <T v="caption" tone="muted" numberOfLines={2}>{`${c.description} Até ${ddmm(c.endsAt)}.`}</T>
      </View>
      <Button title="Participar" size="m" loading={join.isPending}
        onPress={() => join.mutate({ id: c.id, join: true }, { onSuccess: () => toast('Você está no desafio. Bora!'), onError: (e) => toast(e.message, 'error') })} />
    </Row>
  );
}

function ChallengeCard({ c }: { c: Challenge }) {
  const toast = useToast();
  const join = useJoinChallenge();
  const [open, setOpen] = useState(false);
  const ranking = useRanking(open ? c.id : 0);
  const dark = brand.cacauText;
  return (
    <GradientBox colors={brand.damasco} style={{ gap: 14, padding: 20, borderRadius: 28 }}>
      <Row>
        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: brand.cacau[0] }}><T style={{ fontSize: 12, fontFamily: fonts.bold, color: brand.heroAccent }}>DESAFIO VIRTUAL</T></View>
        <View style={{ flex: 1 }} />
        <T style={{ fontSize: 13, fontFamily: fonts.semibold, color: dark }}>até {ddmm(c.endsAt)}</T>
      </Row>
      <Row gap={14} style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 8 }}>
          <T style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 29, color: dark }}>{c.title}</T>
          <T v="bodyS" color={dark}>{c.description}</T>
        </View>
        {c.physicalMedal ? (
          <GradientBox colors={brand.cacau} style={{ width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' }}><Icon name="box" size={32} color={brand.heroAccent} /></GradientBox>
        ) : null}
      </Row>
      {c.joined ? (
        <View style={{ gap: 6 }}>
          <Row>
            <T style={{ flex: 1, fontSize: 13, fontFamily: fonts.bold, color: dark }}>{num(c.progressKm, 1)} de {num(c.goalKm)} km</T>
            <T style={{ fontSize: 13, fontFamily: fonts.semibold, color: dark }}>{num(c.participants)} {c.participants === 1 ? 'pessoa' : 'pessoas'}</T>
          </Row>
          <ProgressBar frac={c.progressKm / c.goalKm} track="rgba(46, 20, 10, 0.12)" colors={brand.cacau} />
        </View>
      ) : null}
      {c.joined ? (
        <Button title="Ver ranking do desafio" kind="dark" icon="users" full onPress={() => setOpen(true)} />
      ) : (
        <Button title="Participar do desafio" kind="dark" icon="flame" full loading={join.isPending}
          onPress={() => join.mutate({ id: c.id, join: true }, { onSuccess: () => toast('Você está no desafio. Bora!'), onError: (e) => toast(e.message, 'error') })} />
      )}
      <Sheet visible={open} onClose={() => setOpen(false)} title="RANKING">
        {ranking.isLoading ? <Loading /> : (ranking.data ?? []).map((r) => (
          <RankRow key={r.position} pos={r.position} name={r.name} km={r.progressKm} me={r.me} goal={c.goalKm} />
        ))}
        <Button title="Sair do desafio" kind="danger" size="m" onPress={() => confirmLeave(c, join, toast, () => setOpen(false))} />
      </Sheet>
    </GradientBox>
  );
}

function confirmLeave(c: Challenge, join: ReturnType<typeof useJoinChallenge>, toast: (s: string, k?: 'ok' | 'error') => void, done: () => void) {
  Alert.alert('Sair do desafio?', 'Seu progresso neste desafio será apagado.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Sair', style: 'destructive', onPress: () => join.mutate({ id: c.id, join: false }, { onSuccess: () => { toast('Você saiu do desafio.'); done(); }, onError: (e) => toast(e.message, 'error') }) },
  ]);
}

function RankRow({ pos, name, km, me, goal }: { pos: number; name: string; km: number; me: boolean; goal: number }) {
  const t = useTheme();
  return (
    <Row gap={12} style={{ minHeight: 48, borderBottomWidth: 1, borderBottomColor: t.divider }}>
      <T style={{ width: 28, fontFamily: fonts.display, fontSize: 20 }} tone="muted">{pos}</T>
      <T style={{ flex: 1, fontSize: 15, fontFamily: me ? fonts.bold : fonts.body }}>{me ? `${name} (você)` : name}</T>
      <T style={{ fontFamily: fonts.displayBold, fontSize: 18 }}>{num(km, 1)} km</T>
      {km >= goal ? <Icon name="check" size={18} color={t.okText} strokeWidth={3} /> : null}
    </Row>
  );
}
