import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { brand } from '@/theme/tokens';

/** Background of the onboarding: soft blobs of sunrise orange, violet and purple over a light or deep base. */
export function Aurora({ dark }: { dark?: boolean }) {
  const t = useTheme();
  const d = dark ?? t.mode === 'dark';
  const base = d ? brand.glassDarkBg : brand.glassLightBg;
  const blobs: [string, string, number, number, number][] = d
    ? [['a', brand.blobOrange2, 0.05, 0.02, 0.55], ['b', brand.auroraMid, 0.95, 0.22, 0.5], ['c', brand.violet, 0.3, 0.75, 0.6], ['d', brand.accentDeep, 0.9, 1.0, 0.45]]
    : [['a', brand.blobOrange, 0.02, 0.0, 0.55], ['b', brand.accentSoft2, 1.0, 0.18, 0.45], ['c', brand.blobViolet, 0.2, 0.8, 0.42], ['d', brand.heroAccent, 0.95, 1.0, 0.4]];
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: base }]} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          {blobs.map(([id, c, , , o]) => (
            <RadialGradient key={id} id={id} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={c} stopOpacity={o} />
              <Stop offset="1" stopColor={c} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {blobs.map(([id, , x, y]) => <Rect key={id} x={x * 100 - 70} y={y * 100 - 45} width={140} height={90} fill={`url(#${id})`} />)}
      </Svg>
    </View>
  );
}

/** Frosted card: blur of what is behind, a translucent fill and a hairline light border. */
export function Glass({ children, style, radius = 22, strong }: { children?: ReactNode; style?: ViewStyle | ViewStyle[]; radius?: number; strong?: boolean }) {
  const t = useTheme();
  const d = t.mode === 'dark';
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden', borderWidth: 1, borderColor: t.border }, style]}>
      {Platform.OS === 'android' ? null : <BlurView intensity={d ? 30 : 40} tint={d ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: strong ? t.surface2 : t.surface }]} />
      {children}
    </View>
  );
}
