import { router } from 'expo-router';
import { useState } from 'react';
import { Share, View } from 'react-native';
import { api } from '@/api/client';
import { useDeleteAccount, useMe } from '@/api/hooks';
import { Button } from '@/components/Button';
import { Field } from '@/components/Controls';
import { useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { confirmAction } from '@/lib/confirm';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** Account deletion: what goes away, a chance to download a copy, then the password. */
export default function ExcluirConta() {
  const t = useTheme();
  const toast = useToast();
  const me = useMe();
  const del = useDeleteAccount();
  const [pwd, setPwd] = useState('');
  const [err, setErr] = useState<string>();
  const isPro = me.data?.profile.role === 'pro';

  const exportData = async () => {
    try {
      const data = await api<unknown>('/me/export');
      await Share.share({ message: JSON.stringify(data, null, 2), title: 'Meus dados do StayOn' });
    } catch (e) { toast((e as Error).message, 'error'); }
  };
  const submit = () => {
    if (!pwd) return setErr('Digite sua senha');
    setErr(undefined);
    confirmAction('Excluir a conta para sempre?', 'Não dá para desfazer.', 'Excluir', () => del.mutate(pwd, {
      onSuccess: () => router.replace('/onboarding'),
      onError: (e) => setErr(e.message),
    }));
  };
  const items = [
    'Perfil, foto, treinos, séries e atividades',
    'Medidas, refeições, fotos de pratos e água',
    'Publicações, comentários, curtidas e conversas individuais',
    isPro ? 'Seus alunos e pacientes, planos e arquivos que você enviou' : 'Vínculo com seu personal e nutricionista e os arquivos sobre você',
    'Conversas com o assistente e aparelhos conectados',
  ];

  return (
    <Screen bottom={<Button title="Excluir minha conta" icon="trash" full loading={del.isPending} onPress={submit} />}>
      <TopBar title="EXCLUIR CONTA" />
      <T v="bodyS" tone="text2">Ao excluir, apagamos na hora a sua conta e tudo ligado a ela:</T>
      <View style={{ gap: 10 }}>
        {items.map((x) => (
          <Row key={x} gap={10} style={{ alignItems: 'flex-start' }}>
            <Icon name="x" size={18} color={t.brasaText} />
            <T style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{x}</T>
          </Row>
        ))}
      </View>
      <Note icon="download">
        <T v="bodyS">Quer guardar uma cópia antes? <T style={{ fontSize: 14, fontFamily: fonts.bold }} tone="brasa" onPress={exportData}>Baixar meus dados</T></T>
      </Note>
      <T v="caption" tone="muted">Cópias de segurança do servidor são substituídas em até 14 dias. Mensagens que você mandou em grupos também são apagadas.</T>
      <Field label="Digite sua senha para confirmar" value={pwd} onChangeText={setPwd} secureTextEntry textContentType="password" error={err} />
      <View />
    </Screen>
  );
}
