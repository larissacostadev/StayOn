import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

type Variant = 'displayXl' | 'display' | 'h1' | 'h2' | 'number' | 'body' | 'bodyS' | 'caption' | 'label' | 'button' | 'strong';

const V: Record<Variant, TextStyle> = {
  displayXl: { fontFamily: fonts.display, fontSize: 92, lineHeight: 84 },
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 38, textTransform: 'uppercase' },
  h1: { fontFamily: fonts.display, fontSize: 34, lineHeight: 36, textTransform: 'uppercase' },
  h2: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26 },
  number: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  bodyS: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.7, textTransform: 'uppercase' },
  button: { fontFamily: fonts.semibold, fontSize: 16 },
  strong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
};

export type TProps = TextProps & { v?: Variant; color?: string; tone?: 'text' | 'text2' | 'muted' | 'brasa' | 'inverse'; center?: boolean; size?: number };

export function T({ v = 'body', color, tone = 'text', center, size, style, ...rest }: TProps) {
  const t = useTheme();
  const c = color ?? { text: t.text, text2: t.text2, muted: t.muted, brasa: t.brasaText, inverse: '#FFF3E3' }[tone];
  return <RNText {...rest} style={[V[v], { color: c }, center && { textAlign: 'center' }, size ? { fontSize: size, lineHeight: Math.round(size * (v === 'body' || v === 'bodyS' || v === 'caption' ? 1.45 : 1.05)) } : null, style]} />;
}
