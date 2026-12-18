import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { setActingUser } from '@/api/client';
import { fetchDemoAccounts } from '@/api/hooks';
import { Button } from '@/components/Button';
import { useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { Glass } from '@/components/Glass';
import { OB, Title } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { useDraft } from '@/lib/onboarding';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

function Big({ icon, title, sub, on, onPress }: { icon: IconName; title: string; sub: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  const inner = (
    <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        {on ? <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={26} color="#FFFFFF" /></View>
          : <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={26} color={t.text} /></View>}
        {on ? <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={15} strokeWidth={3} color={brand.accentDeep} /></View>
          : <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: t.borderStrong }} />}
      </View>
      <T style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 28, color: on ? brand.creme : t.text }}>{title}</T>
      <T style={{ fontSize: 15, lineHeight: 22, color: on ? 'rgba(255,255,255,0.9)' : t.muted }}>{sub}</T>
    </>
  );
  const st = { gap: 14, padding: 20, borderRadius: 24 };
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress}>
      {on ? <LinearGradient colors={brand.aurora} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st}>{inner}</LinearGradient> : <Glass radius={24} style={st}>{inner}</Glass>}
    </Pressable>
  );
}

export default function Quem() {
  const { d } = useDraft();
  const toast = useToast();
  const qc = useQueryClient();
  const [role, setRole] = useState<'user' | 'pro'>('user');
  const [busy, setBusy] = useState(false);
  const next = async () => {
    if (role === 'user') return router.push('/onboarding/modalidades');
    setBusy(true);
    try {
      const pro = (await fetchDemoAccounts()).find((a) => a.role === 'pro');
      if (!pro) throw new Error('Conta de profissional de demonstração não encontrada. Rode npm run seed.');
      setActingUser(pro.id);
      qc.clear();
      router.push('/pro/profissao');
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };
  return (
    <OB step={1} footer={<Button title="Continuar" full loading={busy} onPress={next} />}>
      <Title sub="Dá para mudar depois nos ajustes.">{`OI${d.displayName ? `, ${d.displayName.trim()}` : ''}.\nCOMO VOCÊ VAI USAR O StayOn?`}</Title>
      <Big icon="flame" title="QUERO TREINAR" sub="Registrar treinos, seguir um plano, acompanhar meu progresso e treinar com a minha turma." on={role === 'user'} onPress={() => setRole('user')} />
      <Big icon="users" title="SOU PROFISSIONAL" sub="Personal, treinador ou nutricionista. Quero montar planos e acompanhar as pessoas que atendo." on={role === 'pro'} onPress={() => setRole('pro')} />
      {role === 'pro' ? <T v="caption" tone="muted">Na demonstração, o lado profissional abre com a conta de teste da Ana Prado.</T> : null}
    </OB>
  );
}
