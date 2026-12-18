import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { IconButton } from './Button';
import { Icon, type IconName } from './Icon';
import { T } from './Text';

/** Scrollable screen with the design's 20 px margins and 20 px gaps. */
export function Screen({ children, bottom, refreshing, onRefresh, bg, gap = 20, padTop = true, scroll = true, dark }: {
  children: ReactNode; bottom?: ReactNode; refreshing?: boolean; onRefresh?: () => void; bg?: string; gap?: number; padTop?: boolean; scroll?: boolean; dark?: boolean;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const content = <View style={{ gap, paddingHorizontal: 20, paddingTop: padTop ? insets.top + 12 : 12, paddingBottom: bottom ? 20 : insets.bottom + 110 }}>{children}</View>;
  const body = scroll ? (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={brand.ouroDeep} /> : undefined}>
      {content}
    </ScrollView>
  ) : content;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      {dark ? <LinearGradient colors={brand.cacau} style={{ position: 'absolute', inset: 0 }} /> : <View style={{ position: 'absolute', inset: 0, backgroundColor: bg ?? t.bg }} />}
      <View style={{ flex: 1 }}>{body}</View>
      {bottom ? <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: insets.bottom + 12, backgroundColor: dark ? 'transparent' : t.surface, borderTopWidth: dark ? 0 : 1, borderTopColor: t.border }}>{bottom}</View> : null}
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
  return <View style={[{ padding: pad, gap, borderRadius: 24, backgroundColor: bg ?? t.surface, borderWidth: 1, borderColor: t.border }, style]}>{children}</View>;
}

/** Dark cacau hero card ("cacau para o momento"). */
export function Hero({ children, pad = 20, gap = 14, style, radius = 28 }: { children: ReactNode; pad?: number; gap?: number; style?: ViewStyle; radius?: number }) {
  return (
    <LinearGradient colors={brand.cacau} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={[{ padding: pad, gap, borderRadius: radius }, style]}>
      {children}
    </LinearGradient>
  );
}

export function GradientBox({ colors = brand.ouro, children, style }: { colors?: readonly [string, string]; children?: ReactNode; style?: ViewStyle }) {
  return <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={style}>{children}</LinearGradient>;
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
  if (gradient) return <GradientBox style={{ width: size, height: size, borderRadius: radius, alignItems: 'center', justifyContent: 'center' }}><Icon name={name} size={size * 0.52} color="#2E140A" /></GradientBox>;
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
  const inner = <T style={{ fontFamily: fonts.bold, fontSize: 12, color: color ?? (gradient ? '#2E140A' : t.text) }}>{text}</T>;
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
