import { LinearGradient } from 'expo-linear-gradient';
import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { API_URL } from '@/api/client';
import { useMe } from '@/api/hooks';
import { useSession } from '@/api/session';
import { Button } from '@/components/Button';
import { Ring } from '@/components/Ring';
import { T } from '@/components/Text';
import { brand } from '@/theme/tokens';

/** Entry gate: without a session, the welcome screen; signed in, onboarding until it is done, then Início (or the pro panel). */
export default function Index() {
  const { session } = useSession();
  const me = useMe();
  if (!session) return <Redirect href="/onboarding" />;
  if (me.data) return <Redirect href={me.data.profile.onboardingDone ? (me.data.profile.role === 'pro' ? '/pro/painel' : '/inicio') : '/onboarding/quem'} />;
  return (
    <LinearGradient colors={brand.cacau} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 18 }}>
      <Ring size={120} frac={0.75} track={brand.cacauLine} stroke={13} />
      {me.isError ? (
        <View style={{ gap: 12, alignItems: 'center' }}>
          <T v="h2" color={brand.creme} center>SEM CONEXÃO COM A API</T>
          <T v="bodyS" color={brand.heroMuted} center>{(me.error as Error).message}</T>
          <T v="caption" color={brand.heroFaint} center>Endereço usado: {API_URL}</T>
          <Button title="Tentar de novo" onPress={() => me.refetch()} loading={me.isFetching} />
        </View>
      ) : null}
    </LinearGradient>
  );
}
