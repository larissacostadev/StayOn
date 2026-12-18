import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';

let gid = 0;

/** The brand "O": progress ring that starts at the top and runs clockwise. Full ring only for achievements. */
export function Ring({ size, frac, stroke = 12, track, colors = ['#FFC23D', '#FFA21A'], children, label }: {
  size: number; frac: number; stroke?: number; track?: string; colors?: readonly [string, string]; children?: ReactNode; label?: string;
}) {
  const t = useTheme();
  const id = `rg${++gid}`;
  const r = 50 - stroke / 2 - 1;
  const C = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, frac));
  return (
    <View style={{ width: size, height: size }} accessible={!!label} accessibilityLabel={label}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        <Circle cx={50} cy={50} r={r} fill="none" stroke={track ?? t.track} strokeWidth={stroke} />
        {f > 0 && (
          <Circle cx={50} cy={50} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={`${C * f} ${C}`} transform="rotate(-90 50 50)" />
        )}
      </Svg>
      {children ? <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>{children}</View> : null}
    </View>
  );
}
