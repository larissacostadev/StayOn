import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand, fonts, glassDark, glassLight } from '@/theme/tokens';
import { ThemeScope, useTheme } from '@/theme/ThemeProvider';
import { IconButton } from './Button';
import { CheckCircle, Radio } from './Controls';
import { Icon, type IconName } from './Icon';
import { Aurora, Glass } from './Glass';
import { T } from './Text';

const AURORA = () => brand.aurora;
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Color along the aurora gradient, 0..1 (progress segments). */
export function auroraAt(k: number) {
  const seg = k <= 0.5 ? 0 : 1, f = seg ? (k - 0.5) * 2 : k * 2;
  const a = hex(AURORA()[seg]), b = hex(AURORA()[seg + 1]);
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * f).toString(16).padStart(2, '0')).join('')}`;
}
/** Aurora gradient box (selected states). */
export function AuroraBox({ children, style }: { children?: ReactNode; style?: object }) {
  return <LinearGradient colors={AURORA()} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={style}>{children}</LinearGradient>;
}

/** Onboarding frame: aurora background with glass surfaces (light or dark), back, progress, "Pular", content and a pinned footer. */
export function OB(props: { children: ReactNode; footer?: ReactNode; step?: number; total?: number; back?: boolean; skip?: () => void; dark?: boolean }) {
  const t = useTheme();
  const isDark = props.dark || t.mode === 'dark';
  return <ThemeScope palette={isDark ? glassDark : glassLight}><Frame {...props} isDark={isDark} /></ThemeScope>;
}

function Frame({ children, footer, step, total = 9, back = true, skip, isDark }: { children: ReactNode; footer?: ReactNode; step?: number; total?: number; back?: boolean; skip?: () => void; isDark: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Aurora dark={isDark} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ flex: 1, paddingTop: insets.top + 12 }}>
          {back || step ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingBottom: 12 }}>
              {back ? <IconButton name="chev-l" label="Voltar" bg={t.surface2} onPress={() => (router.canGoBack() ? router.back() : router.replace('/onboarding'))} /> : <View style={{ width: 44 }} />}
              {step ? (
                <View accessibilityRole="progressbar" accessibilityLabel={`Etapa ${step} de ${total}`} style={{ flex: 1, flexDirection: 'row', gap: 4 }}>
                  {Array.from({ length: total }, (_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: i < step ? auroraAt(total > 1 ? i / (total - 1) : 0) : t.trackSoft }} />)}
                </View>
              ) : <View style={{ flex: 1 }} />}
              {skip ? <Pressable onPress={skip} hitSlop={8} style={{ width: 44, alignItems: 'flex-end' }}><T style={{ fontSize: 14, fontFamily: fonts.semibold }} tone="text2">Pular</T></Pressable> : <View style={{ width: 44 }} />}
            </View>
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, gap: 20 }}>{children}</ScrollView>
          {footer ? <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 16, gap: 10 }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

export function Title({ children, sub, color }: { children: string; sub?: string; color?: string }) {
  return (
    <View style={{ gap: 10 }}>
      <T style={[{ fontFamily: fonts.display, fontSize: 40, lineHeight: 41, letterSpacing: -1 }, color ? { color } : null]} accessibilityRole="header">{children}</T>
      {sub ? <T v="body" tone="text2">{sub}</T> : null}
    </View>
  );
}

export function CheckTile({ icon, title, sub, on, onPress }: { icon: IconName; title: string; sub: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress}>
     <Glass strong={on} radius={20} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10, paddingHorizontal: 14, borderWidth: on ? 2 : 1, borderColor: on ? brand.ouroDeep : t.border }}>
      {on ? <AuroraBox style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color="#FFFFFF" /></AuroraBox>
        : <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color={t.text} /></View>}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T style={{ fontSize: 16, fontFamily: fonts.semibold }}>{title}</T>
        <T v="caption" tone="muted">{sub}</T>
      </View>
      <CheckCircle on={on} size={26} />
     </Glass>
    </Pressable>
  );
}

export function RadioCard({ icon, title, sub, on, onPress, children }: { icon?: IconName; title: string; sub: string; on: boolean; onPress: () => void; children?: ReactNode }) {
  const t = useTheme();
  return (
    <Glass strong={on} radius={20} style={{ gap: 10, padding: 14, borderWidth: on ? 2 : 1, borderColor: on ? brand.ouroDeep : t.border }}>
      <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {icon ? (on ? <AuroraBox style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color="#FFFFFF" /></AuroraBox>
          : <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color={t.text} /></View>) : null}
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <T style={{ fontSize: 16, fontFamily: fonts.semibold }}>{title}</T>
          <T v="caption" tone="muted">{sub}</T>
        </View>
        <Radio on={on} />
      </Pressable>
      {children}
    </Glass>
  );
}

/** Rounded choice used for levels, days and formats (aurora when selected). */
export function Choice({ label, on, onPress, style }: { label: string; on: boolean; onPress: () => void; style?: object }) {
  const t = useTheme();
  const box = { minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, justifyContent: 'center' as const, alignItems: 'center' as const };
  const txt = <T style={{ fontSize: 14, fontFamily: fonts.semibold, color: on ? '#FFFFFF' : t.text }}>{label}</T>;
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress} style={style}>
      {on ? <AuroraBox style={box}>{txt}</AuroraBox> : <Glass radius={14} style={box}>{txt}</Glass>}
    </Pressable>
  );
}

/** Gold pill toggle with check (goals, specialties). */
export function Pill({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  const inner = (<>{on ? <Icon name="check" size={16} strokeWidth={3} color="#FFFFFF" /> : null}<T style={{ fontSize: 15, fontFamily: fonts.semibold, color: on ? '#FFFFFF' : t.text }}>{label}</T></>);
  const st = { minHeight: 44, paddingHorizontal: 16, borderRadius: 999, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 };
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress}>
      {on ? <AuroraBox style={st}>{inner}</AuroraBox> : <Glass radius={999} style={st}>{inner}</Glass>}
    </Pressable>
  );
}

export const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
