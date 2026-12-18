import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ApiError } from '@/api/client';
import { useForgotPassword, useLogout, useResetPassword } from '@/api/hooks';
import { useSession } from '@/api/session';
import { Button } from '@/components/Button';
import { Field } from '@/components/Controls';
import { useToast } from '@/components/Feedback';
import { Note } from '@/components/Layout';
import { OB, Title } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';

/** Password recovery: e-mail → code sent by e-mail → new password. */
export default function EsqueciSenha() {
  const params = useLocalSearchParams<{ email?: string }>();
  const toast = useToast();
  const forgot = useForgotPassword();
  const reset = useResetPassword();
  const logout = useLogout();
  const { session } = useSession();
  const [email, setEmail] = useState(params.email ?? '');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [pwd, setPwd] = useState('');
  const [conf, setConf] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const send = () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErrors({ email: 'E-mail inválido' });
    setErrors({});
    forgot.mutate({ email: email.trim() }, { onSuccess: () => setSent(true), onError: (e) => setErrors({ email: e.message }) });
  };
  const save = () => {
    const e: Record<string, string> = {};
    if (code.replace(/[^A-Za-z0-9]/g, '').length < 8) e.code = 'Digite os 8 caracteres do código';
    if (pwd.length < 8) e.password = 'Mínimo de 8 caracteres';
    if (pwd !== conf) e.confirm = 'As senhas não são iguais';
    setErrors(e);
    if (Object.keys(e).length) return;
    reset.mutate({ email: email.trim(), code, password: pwd }, {
      onSuccess: async (r) => {
        toast(r.message);
        // All sessions were closed on the server, this one included.
        if (session) await logout.mutateAsync();
        router.replace('/onboarding/entrar');
      },
      onError: (err) => {
        if (err instanceof ApiError && err.details?.length) setErrors(Object.fromEntries(err.details.map((d) => [d.path ?? 'code', d.message])));
        else setErrors({ code: err.message });
      },
    });
  };

  if (!sent) {
    return (
      <OB footer={<Button title="Enviar código" icon="mail" full loading={forgot.isPending} onPress={send} />}>
        <Title sub="Vamos mandar um código para o seu e-mail. Com ele você cria uma senha nova.">ESQUECI MINHA SENHA</Title>
        <Field label="E-mail da conta" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" placeholder="voce@email.com" error={errors.email} />
        <View />
      </OB>
    );
  }
  return (
    <OB footer={<Button title="Criar nova senha" icon="key" full loading={reset.isPending} onPress={save} />}>
      <Title sub={`Se existir uma conta com ${email.trim()}, o código chegou por e-mail. Ele vale por 30 minutos.`}>CONFIRA SEU E-MAIL</Title>
      <Field label="Código" value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" autoCorrect={false} textContentType="oneTimeCode" placeholder="XXXX-XXXX" maxLength={9} error={errors.code} />
      <Field label="Nova senha" value={pwd} onChangeText={setPwd} secureTextEntry autoCapitalize="none" textContentType="newPassword" hint="Mínimo de 8 caracteres, com letras e números." error={errors.password} />
      <Field label="Confirmar nova senha" value={conf} onChangeText={setConf} secureTextEntry autoCapitalize="none" textContentType="newPassword" error={errors.confirm} />
      <Note icon="shield">Ao trocar a senha, todos os aparelhos conectados à sua conta saem e precisam entrar de novo.</Note>
      <Pressable accessibilityRole="button" onPress={() => { setCode(''); send(); }} style={{ alignSelf: 'center', padding: 8 }}>
        <T style={{ fontSize: 14, fontFamily: fonts.semibold }} tone="brasa">{forgot.isPending ? 'Enviando…' : 'Não chegou? Enviar outro código'}</T>
      </Pressable>
      <View />
    </OB>
  );
}
