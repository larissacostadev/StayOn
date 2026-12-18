import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { Card, Divider, GradientBox } from '@/components/Layout';
import { OB, Title } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';

function Perm({ icon, title, sub }: { icon: IconName; title: string; sub: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}>
      <GradientBox style={{ width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={26} /></GradientBox>
      <View style={{ flex: 1, gap: 3 }}>
        <T style={{ fontSize: 17, fontFamily: fonts.bold }}>{title}</T>
        <T v="bodyS" tone="text2">{sub}</T>
      </View>
    </View>
  );
}

export default function Permissoes() {
  const [busy, setBusy] = useState(false);
  const allow = async () => {
    setBusy(true);
    try { await Location.requestForegroundPermissionsAsync(); } catch { /* the user can allow later */ } finally { setBusy(false); }
    router.push('/onboarding/pronto');
  };
  return (
    <OB step={9} footer={
      <>
        <Button title="Permitir" full loading={busy} onPress={allow} />
        <Pressable accessibilityRole="button" onPress={() => router.push('/onboarding/pronto')} style={{ padding: 12, alignItems: 'center' }}>
          <T style={{ fontSize: 15, fontFamily: fonts.semibold }} tone="text2">Agora não</T>
        </Pressable>
      </>
    }>
      <Title sub="O celular vai perguntar em seguida. Explicamos antes para que servem.">{'DUAS PERMISSÕES\nE PRONTO.'}</Title>
      <Card gap={18}>
        <Perm icon="nav" title="Localização durante o treino" sub="Para desenhar o percurso e medir distância e pace. Só quando um treino estiver rolando." />
        <Divider />
        <Perm icon="bell" title="Notificações" sub={'Lembrete nos seus dias, recado do seu personal e quando alguém disser "Tá on" para você. (O envio de notificações chega numa próxima versão.)'} />
      </Card>
    </OB>
  );
}
