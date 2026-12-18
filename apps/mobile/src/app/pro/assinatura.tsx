import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/Button';
import { Radio } from '@/components/Controls';
import { Icon } from '@/components/Icon';
import { Badge, Row } from '@/components/Layout';
import { OB, Title } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { useProStep } from '@/lib/pro';
import { brand, fonts } from '@/theme/tokens';
import { Glass } from '@/components/Glass';
import { useTheme } from '@/theme/ThemeProvider';

const PLANS: ['start' | 'pro' | 'equipe', string, string, string, string[], string?][] = [
  ['start', 'START', 'até 10 clientes', 'R$ 49', ['Planos de treino e dieta', 'Chat com clientes']],
  ['pro', 'PRO', 'até 40 clientes', 'R$ 99', ['Tudo do Start', 'Painel de evolução e alertas', 'Cobrança pelo app'], 'MAIS ESCOLHIDO'],
  ['equipe', 'EQUIPE', 'ilimitado', 'R$ 249', ['Tudo do Pro', 'Até 5 profissionais', 'Desafios para a sua turma']],
];

export default function Assinatura() {
  const t = useTheme();
  const { pp, submit, saving } = useProStep();
  const [plan, setPlan] = useState<'start' | 'pro' | 'equipe'>('pro');
  useEffect(() => { if (pp.plan) setPlan(pp.plan); }, [pp.plan]);
  return (
    <OB step={6} total={7} footer={<Button title="Começar 7 dias grátis" full loading={saving} onPress={() => submit({ plan }, () => router.push('/pro/convite'))} />}>
      <Title sub="7 dias grátis em qualquer plano. Cancela quando quiser. Valores de exemplo.">SUA ASSINATURA StayOn PRO</Title>
      <View style={{ gap: 10 }}>
        {PLANS.map(([k, name, lim, price, feats, tag]) => {
          const on = plan === k;
          const sub = on ? 'rgba(255,255,255,0.9)' : t.muted;
          const inner = (
            <>
              <Row gap={8}>
                <T style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 25, color: on ? brand.creme : t.text }}>{name}</T>
                {tag ? <Badge text={tag} bg={on ? '#FFFFFF' : undefined} color={on ? brand.accentDeep : undefined} gradient={on ? undefined : brand.ouro} /> : null}
                <View style={{ flex: 1 }} />
                <Radio on={on} light={on} />
              </Row>
              <Row gap={6} style={{ alignItems: 'baseline' }}>
                <T style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 31, color: on ? brand.creme : t.text }}>{price}</T>
                <T style={{ fontSize: 13, color: sub }}>/ mês · {lim}</T>
              </Row>
              <View style={{ gap: 4 }}>
                {feats.map((f) => <Row key={f} gap={6}><Icon name="check" size={14} color={on ? '#FFFFFF' : brand.accent} strokeWidth={3} /><T style={{ fontSize: 13, color: sub }}>{f}</T></Row>)}
              </View>
            </>
          );
          const st = { gap: 10, padding: 18, borderRadius: 22 };
          return (
            <Pressable key={k} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setPlan(k)}>
              {on ? <LinearGradient colors={brand.aurora} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st}>{inner}</LinearGradient> : <Glass radius={22} style={st}>{inner}</Glass>}
            </Pressable>
          );
        })}
      </View>
      <T v="bodyS" tone="text2" center>Hoje você paga R$ 0. Pagamentos ainda não estão ligados nesta demonstração.</T>
    </OB>
  );
}
