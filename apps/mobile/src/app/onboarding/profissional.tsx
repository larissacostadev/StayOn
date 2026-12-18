import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';
import { useInvite, useOnboarding } from '@/api/hooks';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Row } from '@/components/Layout';
import { OB, RadioCard, Title } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { useDraft } from '@/lib/onboarding';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export default function Profissional() {
  const t = useTheme();
  const toast = useToast();
  const from = useLocalSearchParams<{ from?: string }>().from;
  const { d, set } = useDraft();
  const code = d.inviteCode.trim().toUpperCase();
  const inv = useInvite(d.coachMode === 'code' ? code : '');
  const link = useOnboarding();
  useEffect(() => { set({ coachName: inv.data ? inv.data.name : null }); }, [inv.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const found = d.coachMode === 'code' && !!inv.data;
  const first = inv.data?.name.split(' ')[0];

  const next = () => {
    if (from === 'plano') {
      if (!found) return;
      return link.mutate({ inviteCode: code, done: true }, { onSuccess: () => { toast(`Conectado com ${inv.data!.name}.`); router.back(); }, onError: (e) => toast(e.message, 'error') });
    }
    if (d.coachMode === 'find') toast('A busca de profissionais chega numa próxima versão. Você pode conectar um depois pelo código.');
    router.push('/onboarding/dispositivos');
  };
  const label = d.coachMode === 'code' ? (found ? `Conectar com ${first}` : 'Digite um código válido') : 'Continuar';

  return (
    <OB step={from === 'plano' ? undefined : 6} footer={<Button title={label} full disabled={d.coachMode === 'code' && !found} loading={link.isPending} onPress={next} />}>
      <Title sub="Profissional no app = treino e dieta chegando direto aqui.">VOCÊ TREINA COM ALGUÉM?</Title>
      <RadioCard icon="users" title="Já tenho personal ou nutricionista" sub="Digite o código que ele te passou e o plano entra no app." on={d.coachMode === 'code'} onPress={() => set({ coachMode: 'code' })}>
        {d.coachMode === 'code' ? (
          <View style={{ gap: 8 }}>
            <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Código de convite</T>
            <TextInput value={d.inviteCode} onChangeText={(v) => set({ inviteCode: v.toUpperCase() })} autoCapitalize="characters" autoCorrect={false} placeholder="ABC-1234" placeholderTextColor={t.faint} accessibilityLabel="Código de convite"
              style={{ height: 54, borderRadius: 16, backgroundColor: t.surface, borderWidth: 1, borderColor: t.borderStrong, paddingHorizontal: 16, fontFamily: fonts.displayBold, fontSize: 20, letterSpacing: 1.6, color: t.text }} />
            {inv.isFetching ? <ActivityIndicator color={brand.ouroDeep} /> : inv.data ? (
              <Row gap={10} style={{ padding: 10, borderRadius: 14, backgroundColor: t.surfaceSunk }}>
                <Avatar initials={inv.data.initials} tone={inv.data.tone} size={36} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontSize: 14, fontFamily: fonts.bold }}>{inv.data.name}</T>
                  <T style={{ fontSize: 12 }} tone="muted">{inv.data.title}</T>
                </View>
                <Row gap={4}><Icon name="check" size={14} color={t.okText} strokeWidth={3} /><T style={{ fontSize: 12, fontFamily: fonts.bold, color: t.okText }}>Encontrada</T></Row>
              </Row>
            ) : code.length >= 6 && inv.isError ? <T v="caption" tone="brasa">{(inv.error as Error).message}</T> : <T v="caption" tone="muted">Na demonstração, use ANA-4821 (personal) ou RAF-1180 (nutricionista).</T>}
          </View>
        ) : null}
      </RadioCard>
      {from === 'plano' ? null : (
        <>
          <RadioCard icon="search" title="Quero encontrar um profissional" sub="Personal, treinador de corrida ou nutricionista perto de você ou online." on={d.coachMode === 'find'} onPress={() => set({ coachMode: 'find' })} />
          <RadioCard icon="flame" title="Vou treinar por conta própria" sub="Você monta seus treinos ou usa planos prontos do StayOn." on={d.coachMode === 'self'} onPress={() => set({ coachMode: 'self' })} />
        </>
      )}
    </OB>
  );
}
