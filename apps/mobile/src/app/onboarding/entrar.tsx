import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { api, setActingUser } from '@/api/client';
import { useMe, useOnboarding } from '@/api/hooks';
import { Button } from '@/components/Button';
import { Field } from '@/components/Controls';
import { OB, Title } from '@/components/Onboarding';
import { SocialButtons, OrDivider } from '@/components/SocialLogin';
import { T } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Glass } from '@/components/Glass';
import { alpha, brand, fonts } from '@/theme/tokens';

/** Test accounts: the athlete's side and the professional's side of the app. */
const DEMO = [
  { email: 'bia@email.com', who: 'Bia Martins', what: 'Aluna: treinos, feed e progresso', icon: 'flame' as const },
  { email: 'ana@email.com', who: 'Ana Prado', what: 'Profissional: clientes, treinos e dietas', icon: 'users' as const },
];

export default function Entrar() {
  const me = useMe();
  const done = useOnboarding();
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [pwd, setPwd] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setErr(null); setBusy(true);
    try {
      const r = await api<{ id: number; role: 'user' | 'pro' }>('/me/check-login', { method: 'POST', json: { email, password: pwd } });
      if (r.role === 'pro') {
        setActingUser(r.id); qc.clear();
        router.replace('/pro/painel');
        return;
      }
      setActingUser(r.id === 1 ? null : r.id); qc.clear();
      if (r.id === 1 && !me.data?.profile.onboardingDone) await done.mutateAsync({ done: true });
      router.replace('/inicio');
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <OB footer={<T center tone="text2" style={{ fontSize: 15 }}>Ainda não tem conta? <T style={{ fontSize: 15, fontFamily: fonts.bold }} tone="brasa" onPress={() => router.replace('/onboarding/cadastro')}>Criar conta</T></T>}>
      <Title>{'BOM TE VER\nDE VOLTA.'}</Title>
      <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" placeholder="voce@email.com" />
      <Field label="Senha" value={pwd} onChangeText={setPwd} secureTextEntry textContentType="password" error={err ?? undefined} />
      <Pressable style={{ alignSelf: 'flex-end' }} onPress={() => Alert.alert('Versão de demonstração', 'Use uma conta de teste: bia@email.com (aluna) ou ana@email.com (profissional), senha stayon123. A recuperação por e-mail chega junto com o login.')}>
        <T style={{ fontSize: 14, fontFamily: fonts.semibold }} tone="brasa">Esqueci minha senha</T>
      </Pressable>
      <Button title="Entrar" full loading={busy} disabled={!email || !pwd} onPress={submit} />
      <OrDivider />
      <SocialButtons />
      <View style={{ gap: 10 }}>
        <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="muted">Contas de teste · senha stayon123</T>
        {DEMO.map((a) => (
          <Pressable key={a.email} accessibilityRole="button" accessibilityLabel={`Preencher com a conta de ${a.who}`} onPress={() => { setEmail(a.email); setPwd('stayon123'); setErr(null); }}>
            <Glass radius={18} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderColor: email === a.email ? brand.accent : undefined }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(brand.accent, 0.14) }}>
                <Icon name={a.icon} size={20} color={brand.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <T style={{ fontSize: 15, fontFamily: fonts.semibold }}>{a.who}</T>
                <T style={{ fontSize: 13 }} tone="muted">{a.what}</T>
              </View>
              <T style={{ fontSize: 12 }} tone="muted">{a.email}</T>
            </Glass>
          </Pressable>
        ))}
      </View>
      <View />
    </OB>
  );
}
