import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { BlurView } from 'expo-blur';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { alpha, brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { IconButton } from './Button';
import { Icon, IconColor, type IconName } from './Icon';
import { T } from './Text';
import { Aurora } from './Glass';
import { WebPullScroll } from './WebPull';

/** Scrollable screen with the design's 20 px margins and 20 px gaps. */
export function Screen({ children, header, bottom, refreshing, onRefresh, bg, gap = 20, padTop = true, scroll = true, dark, aurora }: {
  children: ReactNode; bottom?: ReactNode; refreshing?: boolean; onRefresh?: () => void; bg?: string; gap?: number; padTop?: boolean; scroll?: boolean; dark?: boolean;
  /** Stays at the top while the content scrolls under it. */
  header?: ReactNode;
  /** Soft orange/violet blobs behind the content, for screens built from glass cards. */
  aurora?: boolean;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const content = <View style={{ gap, paddingHorizontal: 20, paddingTop: header ? 8 : padTop ? insets.top + 12 : 12, paddingBottom: bottom ? 20 : insets.bottom + 110 }}>{children}</View>;
  const body = scroll && onRefresh && Platform.OS === 'web' ? (
    <WebPullScroll onRefresh={onRefresh} refreshing={!!refreshing}>{content}</WebPullScroll>
  ) : scroll ? (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={brand.brasaSolid} /> : undefined}>
      {content}
    </ScrollView>
  ) : content;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      {aurora ? <Aurora /> : dark ? <LinearGradient colors={brand.cacau} style={{ position: 'absolute', inset: 0 }} /> : (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: bg ?? t.bg }}>
          {bg ? null : <LinearGradient colors={t.glow} locations={[0, 0.45, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.8, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 520 }} />}
        </View>
      )}
      {header ? <View style={{ paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: 10 }}>{header}</View> : null}
      <View style={{ flex: 1 }}>{body}</View>
      {bottom ? <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: insets.bottom + 12, backgroundColor: dark ? 'transparent' : t.tabBar, borderTopLeftRadius: 28, borderTopRightRadius: 28,
        shadowColor: brand.deep, shadowOpacity: dark ? 0 : 0.08, shadowRadius: 20, shadowOffset: { width: 0, height: -6 }, elevation: dark ? 0 : 6 }}>{bottom}</View> : null}
    </KeyboardAvoidingView>
  );
}

export function TopBar({ title, back = true, right, onBack }: { title: string; back?: boolean | string; right?: ReactNode; onBack?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
      {back ? <IconButton name="chev-l" label="Voltar" onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace((typeof back === 'string' ? back : '/') as never)))} /> : null}
      <T v="h1" style={{ flex: 1, color: t.text }} numberOfLines={1} adjustsFontSizeToFit>{title}</T>
      {right}
    </View>
  );
}

export function Card({ children, pad = 20, gap = 14, style, bg }: { children: ReactNode; pad?: number; gap?: number; style?: ViewStyle; bg?: string }) {
  const t = useTheme();
  // Inside a glass palette (translucent surface) the card frosts what is behind it.
  const glass = !bg && t.surface.startsWith('rgba') && Platform.OS !== 'android';
  return (
    <View style={[{ padding: pad, gap, borderRadius: 28, backgroundColor: glass ? 'transparent' : bg ?? t.surface, borderWidth: 1, borderColor: t.mode === 'light' ? (glass ? 'rgba(255,255,255,0.9)' : t.divider) : t.border,
      shadowColor: brand.deep, shadowOpacity: t.mode === 'light' ? 0.08 : 0, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: t.mode === 'light' ? 2 : 0 }, style]}>
      {glass ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 27, overflow: 'hidden' }} pointerEvents="none">
          <BlurView intensity={t.mode === 'dark' ? 30 : 45} tint={t.mode === 'dark' ? 'dark' : 'light'} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: t.surface }} />
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Dark cacau hero card ("cacau para o momento"). */
export function Hero({ children, pad = 20, gap = 14, style, radius = 32 }: { children: ReactNode; pad?: number; gap?: number; style?: ViewStyle; radius?: number }) {
  return (
    <LinearGradient colors={brand.cacau} start={{ x: 0, y: 0 }} end={{ x: 0.7, y: 1 }} style={[{ padding: pad, gap, borderRadius: radius, overflow: 'hidden' }, style]}>
      {/* pink bloom in the corner, like light through glass */}
      <LinearGradient colors={[alpha(brand.accent, 0.45), alpha(brand.accent, 0)]} start={{ x: 1, y: 0 }} end={{ x: 0.3, y: 0.7 }} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} pointerEvents="none" />
      <IconColor.Provider value="#FFFFFF">{children}</IconColor.Provider>
    </LinearGradient>
  );
}

/** True for pale colors (luminance > 0.7), where ink reads better than white. */
export function isPale(hex: string) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
  if (!m) return false;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.7;
}

