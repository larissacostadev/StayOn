import { router } from 'expo-router';
import { Alert, View } from 'react-native';
import { useLogout, useRevokeOtherSessions, useRevokeSession, useSessions } from '@/api/hooks';
import { Button } from '@/components/Button';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Group, ListItem, Note, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';

const when = (iso: string) => {
  const d = new Date(`${iso.replace(' ', 'T')}Z`);
  const min = Math.round((Date.now() - d.getTime()) / 60_000);
  if (min < 2) return 'agora';
  if (min < 60) return `há ${min} min`;
  if (min < 60 * 24) return `há ${Math.round(min / 60)} h`;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
};

/** Devices where the account is open: close one, all the others, or this one. */
export default function Aparelhos() {
  const toast = useToast();
  const q = useSessions();
  const revoke = useRevokeSession();
  const others = useRevokeOtherSessions();
  const logout = useLogout();
  const list = q.data ?? [];
  const hasOthers = list.some((s) => !s.current);

  const closeOne = (id: string, device: string) => Alert.alert(`Sair do ${device}?`, 'Esse aparelho vai precisar entrar de novo.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Sair', style: 'destructive', onPress: () => revoke.mutate(id, { onSuccess: () => toast(`${device} saiu da sua conta.`), onError: (e) => toast(e.message, 'error') }) },
  ]);
  const closeOthers = () => Alert.alert('Sair de todos os outros aparelhos?', 'Só este aparelho continua com a conta aberta.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Sair dos outros', style: 'destructive', onPress: () => others.mutate(undefined, { onSuccess: (r) => toast(r.closed ? `${r.closed} ${r.closed === 1 ? 'aparelho saiu' : 'aparelhos saíram'}.` : 'Nenhum outro aparelho estava conectado.'), onError: (e) => toast(e.message, 'error') }) },
  ]);
  const closeThis = () => Alert.alert('Sair da conta neste aparelho?', undefined, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Sair', style: 'destructive', onPress: () => logout.mutate(undefined, { onSettled: () => router.replace('/onboarding') }) },
  ]);

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()} bottom={hasOthers ? <Button title="Sair de todos os outros aparelhos" icon="logout" kind="outline" full loading={others.isPending} onPress={closeOthers} /> : undefined}>
      <TopBar title="APARELHOS CONECTADOS" />
      <Note icon="shield">Não reconhece algum aparelho? Saia dele e troque a sua senha.</Note>
      {q.isLoading ? <Loading label="Buscando aparelhos…" /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <Group title="ONDE A SUA CONTA ESTÁ ABERTA">
          {list.map((s, i) => (
            <ListItem key={s.id} icon="phone" title={s.current ? `${s.device} · este aparelho` : s.device}
              sub={`Entrou em ${new Date(`${s.createdAt.replace(' ', 'T')}Z`).toLocaleDateString('pt-BR')} · último uso ${when(s.lastUsedAt)}`}
              onPress={() => (s.current ? closeThis() : closeOne(s.id, s.device))} right={<T v="caption" tone="brasa">Sair</T>} last={i === list.length - 1} />
          ))}
        </Group>
      )}
      <View />
    </Screen>
  );
}
