import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/Button';
import { useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { Card, Note } from '@/components/Layout';
import { OB, Title } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const DEVICES: [IconName, string, string][] = [['watch', 'Relógio ou pulseira', 'Mi Band, Apple Watch, Garmin…'], ['scale', 'Balança inteligente', 'Peso, gordura e massa muscular'], ['heart', 'Saúde do celular', 'Apple Saúde ou Health Connect'], ['bt', 'Cinta cardíaca', 'Batimentos mais precisos']];

export default function Dispositivos() {
  const t = useTheme();
  const toast = useToast();
  const go = () => router.push('/onboarding/corpo');
  return (
    <OB step={7} skip={go} footer={<Button title="Continuar" full onPress={go} />}>
      <Title sub="Seus treinos e pesagens entram sozinhos. Nada de anotar.">CONECTE SEUS APARELHOS</Title>
      <Card pad={16} gap={4}>
        {DEVICES.map(([icon, title, sub], i) => (
          <View key={title} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderBottomWidth: i === DEVICES.length - 1 ? 0 : 1, borderBottomColor: t.divider }}>
            <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={24} color={t.text} /></View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <T style={{ fontSize: 16, fontFamily: fonts.bold }}>{title}</T>
              <T v="caption" tone="muted">{sub}</T>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Conectar ${title}`} onPress={() => toast('Conexão com aparelhos precisa de um build nativo do app. Fica para a próxima etapa.')}
              style={{ height: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: t.surface2, justifyContent: 'center' }}>
              <T style={{ fontSize: 14, fontFamily: fonts.semibold }}>Conectar</T>
            </Pressable>
          </View>
        ))}
      </Card>
      <Note icon="shield">Você escolhe o que entra. Dá para desconectar a qualquer momento.</Note>
    </OB>
  );
}
