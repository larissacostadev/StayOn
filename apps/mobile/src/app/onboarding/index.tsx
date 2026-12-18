import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { T } from '@/components/Text';
import { alpha, brand, fonts } from '@/theme/tokens';

/** O1 Boas-vindas: full-bleed photo; its lower third is plain gradient, which holds the logo and buttons. */
export default function BoasVindas() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: brand.cacau[0] }}>
      <Image source={require('../../../assets/welcome/login.jpg')} contentFit="cover" contentPosition="top" style={{ position: 'absolute', left: 0, top: 0, width, height }} accessibilityIgnoresInvertColors />
      <LinearGradient colors={[alpha(brand.cacau[0], 0), alpha(brand.cacau[0], 0.55)]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: height * 0.42 }} />
      <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 24, gap: 22 }}>
        <View style={{ gap: 14 }}>
          <Logo height={64} color={brand.creme} track="rgba(255,255,255,0.35)" />
          <T style={{ fontSize: 18, lineHeight: 27, color: brand.creme }}>Treino, corrida, dieta e a sua turma num lugar só. Para você não desligar.</T>
        </View>
        <Button title="Criar conta" full onPress={() => router.push('/onboarding/cadastro')} />
        <Pressable accessibilityRole="button" onPress={() => router.push('/onboarding/entrar')} style={{ height: 52, borderRadius: 999, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)', backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontSize: 16, fontFamily: fonts.semibold, color: brand.creme }}>Já tenho conta</T>
        </Pressable>
      </View>
    </View>
  );
}
