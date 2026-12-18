import { createContext, useContext } from 'react';
import { Platform, Text as RNText, StyleSheet, type TextProps, type TextStyle } from 'react-native';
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

/**
 * Fonts with tall vertical metrics (Saira Condensed: ascender 1.135 em, descender 0.439 em) clip on iOS.
 * Saira Condensed has very tall vertical metrics (ascender 1.135 em, descender 0.439 em) and the design uses
 * tight line heights (0.9–1.1 em). On iOS a line box shorter than the font puts the baseline near the bottom
 * and clips the top of the letters. For display text we keep the designed line height for layout, move the
 * glyphs down to where CSS would draw them and give accents room with padding offset by negative margins.
 */
const METRICS: [string, number, number][] = [['SairaCondensed', 1.135, 0.439], ['Archivo', 0.878, 0.21]];
const ACCENT_ROOM = 0.18;
function fixDisplay(st: TextStyle): TextStyle | null {
  if (Platform.OS !== 'ios') return null;
  const family = st.fontFamily ?? '';
  const size = st.fontSize ?? 14;
  const lh = typeof st.lineHeight === 'number' ? st.lineHeight : null;
  const m = METRICS.find(([f]) => family.startsWith(f));
  if (!m || !lh) return null;
  const [, ASC, DESC] = m;
  if (lh >= size * (ASC + DESC)) return null;
  const css = lh / 2 + (size * (ASC - DESC)) / 2; // baseline from top in CSS (content area centered in the line)
  const ios = lh - size * DESC; // baseline from top in iOS (extra space goes above the line)
  const shift = Math.max(0, css - ios);
  const room = size * ACCENT_ROOM;
  return {
    paddingTop: (st.paddingTop as number | undefined ?? 0) + shift + room,
    marginTop: (st.marginTop as number | undefined ?? 0) - room,
    marginBottom: (st.marginBottom as number | undefined ?? 0) - shift,
  };
}

const InText = createContext(false);

export function T({ v = 'body', color, tone = 'text', center, size, style, ...rest }: TProps) {
  const t = useTheme();
  const nested = useContext(InText);
  const c = color ?? { text: t.text, text2: t.text2, muted: t.muted, brasa: t.brasaText, inverse: '#FFF3E3' }[tone];
  const flat = StyleSheet.flatten([V[v], { color: c }, center && { textAlign: 'center' as const }, size ? { fontSize: size, lineHeight: Math.round(size * (v === 'body' || v === 'bodyS' || v === 'caption' ? 1.45 : 1.05)) } : null, style]) as TextStyle;
  const fix = nested ? null : fixDisplay(flat);
  return (
    <InText.Provider value>
      <RNText {...rest} style={fix ? [flat, fix] : flat} />
    </InText.Provider>
  );
}
