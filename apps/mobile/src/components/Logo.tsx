import { View } from 'react-native';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Ring } from './Ring';
import { T } from './Text';

/** Compact wordmark: "Stay" + progress ring O + "n" (Saira Condensed Black). */
export function Logo({ height = 30, color, track }: { height?: number; color?: string; track?: string }) {
  const t = useTheme();
  const o = Math.round(height * 0.74);
  const c = color ?? t.text;
  const style = { fontFamily: fonts.display, fontSize: height, lineHeight: height * 1.1, letterSpacing: height * 0.018, color: c };
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="StayOn" style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      <T style={style}>Stay</T>
      <View style={{ marginHorizontal: 1, marginBottom: height * 0.14 }}><Ring size={o} frac={0.75} stroke={17} track={track} /></View>
      <T style={style}>n</T>
    </View>
  );
}
