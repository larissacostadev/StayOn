import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { brand } from '@/theme/tokens';

let gid = 0;

/** The brand "O": progress ring that starts at the top and runs clockwise. Full ring only for achievements. */
export function Ring({ size, frac, stroke = 12, track, colors = [brand.heroAccent, brand.accent], children, label }: {
  size: number; frac: number; stroke?: number; track?: string; colors?: readonly [string, string]; children?: ReactNode; label?: string;
}) {
  const t = useTheme();
  const id = `rg${++gid}`;
  const r = 50 - stroke / 2 - 1;
  const C = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, frac));
  if (size >= 72) return <DotRing size={size} frac={f} track={track} colors={colors} label={label}>{children}</DotRing>;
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

/**
 * Big rings are drawn as a dotted arc: faint dots for the track, bigger dots for the progress and a knob
 * at the end, like a gauge made of light.
 */
function DotRing({ size, frac, track, colors, children, label }: { size: number; frac: number; track?: string; colors: readonly [string, string]; children?: ReactNode; label?: string }) {
  const t = useTheme();
  const id = `dr${++gid}`;
  const n = Math.max(28, Math.round(size / 3.2));
  const r = 44;
  const on = Math.round(n * frac);
  const dots = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a), on: i < on };
  });
  const end = on > 0 ? dots[Math.min(on, n) - 1] : null;
  const trackColor = track ?? t.track;
  return (
    <View style={{ width: size, height: size }} accessible={!!label} accessibilityLabel={label}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        {dots.map((d, i) => <Circle key={i} cx={d.x} cy={d.y} r={d.on ? 2.6 : 1.5} fill={d.on ? `url(#${id})` : trackColor} />)}
        {end ? <Circle cx={end.x} cy={end.y} r={5} fill="#FFFFFF" stroke={colors[1]} strokeWidth={2.5} /> : null}
      </Svg>
      {children ? <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>{children}</View> : null}
    </View>
  );
}
