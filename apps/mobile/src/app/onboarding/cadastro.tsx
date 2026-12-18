import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useMe } from '@/api/hooks';
import { Button } from '@/components/Button';
import { CheckCircle, Field } from '@/components/Controls';
import { OB, Title } from '@/components/Onboarding';
import { OrDivider, SocialButtons } from '@/components/SocialLogin';
import { T } from '@/components/Text';
import { useDraft } from '@/lib/onboarding';
import { fonts } from '@/theme/tokens';

export default function Cadastro() {
  const { d, set } = useDraft();
  const me = useMe();
  const [pwd, setPwd] = useState('');
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => { if (me.data && !d.email) set({ email: me.data.profile.email, displayName: me.data.profile.displayName.split(' ')[0] }); }, [me.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => {
    const e: Record<string, string> = {};
    if (d.displayName.trim().length < 2) e.name = 'Como podemos te chamar?';
    if (!/^\S+@\S+\.\S+$/.test(d.email.trim())) e.email = 'E-mail inválido';
    if (pwd.length < 8) e.pwd = 'Mínimo de 8 caracteres';
    if (!terms) e.terms = 'Aceite os termos para continuar';
    setErrors(e);
    if (!Object.keys(e).length) router.push('/onboarding/quem');
  };
  return (
    <OB footer={<Button title="Continuar" full onPress={next} />}>
      <Title sub="Leva menos de 2 minutos.">CRIE SUA CONTA</Title>
      <SocialButtons />
      <OrDivider label="ou com e-mail" />
      <Field label="Como você quer ser chamada?" value={d.displayName} onChangeText={(v) => set({ displayName: v })} error={errors.name} textContentType="givenName" />
      <Field label="E-mail" value={d.email} onChangeText={(v) => set({ email: v })} keyboardType="email-address" autoCapitalize="none" error={errors.email} textContentType="emailAddress" />
      <Field label="Senha" value={pwd} onChangeText={setPwd} secureTextEntry textContentType="newPassword" error={errors.pwd} hint="Mínimo de 8 caracteres." />
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: terms }} onPress={() => setTerms((v) => !v)} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <CheckCircle on={terms} size={22} />
        <T style={{ flex: 1, fontSize: 14, lineHeight: 20 }} tone="text2">Li e aceito os <T style={{ fontSize: 14, fontFamily: fonts.bold }} tone="brasa">Termos de uso</T> e a <T style={{ fontSize: 14, fontFamily: fonts.bold }} tone="brasa">Política de privacidade</T>.</T>
      </Pressable>
      {errors.terms ? <T v="caption" tone="brasa">{errors.terms}</T> : null}
      <T v="caption" tone="muted">Versão de demonstração: estes dados personalizam a conta de teste. A senha passa a valer quando o login for ligado.</T>
      <View />
    </OB>
  );
}
