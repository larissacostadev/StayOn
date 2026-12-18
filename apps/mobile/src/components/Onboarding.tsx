import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { IconButton } from './Button';
import { CheckCircle, Radio } from './Controls';
import { Icon, type IconName } from './Icon';
import { GradientBox } from './Layout';
import { T } from './Text';

/** Onboarding frame: back, segmented progress, optional "Pular", scrolling content and a pinned footer. */
export function OB({ children, footer, step, total = 9, back = true, skip, dark }: { children: ReactNode; footer?: ReactNode; step?: number; total?: number; back?: boolean; skip?: () => void; dark?: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const body = (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <View style={{ flex: 1, paddingTop: insets.top + 12 }}>
        {back || step ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingBottom: 12 }}>
            {back ? <IconButton name="chev-l" label="Voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace('/onboarding'))} /> : <View style={{ width: 44 }} />}
            {step ? (
              <View accessibilityRole="progressbar" accessibilityLabel={`Etapa ${step} de ${total}`} style={{ flex: 1, flexDirection: 'row', gap: 4 }}>
                {Array.from({ length: total }, (_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: i < step ? brand.ouroSolid : t.trackSoft }} />)}
              </View>
            ) : <View style={{ flex: 1 }} />}
            {skip ? <Pressable onPress={skip} hitSlop={8} style={{ width: 44, alignItems: 'flex-end' }}><T style={{ fontSize: 14, fontFamily: fonts.semibold }} tone="text2">Pular</T></Pressable> : <View style={{ width: 44 }} />}
          </View>
        ) : null}
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, gap: 20 }}>{children}</ScrollView>
        {footer ? <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 16, gap: 10 }}>{footer}</View> : null}
      </View>
    </KeyboardAvoidingView>
  );
  return dark ? <LinearGradient colors={brand.cacau} style={{ flex: 1 }}>{body}</LinearGradient> : <View style={{ flex: 1, backgroundColor: t.bg }}>{body}</View>;
}

export function Title({ children, sub, color }: { children: string; sub?: string; color?: string }) {
  return (
    <View style={{ gap: 10 }}>
      <T style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 39, color }} accessibilityRole="header">{children}</T>
      {sub ? <T v="body" tone="text2">{sub}</T> : null}
    </View>
  );
}

export function CheckTile({ icon, title, sub, on, onPress }: { icon: IconName; title: string; sub: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 18, backgroundColor: t.surface, borderWidth: on ? 2 : 1, borderColor: on ? brand.ouroDeep : t.border }}>
      {on ? <GradientBox style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} /></GradientBox>
        : <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color={t.text} /></View>}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T style={{ fontSize: 16, fontFamily: fonts.semibold }}>{title}</T>
        <T v="caption" tone="muted">{sub}</T>
      </View>
      <CheckCircle on={on} size={26} />
    </Pressable>
  );
}

export function RadioCard({ icon, title, sub, on, onPress, children }: { icon?: IconName; title: string; sub: string; on: boolean; onPress: () => void; children?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: 10, padding: 14, borderRadius: 18, backgroundColor: t.surface, borderWidth: on ? 2 : 1, borderColor: on ? brand.ouroDeep : t.border }}>
      <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {icon ? (on ? <GradientBox style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} /></GradientBox>
          : <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color={t.text} /></View>) : null}
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <T style={{ fontSize: 16, fontFamily: fonts.semibold }}>{title}</T>
          <T v="caption" tone="muted">{sub}</T>
        </View>
        <Radio on={on} />
      </Pressable>
      {children}
    </View>
  );
}

/** Rounded choice used for levels, days and formats (cacau when selected). */
export function Choice({ label, on, onPress, style }: { label: string; on: boolean; onPress: () => void; style?: object }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress}
      style={[{ minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, justifyContent: 'center', alignItems: 'center', backgroundColor: on ? t.chipOn : t.surfaceSunk, borderWidth: on ? 0 : 1, borderColor: t.border }, style]}>
      <T style={{ fontSize: 14, fontFamily: fonts.semibold, color: on ? t.chipOnText : t.text }}>{label}</T>
    </Pressable>
  );
}

/** Gold pill toggle with check (goals, specialties). */
export function Pill({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  const inner = (<>{on ? <Icon name="check" size={16} strokeWidth={3} /> : null}<T style={{ fontSize: 15, fontFamily: fonts.semibold, color: on ? '#2A1720' : t.text }}>{label}</T></>);
  const st = { minHeight: 44, paddingHorizontal: 16, borderRadius: 999, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 };
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress}>
      {on ? <GradientBox style={st}>{inner}</GradientBox> : <View style={[st, { backgroundColor: t.surface, borderWidth: 1, borderColor: t.borderStrong }]}>{inner}</View>}
    </Pressable>
  );
}

export const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
