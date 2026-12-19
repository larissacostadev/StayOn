import { router } from 'expo-router';
import { View } from 'react-native';
import { useMe, useProDashboard } from '@/api/hooks';
import { Button } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { Glass } from '@/components/Glass';
import { OB } from '@/components/Onboarding';
import { Ring } from '@/components/Ring';
import { T } from '@/components/Text';
import { ddmm } from '@/lib/format';
import { alpha, brand, fonts } from '@/theme/tokens';

export default function ProPronto() {
  const me = useMe();
  const dash = useProDashboard();
  const pp = me.data?.profile.proProfile ?? {};
  const trial = me.data?.subscription.trialEndsAt;
  const lines: [IconName, string, string][] = [
    ['shield', 'Registro', pp.registry?.number ? 'Em análise' : 'Não informado'],
    ['card', 'Serviços ativos', String((pp.services ?? []).filter((s) => s.active).length)],
    ['cal', 'Teste grátis', trial ? `até ${ddmm(trial)}` : '—'],
    ['users', 'Clientes conectados', dash.data ? String(dash.data.clients) : '—'],
  ];
  return (
    <OB back={false} footer={<Button title="Ir para o meu painel" full onPress={() => router.replace('/pro/painel')} />}>
      <View style={{ alignItems: 'center', gap: 18, paddingTop: 30 }}>
        <Ring size={150} frac={0.25} track={alpha(brand.accent, 0.18)} stroke={12} label="Primeiros passos"><Icon name="users" size={54} color={brand.ouroDeep} /></Ring>
        <T style={{ fontFamily: fonts.display, fontSize: 46, lineHeight: 43, textAlign: 'center' }}>{'SEU ESPAÇO\nESTÁ ON.'}</T>
        <T style={{ fontSize: 16, lineHeight: 24, textAlign: 'center', maxWidth: 300 }}>Agora é montar o primeiro plano e trazer a sua turma.</T>
      </View>
      <Glass radius={22} style={{ paddingVertical: 6, paddingHorizontal: 18 }}>
        {lines.map(([icon, l, v], i) => (
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40, borderBottomWidth: i === lines.length - 1 ? 0 : 1, borderBottomColor: alpha(brand.accent, 0.14) }}>
            <Icon name={icon} size={20} color={brand.ouroDeep} />
            <T style={{ flex: 1, fontSize: 15 }} tone="text2">{l}</T>
            <T style={{ fontSize: 15, fontFamily: fonts.bold }}>{v}</T>
          </View>
        ))}
      </Glass>
    </OB>
  );
}
