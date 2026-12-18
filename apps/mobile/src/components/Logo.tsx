import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { brand, alpha, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { T } from './Text';

const SUN = [255, 138, 61], PINK = [240, 86, 138], PLUM = [162, 67, 154];
const mix = (a: number[], b: number[], k: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
/** Brand gradient (sunrise → pulse → plum) at position k of 0..1. */
const grad = (k: number) => (k < 0.55 ? mix(SUN, PINK, k / 0.55) : mix(PINK, PLUM, (k - 0.55) / 0.45));

/** The "O" of the wordmark: 30 dots, three quarters lit along the brand gradient, white knob where it stops. */
export function LogoRing({ size, track }: { size: number; track?: string }) {
  const t = useTheme();
  const n = 30, on = Math.round(n * 0.75);
  const at = (i: number) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; return [50 + 40 * Math.cos(a), 50 + 40 * Math.sin(a)]; };
  const [kx, ky] = at(on - 1);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {Array.from({ length: n }, (_, i) => {
        const [x, y] = at(i);
        return i < on
          ? <Circle key={i} cx={x} cy={y} r={3.6} fill={grad(i / (on - 1))} />
          : <Circle key={i} cx={x} cy={y} r={2} fill={track ?? (t.mode === 'light' ? alpha(brand.cacauText, 0.2) : 'rgba(255,255,255,0.3)')} />;
      })}
      <Circle cx={kx} cy={ky} r={7} fill="#FFFFFF" stroke={alpha(brand.cacauText, 0.12)} strokeWidth={1} />
    </Svg>
  );
}

/** Wordmark: "Stay" + dotted-ring O + "n" in Outfit SemiBold. The name is always StayOn. */
export function Logo({ height = 30, color, track }: { height?: number; color?: string; track?: string }) {
  const t = useTheme();
  const o = Math.round(height * 0.74);
  const c = color ?? t.text;
  const style = { fontFamily: fonts.display, fontSize: height, lineHeight: height * 1.15, letterSpacing: -height * 0.035, color: c };
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="StayOn" style={{ flexDirection: 'row', alignItems: 'center' }}>
      <T style={style}>Stay</T>
      <View style={{ marginLeft: height * 0.03, marginRight: height * 0.02, marginTop: height * 0.09 }}><LogoRing size={o} track={track} /></View>
      <T style={style}>n</T>
    </View>
  );
}
