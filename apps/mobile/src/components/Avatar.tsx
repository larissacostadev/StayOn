import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';
import { fileUrl } from '@/api/client';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Ring } from './Ring';
import { T } from './Text';

const TONES = (): Record<string, { colors: readonly [string, string]; text: string }> => ({
  damasco: { colors: brand.damasco, text: brand.cacauText },
  ouro: { colors: brand.ouro, text: brand.cacauText },
  brasa: { colors: brand.brasa, text: '#FFFFFF' },
  cacau: { colors: brand.cacau, text: brand.heroAccent },
});

export function Avatar({ initials, url, tone = 'damasco', size = 40, ring, label }: { initials: string; url?: string | null; tone?: string; size?: number; ring?: number; label?: string }) {
  const t = useTheme();
  const tones = TONES(); const c = tones[tone] ?? tones.damasco;
  const src = fileUrl(url);
  const inner = (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }} accessible={!!label} accessibilityLabel={label}>
      {src ? (
        <Image source={{ uri: src }} style={{ width: size, height: size }} contentFit="cover" transition={150} />
      ) : (
        <LinearGradient colors={t.mode === 'dark' && tone === 'damasco' ? t.damasco : c.colors} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontFamily: fonts.displayBold, fontSize: size * 0.42, lineHeight: size * 0.5, color: t.mode === 'dark' && tone === 'damasco' ? brand.creme : c.text }}>{initials}</T>
        </LinearGradient>
      )}
    </View>
  );
  if (ring === undefined) return inner;
  const S = size + 12;
  return (
    <Ring size={S} frac={ring} stroke={7}>
      {inner}
    </Ring>
  );
}