export function GradientBox({ colors = brand.ouro, children, style }: { colors?: readonly [string, string]; children?: ReactNode; style?: ViewStyle }) {
  // Icons on the saturated gradients are white; on the pale ones (damasco) they stay ink.
  const light = isPale(colors[0]);
  return (
    <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 1 }} style={style}>
      <IconColor.Provider value={light ? brand.cacauText : '#FFFFFF'}>{children}</IconColor.Provider>
    </LinearGradient>
  );
}

export function Row({ children, gap = 12, style, wrap }: { children: ReactNode; gap?: number; style?: ViewStyle; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}

export function H2({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <Row>
      <T v="h2" style={{ flex: 1 }}>{children}</T>
      {right}
    </Row>
  );
}

export function LinkMore({ label = 'Ver tudo', onPress }: { label?: string; onPress?: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <T style={{ fontFamily: fonts.semibold, fontSize: 14, color: t.brasaText }}>{label}</T>
      <Icon name="chev-r" size={16} color={t.brasaText} />
    </Pressable>
  );
}

export function Note({ icon = 'comment', children, bg }: { icon?: IconName; children: ReactNode; bg?: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 16, backgroundColor: bg ?? t.surface2 }}>
      <Icon name={icon} size={20} color={t.text} />
      <View style={{ flex: 1 }}>{typeof children === 'string' || Array.isArray(children) ? <T v="bodyS">{children}</T> : children}</View>
    </View>
  );
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.divider }} />;
}

export function IconTile({ name, size = 40, bg, color, radius = 12, gradient }: { name: IconName; size?: number; bg?: string; color?: string; radius?: number; gradient?: boolean }) {
  const t = useTheme();
  if (gradient) return <GradientBox style={{ width: size, height: size, borderRadius: radius, alignItems: 'center', justifyContent: 'center' }}><Icon name={name} size={size * 0.52} color={brand.cacauText} /></GradientBox>;
  return <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: bg ?? t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={name} size={size * 0.52} color={color ?? t.text} /></View>;
}

/** Row used in settings lists (icon, title, subtitle, chevron). */
export function ListItem({ icon, title, sub, onPress, right, danger, last }: { icon: IconName; title: string; sub?: string; onPress?: () => void; right?: ReactNode; danger?: boolean; last?: boolean }) {
  const t = useTheme();
  const c = danger ? t.brasaText : t.text;
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, opacity: pressed ? 0.7 : 1,
      borderBottomWidth: last ? 0 : 1, borderBottomColor: t.divider })}>
      <IconTile name={icon} size={38} bg={danger ? t.dangerBg : t.surface2} color={c} />
      <View style={{ flex: 1, gap: 1 }}>
        <T style={{ fontFamily: fonts.semibold, fontSize: 15, color: c }}>{title}</T>
        {sub ? <T v="caption" tone="muted">{sub}</T> : null}
      </View>
      {right ?? (onPress ? <Icon name="chev-r" size={20} color={t.muted} /> : null)}
    </Pressable>
  );
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <T v="label" tone="muted">{title}</T>
      <View style={{ paddingHorizontal: 16, paddingVertical: 4, borderRadius: 22, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>{children}</View>
    </View>
  );
}

export function Label({ children, color }: { children: string; color?: string }) {
  return <T v="label" tone="muted" color={color}>{children}</T>;
}

export function Stat({ value, label, unit, size = 28, color, labelColor }: { value: string; label: string; unit?: string; size?: number; color?: string; labelColor?: string }) {
  return (
    <View style={{ gap: 2, minWidth: 0 }}>
      <T v="label" tone="muted" color={labelColor} numberOfLines={1}>{label}</T>
      <T style={{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 1.05 }} color={color} numberOfLines={1}>
        {value}
        {unit ? <T style={{ fontFamily: fonts.display, fontSize: size * 0.55 }} color={color}>{unit}</T> : null}
      </T>
    </View>
  );
}

export function Delta({ text, good = true }: { text: string; good?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: good ? t.okBg : t.dangerBg, alignSelf: 'flex-start' }}>
      <T style={{ fontFamily: fonts.bold, fontSize: 12, color: good ? t.okText : t.brasaText }}>{text}</T>
    </View>
  );
}

export function Badge({ text, gradient, bg, color }: { text: string; gradient?: readonly [string, string]; bg?: string; color?: string }) {
  const t = useTheme();
  const inner = <T style={{ fontFamily: fonts.bold, fontSize: 12, color: color ?? (gradient ? brand.cacauText : t.text) }}>{text}</T>;
  if (gradient) return <GradientBox colors={gradient} style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' }}>{inner}</GradientBox>;
  return <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: bg ?? t.surface2, alignSelf: 'flex-start' }}>{inner}</View>;
}

export function ProgressBar({ frac, track, height = 10, colors = brand.ouro }: { frac: number; track?: string; height?: number; colors?: readonly [string, string] }) {
  const t = useTheme();
  return (
    <View style={{ height, borderRadius: 999, backgroundColor: track ?? t.trackSoft, overflow: 'hidden' }}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.max(0, Math.min(1, frac)) * 100}%`, height: '100%', borderRadius: 999 }} />
    </View>
  );
}
