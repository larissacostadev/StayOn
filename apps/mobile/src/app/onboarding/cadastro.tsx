import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ApiError } from '@/api/client';
import { useRegister } from '@/api/hooks';
import { useSession } from '@/api/session';
import { Button } from '@/components/Button';
import { CheckCircle, Field } from '@/components/Controls';
import { OB, Title } from '@/components/Onboarding';
import { OrDivider, SocialButtons } from '@/components/SocialLogin';
import { T } from '@/components/Text';
import { useDraft } from '@/lib/onboarding';
import { fonts } from '@/theme/tokens';

export default function Cadastro() {
  const { d, set } = useDraft();
  const register = useRegister();
  const { session } = useSession();
  const [pwd, setPwd] = useState('');
  const [terms, setTerms] = useState(false);
  const [health, setHealth] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const next = () => {
    const e: Record<string, string> = {};
    if (d.displayName.trim().length < 2) e.name = 'Como podemos te chamar?';
    if (!/^\S+@\S+\.\S+$/.test(d.email.trim())) e.email = 'E-mail inválido';
    if (pwd.length < 8) e.pwd = 'Mínimo de 8 caracteres';
    else if (!/\p{L}/u.test(pwd) || !/\d/.test(pwd)) e.pwd = 'Misture letras e números';
    if (!terms) e.terms = 'Aceite os termos para continuar';
    if (!health) e.health = 'Autorize o uso dos dados de saúde para continuar';
    setErrors(e);
    if (Object.keys(e).length) return;
    if (session) return router.push('/onboarding/quem'); // account already created: just continue
    register.mutate({ email: d.email.trim(), password: pwd, displayName: d.displayName.trim(), acceptTerms: true, acceptHealth: true }, {
      onSuccess: () => router.push('/onboarding/quem'),
      onError: (err) => {
        const map: Record<string, string> = { password: 'pwd', displayName: 'name', email: 'email', acceptTerms: 'terms', acceptHealth: 'health' };
        if (err instanceof ApiError && err.details?.length) setErrors(Object.fromEntries(err.details.map((x) => [map[x.path ?? ''] ?? 'pwd', x.message])));
        else setErrors({ email: err.message });
      },
    });
  };
  return (
    <OB footer={<Button title="Continuar" full loading={register.isPending} onPress={next} />}>
      <Title sub="Leva menos de 2 minutos.">CRIE SUA CONTA</Title>
      <SocialButtons />
      <OrDivider label="ou com e-mail" />
      <Field label="Como você quer ser chamada?" value={d.displayName} onChangeText={(v) => set({ displayName: v })} error={errors.name} textContentType="givenName" />
      <Field label="E-mail" value={d.email} onChangeText={(v) => set({ email: v })} keyboardType="email-address" autoCapitalize="none" error={errors.email} textContentType="emailAddress" />
      <Field label="Senha" value={pwd} onChangeText={setPwd} secureTextEntry textContentType="newPassword" error={errors.pwd} hint="Mínimo de 8 caracteres, com letras e números." />
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: terms }} onPress={() => setTerms((v) => !v)} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <CheckCircle on={terms} size={22} />
        <T style={{ flex: 1, fontSize: 14, lineHeight: 20 }} tone="text2">Li e aceito os <Link href="/legal/termos"><T style={{ fontSize: 14, fontFamily: fonts.bold }} tone="brasa">Termos de uso</T></Link> e a <Link href="/legal/privacidade"><T style={{ fontSize: 14, fontFamily: fonts.bold }} tone="brasa">Política de privacidade</T></Link>.</T>
      </Pressable>
      {errors.terms ? <T v="caption" tone="brasa">{errors.terms}</T> : null}
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: health }} onPress={() => setHealth((v) => !v)} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <CheckCircle on={health} size={22} />
        <T style={{ flex: 1, fontSize: 14, lineHeight: 20 }} tone="text2">Autorizo o StayOn a usar meus dados de saúde (peso, medidas, refeições e exames) para acompanhar minha evolução. Posso desligar quando quiser.</T>
      </Pressable>
      {errors.health ? <T v="caption" tone="brasa">{errors.health}</T> : null}
      {errors.email && !/inválido/.test(errors.email) ? <T v="caption" tone="brasa">{errors.email}</T> : null}
      <View />
    </OB>
  );
}
