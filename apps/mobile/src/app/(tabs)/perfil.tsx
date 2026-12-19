import { router } from 'expo-router';
import { Pressable, Share, View } from 'react-native';
import { useAchievements, useLogout, useMe } from '@/api/hooks';
import type { IconName } from '@/components/Icon';
import { Avatar } from '@/components/Avatar';
import { Button, IconButton } from '@/components/Button';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Medal } from '@/components/Gamification';
import { ACTIVITY, Icon } from '@/components/Icon';
import { Badge, Card, H2, Hero, ListItem, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { confirmAction } from '@/lib/confirm';
import { brDate, num, todayISO } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const MODALITY_LABEL: Record<string, string> = Object.fromEntries(Object.entries(ACTIVITY).map(([k, v]) => [k, v.label]));

export default function PerfilScreen() {
  const t = useTheme();
  const toast = useToast();
  const me = useMe();
  const logout = useLogout();
  const signOut = () => confirmAction('Sair da conta?', 'Você vai precisar do e-mail e da senha para entrar de novo neste aparelho.', 'Sair', () => logout.mutate(undefined, { onSettled: () => router.replace('/onboarding') }));
  const ach = useAchievements();
  if (me.isLoading) return <Screen><Loading /></Screen>;
  if (me.isError && !me.data) return <Screen><ErrorState error={me.error} onRetry={() => me.refetch()} /></Screen>;
  const { profile: p, counts, coaches, subscription, medals } = me.data!;
  const earned = (ach.data?.all ?? []).filter((a) => a.kind === 'medal' && a.earned).slice(0, 3);
  const mods = p.modalities.map((m) => MODALITY_LABEL[m] ?? m).slice(0, 2).join(' · ');
  const daysLeft = subscription.trialEndsAt ? Math.max(0, Math.ceil((Date.parse(`${subscription.trialEndsAt.slice(0, 10)}T23:59:59`) - Date.parse(`${todayISO()}T12:00:00`)) / 864e5)) : null;
  const share = () => Share.share({ message: `Me segue no StayOn: @${p.username}` }).catch(() => {});
  const stats: [number, string][] = [[counts.activities, 'treinos'], [counts.followers, 'seguidores'], [counts.following, 'seguindo']];

  return (
    <Screen refreshing={me.isRefetching} onRefresh={() => { me.refetch(); ach.refetch(); }}>
      <TopBar title="PERFIL" back={false} right={<IconButton name="sliders" label="Minha conta" onPress={() => router.push('/conta')} />} />
      <View style={{ gap: 16 }}>
        <Row gap={16}>
          <Avatar initials={p.initials} url={p.avatarUrl} tone={p.avatarTone} size={84} ring={me.data!.week.goal ? me.data!.week.done / me.data!.week.goal : 0} />
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <T style={{ fontFamily: fonts.display, fontSize: 32, lineHeight: 32 }} numberOfLines={2}>{p.displayName}</T>
            <T style={{ fontSize: 14 }} tone="muted">@{p.username}{p.city ? ` · ${p.city}` : ''}</T>
            <Row gap={6} wrap>
              {p.showLevel ? <Badge text={p.level} gradient={brand.ouro} /> : null}
              {mods ? <Badge text={mods} /> : null}
            </Row>
          </View>
        </Row>
        <Row gap={8}>
          {stats.map(([v, l]) => (
            <View key={l} style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 18, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
              <T style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 26 }}>{num(v)}</T>
              <T style={{ fontSize: 12 }} tone="muted">{l}</T>
            </View>
          ))}
        </Row>
        <Row gap={8}>
          <Button title="Editar perfil" kind="outline" icon="edit" size="m" full onPress={() => router.push('/conta/editar')} />
          <Button title="Compartilhar" kind="ghost" icon="share" size="m" full onPress={share} />
        </Row>
      </View>

      <Pressable accessibilityRole="link" accessibilityLabel={`${medals} medalhas`} onPress={() => router.push('/conquistas')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, borderRadius: 24, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
        {earned.length ? earned.map((a) => <Medal key={a.code} size={48} icon={a.icon as IconName} label={a.title} />) : <Medal size={48} icon="medal" locked label="Nenhuma medalha ainda" />}
        <T style={{ flex: 1, textAlign: 'right', fontSize: 14, fontFamily: fonts.semibold }}>{medals === 1 ? '1 medalha' : `${medals} medalhas`}</T>
        <Icon name="chev-r" size={20} color={t.text} />
      </Pressable>

      <Hero radius={24} gap={10}>
        <Row>
          <T style={{ flex: 1, fontFamily: fonts.display, fontSize: 24, lineHeight: 26, color: brand.creme }}>StayOn PRO</T>
          {subscription.status === 'trial' && daysLeft != null ? <Badge text={`TESTE GRÁTIS · ${daysLeft} ${daysLeft === 1 ? 'DIA' : 'DIAS'}`} gradient={brand.ouro} /> : null}
        </Row>
        <T v="bodyS" color={brand.heroMuted}>Plano com personal e nutricionista, desafios virtuais e retrospectivas.</T>
        <View style={{ alignSelf: 'flex-start' }}>
          <Button title="Ver planos" size="m" onPress={() => toast('Pagamentos ainda não estão ligados nesta versão de demonstração.')} />
        </View>
      </Hero>

      <Card gap={0}>
        <H2>Ajustes</H2>
        <ListItem icon="users" title="Meus profissionais" sub={coaches.length ? coaches.map((c) => c.name).join(' · ') : 'Nenhum profissional conectado'} onPress={() => router.push('/mensagens')} />
        <ListItem icon="watch" title="Dispositivos conectados" sub="Nenhum conectado nesta versão" onPress={() => toast('Relógio e balança precisam de um build nativo. Ainda não conectados.')} />
        <ListItem icon="target" title="Metas e nível" sub={`${p.weeklyGoal} treinos por semana`} onPress={() => router.push('/conquistas')} />
        <ListItem icon="bell" title="Lembretes" sub={p.reminderSlot ? `Treino ${p.reminderSlot}` : 'Sem lembrete definido'} onPress={() => router.push('/conta/configuracoes')} />
        <ListItem icon="shield" title="Privacidade" sub={p.privacy === 'public' ? 'Perfil público' : 'Só seguidores'} onPress={() => router.push('/conta/configuracoes')} />
        <ListItem icon="card" title="Assinatura e pagamento" sub={subscription.trialEndsAt ? `Teste até ${brDate(subscription.trialEndsAt)}` : undefined} onPress={() => router.push('/conta')} />
        <ListItem icon="user" title="Minha conta" sub="Perfil, senha, dados e configurações" onPress={() => router.push('/conta')} />
        <ListItem icon="logout" title={logout.isPending ? 'Saindo…' : 'Sair'} danger last right={<View />} onPress={signOut} />
      </Card>
    </Screen>
  );
}
