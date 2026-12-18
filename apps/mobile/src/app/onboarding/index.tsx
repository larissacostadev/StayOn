import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { T } from '@/components/Text';
import { brand, fonts } from '@/theme/tokens';

/**
 * O1 Boas-vindas. The design reserves a photo mosaic; no photos were supplied yet, so each tile shows its
 * sport on the design's tint. Drop real photos in assets/welcome and swap the tiles (see README).
 */
const TILES: [IconName, string, number, number, number, number, string][] = [
  ['run', 'Corrida na rua', 0, 0, 0.605, 0.45, '#FBD6C6'], ['dumbbell', 'Academia', 0.613, 0, 0.387, 0.222, '#F6CBDD'],
  ['bike', 'Bike', 0.613, 0.226, 0.387, 0.224, '#FDE3D6'], ['swim', 'Natação', 0, 0.454, 0.387, 0.237, '#E9D4F5'], ['users', 'Treino em grupo', 0.395, 0.454, 0.605, 0.237, '#F3DCC2'],
];

export default function BoasVindas() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: '#231019' }}>
      {TILES.map(([icon, label, x, y, w, h, tint]) => (
        <View key={label} accessibilityLabel={label} style={{ position: 'absolute', left: x * width, top: y * height, width: w * width - 3, height: h * height - 3, backgroundColor: tint, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Icon name={icon} size={36} color="#8A7280" />
          <T style={{ fontSize: 13, fontFamily: fonts.semibold, color: '#8A7280' }}>{label}</T>
        </View>
      ))}
      <LinearGradient colors={['rgba(32,13,6,0)', 'rgba(32,13,6,0.85)', '#231019']} locations={[0, 0.55, 1]} style={{ position: 'absolute', left: 0, right: 0, top: height * 0.39, height: height * 0.36 }} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: height * 0.72, bottom: 0, backgroundColor: '#231019' }} />
      <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 24, gap: 22 }}>
        <View style={{ gap: 14 }}>
          <Logo height={64} color="#FFF4F0" track={brand.cacauLine} />
          <T style={{ fontSize: 18, lineHeight: 27, color: '#EBCFDD' }}>Treino, corrida, dieta e a sua turma num lugar só. Para você não desligar.</T>
        </View>
        <Button title="Criar conta" full onPress={() => router.push('/onboarding/cadastro')} />
        <Pressable accessibilityRole="button" onPress={() => router.push('/onboarding/entrar')} style={{ height: 52, borderRadius: 999, borderWidth: 1.5, borderColor: 'rgba(255,243,227,0.35)', alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontSize: 16, fontFamily: fonts.semibold, color: '#FFF4F0' }}>Já tenho conta</T>
        </Pressable>
      </View>
    </View>
  );
}
