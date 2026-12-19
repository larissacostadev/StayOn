import { createContext, useContext } from 'react';
import { Platform, Text as RNText, StyleSheet, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { brand, fonts } from '@/theme/tokens';

type Variant = 'displayXl' | 'display' | 'h1' | 'h2' | 'number' | 'body' | 'bodyS' | 'caption' | 'label' | 'button' | 'strong';

const V: Record<Variant, TextStyle> = {
  displayXl: { fontFamily: fonts.display, fontSize: 64, lineHeight: 68, letterSpacing: -1.5 },
  display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.8 },
  h1: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.6 },
  h2: { fontFamily: fonts.medium, fontSize: 20, lineHeight: 24, letterSpacing: -0.3 },
  number: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, letterSpacing: -0.6 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  bodyS: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.medium, fontSize: 13, letterSpacing: 0 },
  button: { fontFamily: fonts.semibold, fontSize: 16 },
  strong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
};

export type TProps = TextProps & { v?: Variant; color?: string; tone?: 'text' | 'text2' | 'muted' | 'brasa' | 'inverse'; center?: boolean; size?: number; /** Show the text exactly as written (legal texts): no sentence case. */ raw?: boolean };

/**
 * Fonts with tall vertical metrics (Saira Condensed: ascender 1.135 em, descender 0.439 em) clip on iOS.
 * Saira Condensed has very tall vertical metrics (ascender 1.135 em, descender 0.439 em) and the design uses
 * tight line heights (0.9–1.1 em). On iOS a line box shorter than the font puts the baseline near the bottom
 * and clips the top of the letters. For display text we keep the designed line height for layout, move the
 * glyphs down to where CSS would draw them and give accents room with padding offset by negative margins.
 */
const METRICS: [string, number, number][] = [['Doto', 1.1, 0.3]];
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

/** "54", "5.957", "1h04", "12:48", "+313", "2/5", "−1,2" → drawn with the dot-matrix digits. */
const NUMERIC = /^[+\-−–~≈]?\s?[\d.,:/%×]*\d[\d.,:/%×]*\s?(h\d{0,2}|min|s)?$/;
const KEEP = new Set(['ON', 'PR', 'PRO', 'CREF', 'CRN', 'UF', 'PNG', 'ABCD', 'AB', 'ABC', 'HIIT', 'RPE', 'IMC', 'TACO', 'XP', 'LGPD', 'FC', 'BPM', 'CNPJ', 'ANPD', 'DPO', 'CPF']);
/**
 * Headings were written in capitals for the old condensed face. The new face reads in sentence case:
 * "TREINO C CONCLUÍDO." → "Treino C concluído.", "SEU StayOn ESTÁ ON." keeps the brand and "ON".
 */
function sentence(s: string) {
  if (!/[A-ZÀ-Ý]{2}/.test(s)) return s;
  let first = true;
  return s.split(/(\s+)/).map((w) => {
    if (/^\s+$/.test(w)) return w;
    const core = w.replace(/[^A-Za-zÀ-ÿ]/g, '');
    let out = w;
    if (core && core === core.toUpperCase() && !w.includes('StayOn') && !/\d/.test(w)) {
      const keep = KEEP.has(core) || (core.length === 1 && !first && !'EOAÉÀ'.includes(core));
      const low = w.toLowerCase();
      out = keep ? w : first ? low.charAt(0).toUpperCase() + low.slice(1) : low;
    }
    first = !core ? w === '·' || /[.!?:]$/.test(w) : /[.!?]$/.test(w);
    return out;
  }).join('');
}

export function T({ v = 'body', color, tone = 'text', center, size, style, raw, ...rest }: TProps) {
  const t = useTheme();
  const nested = useContext(InText);
  const c = color ?? { text: t.text, text2: t.text2, muted: t.muted, brasa: t.brasaText, inverse: brand.creme }[tone];
  let flat = StyleSheet.flatten([V[v], { color: c }, center && { textAlign: 'center' as const }, size ? { fontSize: size, lineHeight: Math.round(size * (v === 'body' || v === 'bodyS' || v === 'caption' ? 1.45 : 1.05)) } : null, style]) as TextStyle;
  // A custom fontSize without its own lineHeight kept the variant's (24 for body): on iOS the extra space goes
  // above the glyphs, so small labels in chips and day dots sat low. Scale the line height with the size.
  const own = StyleSheet.flatten(style) as TextStyle | undefined;
  if (own?.fontSize && own.lineHeight == null && !size && !nested) {
    const base = V[v] as TextStyle;
    flat = { ...flat, lineHeight: Math.round(own.fontSize * ((base.lineHeight ?? 24) / (base.fontSize ?? 16))) };
  }
  let children = rest.children;
  // "SUGESTÃO DO {name}" arrives as several strings: read it as one line.
  if (Array.isArray(children) && children.length > 1 && children.every((c) => typeof c === 'string' || typeof c === 'number')) children = children.join('');
  if (!raw && !nested && typeof children === 'string' && (v === 'label' || /[A-ZÀ-Ý]{3,}[^a-zà-ÿ]*$|[A-ZÀ-Ý]{3,}\s[A-ZÀ-Ý]{2,}/.test(children))) children = sentence(children);
  if (flat.fontFamily === fonts.display && !nested) {
    const txt = typeof children === 'string' || typeof children === 'number' ? String(children) : null;
    if (txt != null && NUMERIC.test(txt) && (flat.fontSize ?? 28) >= 44) {
      // Big numbers use the dot-matrix face; it runs wider, so it is drawn a little smaller.
      const fs = flat.fontSize ?? 28;
      flat = { ...flat, fontFamily: fonts.digits, fontSize: Math.round(fs * 0.92), lineHeight: Math.max(flat.lineHeight ?? 0, Math.round(fs * 1.05)), letterSpacing: 0 };
    } else if (txt != null && !NUMERIC.test(txt)) {
      if (!raw) children = sentence(txt);
      flat = { ...flat, letterSpacing: flat.letterSpacing ?? -0.02 * (flat.fontSize ?? 20), lineHeight: Math.max(flat.lineHeight ?? 0, Math.round((flat.fontSize ?? 20) * 1.12)) };
    }
  }
  const fix = nested ? null : fixDisplay(flat);
  return (
    <InText.Provider value>
      <RNText {...rest} style={fix ? [flat, fix] : flat}>{children}</RNText>
    </InText.Provider>
  );
}
