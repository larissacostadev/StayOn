import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useMe, useSendEmailCode, useVerifyEmail } from '@/api/hooks';
import { Button } from '@/components/Button';
import { Field } from '@/components/Controls';
import { useToast } from '@/components/Feedback';
import { Note, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';

/** Confirms the account e-mail with the code we sent (at sign-up, or on request). */
export default function VerificarEmail() {
  const toast = useToast();
  const me = useMe();
  const send = useSendEmailCode();
  const verify = useVerifyEmail();
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string>();
  const email = me.data?.profile.email ?? '';

  const resend = () => send.mutate(undefined, {
    onSuccess: (r) => (r.verified ? (toast('Seu e-mail já está confirmado.'), router.back()) : toast(`Enviamos um código novo para ${email}.`)),
    onError: (e) => toast(e.message, 'error'),
  });
  const confirm = () => {
    if (code.replace(/[^A-Za-z0-9]/g, '').length < 8) return setErr('Digite os 8 caracteres do código');
    setErr(undefined);
    verify.mutate(code, { onSuccess: () => { toast('E-mail confirmado.'); router.back(); }, onError: (e) => setErr(e.message) });
  };

  return (
    <Screen bottom={<Button title="Confirmar e-mail" icon="check" full loading={verify.isPending} onPress={confirm} />}>
      <TopBar title="CONFIRMAR E-MAIL" />
      <T v="bodyS" tone="text2">Mandamos um código para <T style={{ fontFamily: fonts.bold }}>{email}</T>. Ele vale por 30 minutos.</T>
      <Field label="Código" value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" autoCorrect={false} textContentType="oneTimeCode" placeholder="XXXX-XXXX" maxLength={9} error={err} />
      <Pressable accessibilityRole="button" onPress={resend} disabled={send.isPending} style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
        <T style={{ fontSize: 14, fontFamily: fonts.semibold }} tone="brasa">{send.isPending ? 'Enviando…' : 'Enviar outro código'}</T>
      </Pressable>
      <Note icon="mail">Com o e-mail confirmado, você consegue recuperar a conta se esquecer a senha.</Note>
      <View />
    </Screen>
  );
}
