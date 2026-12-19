import { router } from 'expo-router';
import { Pressable, Share, View } from 'react-native';
import { api } from '@/api/client';
import { useLogout, useMe, useSessions } from '@/api/hooks';
import { Avatar } from '@/components/Avatar';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Group, ListItem, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { confirmAction } from '@/lib/confirm';
import { brDate } from '@/lib/format';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const since = (iso: string | null) => {
  if (!iso) return 'Ainda não alterada';
  const days = Math.floor((Date.now() - Date.parse(`${iso}T12:00:00`)) / 864e5);
  if (days < 1) return 'Alterada hoje';
  if (days < 31) return `Última troca há ${days} ${days === 1 ? 'dia' : 'dias'}`;
  const m = Math.floor(days / 30);
  return `Última troca há ${m} ${m === 1 ? 'mês' : 'meses'}`;
};

export default function MinhaConta() {
  const t = useTheme();
  const toast = useToast();
  const me = useMe();
  const sessions = useSessions();
  const logout = useLogout();
  if (me.isLoading) return <Screen><TopBar title="MINHA CONTA" /><Loading /></Screen>;
  if (me.isError && !me.data) return <Screen><TopBar title="MINHA CONTA" /><ErrorState error={me.error} onRetry={() => me.refetch()} /></Screen>;
  const { profile: p, subscription, week } = me.data!;
  const n = p.notifications;
  const notifSub = [n.reminders && 'Lembretes', n.messages && 'mensagens', n.reactions && 'curtidas'].filter(Boolean).join(', ') || 'Desligadas';
  const exportData = async () => {
    try {
      const data = await api<unknown>('/me/export');
      await Share.share({ message: JSON.stringify(data, null, 2), title: 'Meus dados do StayOn' });
    } catch (e) { toast((e as Error).message, 'error'); }
  };
  const signOut = () => confirmAction('Sair da conta?', 'Você vai precisar do e-mail e da senha para entrar de novo neste aparelho.', 'Sair', () => logout.mutate(undefined, { onSettled: () => router.replace('/onboarding') }));
  const devices = sessions.data?.length;

  return (
    <Screen>
      <TopBar title="MINHA CONTA" />
      <Pressable accessibilityRole="button" onPress={() => router.push('/conta/editar')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 24, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
        <Avatar initials={p.initials} url={p.avatarUrl} tone={p.avatarTone} size={60} ring={week.goal ? week.done / week.goal : 0} />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <T style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 23 }} numberOfLines={1}>{p.displayName}</T>
          <T style={{ fontSize: 13 }} tone="muted" numberOfLines={1}>{p.email} · @{p.username}</T>
          <T style={{ fontSize: 13, fontFamily: fonts.bold }} tone="brasa">Editar perfil</T>
        </View>
        <Icon name="chev-r" size={20} color={t.muted} />
      </Pressable>
      <Group title="PERFIL">
        <ListItem icon="user" title="Editar perfil" sub="Foto, nome, bio e modalidades" onPress={() => router.push('/conta/editar')} />
        <ListItem icon="edit" title="Dados pessoais" sub="E-mail, telefone, nascimento, endereço" onPress={() => router.push('/conta/dados')} last />
      </Group>
      <Group title="SEGURANÇA">
        {!p.emailVerified ? <ListItem icon="mail" title="Confirmar e-mail" sub={`${p.email} ainda não foi confirmado`} onPress={() => router.push('/conta/verificar-email')} /> : null}
        <ListItem icon="key" title="Alterar senha" sub={since(p.passwordChangedAt)} onPress={() => router.push('/conta/senha')} />
        <ListItem icon="phone" title="Aparelhos conectados" sub={devices ? `${devices} ${devices === 1 ? 'aparelho' : 'aparelhos'} com a sua conta aberta` : 'Ver onde a sua conta está aberta'} onPress={() => router.push('/conta/sessoes')} last />
      </Group>
      <Group title="CONFIGURAÇÕES">
        <ListItem icon="moon" title="Aparência" sub={{ light: 'Claro', dark: 'Escuro', auto: 'Automático' }[p.theme]} onPress={() => router.push('/conta/configuracoes')} />
        <ListItem icon="bell" title="Notificações" sub={notifSub} onPress={() => router.push('/conta/configuracoes')} />
        <ListItem icon="lock" title="Privacidade" sub={`${p.privacy === 'public' ? 'Perfil público' : 'Só seguidores'}${p.hideRouteEnds ? ' · início e fim escondidos' : ''}`} onPress={() => router.push('/conta/configuracoes')} />
        <ListItem icon="globe" title="Unidades e idioma" sub={`${p.unitsDistance} · ${p.unitsWeight} · Português`} onPress={() => router.push('/conta/configuracoes')} last />
      </Group>
      <Group title="CONTA">
        <ListItem icon="card" title="Assinatura" sub={subscription.trialEndsAt ? `StayOn Pro · teste grátis até ${brDate(subscription.trialEndsAt)}` : subscription.plan} onPress={() => toast('Pagamentos ainda não estão ligados nesta versão de demonstração.')} />
        <ListItem icon="download" title="Baixar meus dados" sub="Treinos, medidas e perfil em um arquivo" onPress={exportData} />
        <ListItem icon="shield" title="Privacidade e dados" sub="Permissões, termos e política" onPress={() => router.push('/conta/privacidade')} />
        <ListItem icon="logout" title={logout.isPending ? 'Saindo…' : 'Sair da conta'} danger last right={<View />} onPress={signOut} />
      </Group>
      <Pressable accessibilityRole="button" onPress={() => router.push('/conta/excluir')} style={{ alignSelf: 'center', padding: 8 }}>
        <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="muted">Excluir conta</T>
      </Pressable>
    </Screen>
  );
}
