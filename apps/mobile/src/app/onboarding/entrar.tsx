import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { api } from '@/api/client';
import { useMe, useOnboarding } from '@/api/hooks';
import { Button } from '@/components/Button';
import { Field } from '@/components/Controls';
import { OB, Title } from '@/components/Onboarding';
import { SocialButtons, OrDivider } from '@/components/SocialLogin';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';

export default function Entrar() {
  const me = useMe();
  const done = useOnboarding();
  const [email, setEmail] = useState('');
  const [pwd, setPwd] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setErr(null); setBusy(true);
    try {
      await api('/me/check-login', { method: 'POST', json: { email, password: pwd } });
      if (!me.data?.profile.onboardingDone) await done.mutateAsync({ done: true });
      router.replace('/inicio');
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <OB footer={<T center tone="text2" style={{ fontSize: 15 }}>Ainda não tem conta? <T style={{ fontSize: 15, fontFamily: fonts.bold }} tone="brasa" onPress={() => router.replace('/onboarding/cadastro')}>Criar conta</T></T>}>
      <Title>{'BOM TE VER\nDE VOLTA.'}</Title>
      <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" placeholder="voce@email.com" />
      <Field label="Senha" value={pwd} onChangeText={setPwd} secureTextEntry textContentType="password" error={err ?? undefined} />
      <Pressable style={{ alignSelf: 'flex-end' }} onPress={() => Alert.alert('Versão de demonstração', 'Use a conta de teste: bia@email.com e a senha stayon123. A recuperação por e-mail chega junto com o login.')}>
        <T style={{ fontSize: 14, fontFamily: fonts.semibold }} tone="brasa">Esqueci minha senha</T>
      </Pressable>
      <Button title="Entrar" full loading={busy} disabled={!email || !pwd} onPress={submit} />
      <OrDivider />
      <SocialButtons />
      <View />
    </OB>
  );
}
