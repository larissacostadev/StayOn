import { router } from 'expo-router';
import { View } from 'react-native';
import { useMe, useProDashboard } from '@/api/hooks';
import { Button } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { OB } from '@/components/Onboarding';
import { Ring } from '@/components/Ring';
import { T } from '@/components/Text';
import { ddmm, todayISO } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';

export default function ProPronto() {
  const me = useMe();
  const dash = useProDashboard();
  const pp = me.data?.profile.proProfile ?? {};
  const trial = me.data?.subscription.trialEndsAt ?? todayISO();
  const lines: [IconName, string, string][] = [
    ['shield', 'Registro', pp.registry?.number ? 'Em análise' : 'Não informado'],
    ['card', 'Serviços ativos', String((pp.services ?? []).filter((s) => s.active).length)],
    ['cal', 'Teste grátis', `até ${ddmm(trial)}`],
    ['users', 'Clientes conectados', String(dash.data?.clients ?? 0)],
  ];
  return (
    <OB dark back={false} footer={<Button title="Ir para o meu painel" full onPress={() => router.replace('/pro/painel')} />}>
      <View style={{ alignItems: 'center', gap: 18, paddingTop: 30 }}>
        <Ring size={150} frac={0.25} track={brand.cacauLine} stroke={12} label="Primeiros passos"><Icon name="users" size={54} color="#FFB38A" /></Ring>
        <T style={{ fontFamily: fonts.display, fontSize: 46, lineHeight: 43, color: '#FFF4F0', textAlign: 'center' }}>{'SEU ESPAÇO\nESTÁ ON.'}</T>
        <T style={{ fontSize: 16, lineHeight: 24, color: '#EBCFDD', textAlign: 'center', maxWidth: 300 }}>Agora é montar o primeiro plano e trazer a sua turma.</T>
      </View>
      <View style={{ paddingVertical: 6, paddingHorizontal: 18, borderRadius: 22, backgroundColor: 'rgba(255,243,227,0.05)', borderWidth: 1, borderColor: 'rgba(255,243,227,0.1)' }}>
        {lines.map(([icon, l, v], i) => (
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40, borderBottomWidth: i === lines.length - 1 ? 0 : 1, borderBottomColor: 'rgba(255,243,227,0.1)' }}>
            <Icon name={icon} size={20} color="#FFB38A" />
            <T style={{ flex: 1, fontSize: 15, color: '#EBCFDD' }}>{l}</T>
            <T style={{ fontSize: 15, fontFamily: fonts.bold, color: '#FFF4F0' }}>{v}</T>
          </View>
        ))}
      </View>
    </OB>
  );
}
