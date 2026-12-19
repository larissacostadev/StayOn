import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ActivityIndicator, Linking, Pressable, Share, View } from 'react-native';
import { useProDashboard } from '@/api/hooks';
import { Button } from '@/components/Button';
import { useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { Card, Row } from '@/components/Layout';
import { OB, Title } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export default function Convite() {
  const t = useTheme();
  const toast = useToast();
  const dash = useProDashboard();
  const ready = !!dash.data?.invite;
  const code = dash.data?.invite ?? '—';
  const msg = `Bora treinar comigo no StayOn! No cadastro, use o código ${code} e o seu plano entra direto no app.`;
  const ways: [IconName, string, string, () => void][] = [
    ['comment', 'Enviar por WhatsApp', 'Mensagem pronta com o código', () => Linking.openURL(`whatsapp://send?text=${encodeURIComponent(msg)}`).catch(() => Share.share({ message: msg }))],
    ['users', 'Importar contatos', 'Escolha quem convidar', () => Share.share({ message: msg })],
    ['image', 'QR code para a academia', 'Imprima e cole no mural', () => toast('O QR code para impressão chega numa próxima versão.')],
  ];
  const go = () => router.push('/pro/pronto');
  return (
    <OB step={7} total={7} skip={go} footer={<Button title="Continuar" full onPress={go} />}>
      <Title sub="Seus clientes de hoje entram em minutos.">TRAGA A SUA TURMA</Title>
      <LinearGradient colors={brand.aurora} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ alignItems: 'center', gap: 14, padding: 24, borderRadius: 26 }}>
        <T v="label" color="#FFFFFF">SEU CÓDIGO DE CONVITE</T>
        {dash.isLoading ? <ActivityIndicator color={brand.creme} style={{ height: 56 }} accessibilityLabel="Carregando o código" /> : <T style={{ fontFamily: fonts.display, fontSize: 54, lineHeight: 56, letterSpacing: 3, color: brand.creme }} selectable>{code}</T>}
        {dash.isError ? <T v="bodyS" color="#FFFFFF" center onPress={() => dash.refetch()}>{`${dash.error.message} Toque para tentar de novo.`}</T> : null}
        <T v="bodyS" color="rgba(255,255,255,0.9)" center>Quem digitar esse código no cadastro já entra no seu plano.</T>
        <Row gap={8}>
          <Button title="Copiar" size="m" icon="plan" disabled={!ready} onPress={() => Clipboard.setStringAsync(code).then(() => toast('Código copiado.'))} />
          <Button title="Compartilhar" kind="ghost" size="m" icon="share" disabled={!ready} onPress={() => Share.share({ message: msg })} />
        </Row>
      </LinearGradient>
      <Card pad={16} gap={0}>
        {ways.map(([icon, title, sub, fn], i) => (
          <Pressable key={title} accessibilityRole="button" onPress={fn} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderBottomWidth: i === ways.length - 1 ? 0 : 1, borderBottomColor: t.divider }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color={t.text} /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <T style={{ fontSize: 15, fontFamily: fonts.bold }}>{title}</T>
              <T v="caption" tone="muted">{sub}</T>
            </View>
            <Icon name="chev-r" size={20} color={t.muted} />
          </Pressable>
        ))}
      </Card>
    </OB>
  );
}
