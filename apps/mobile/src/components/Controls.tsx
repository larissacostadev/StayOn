import { forwardRef, useState, type ReactNode } from 'react';
import { Pressable, TextInput, View, type TextInputInstance, type TextInputProps, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { T } from './Text';

export function Chip({ label, on, icon, onPress, style }: { label: string; on?: boolean; icon?: IconName; onPress?: () => void; style?: ViewStyle }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={({ pressed }) => [{ height: 36, paddingHorizontal: 14, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.8 : 1,
        backgroundColor: on ? t.chipOn : t.mode === 'light' ? 'rgba(255,255,255,0.8)' : t.surface, borderWidth: on ? 0 : 1, borderColor: t.mode === 'light' ? '#FFFFFF' : t.border,
        shadowColor: brand.deep, shadowOpacity: !on && t.mode === 'light' ? 0.06 : 0, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } }, style]}>
      {icon && <Icon name={icon} size={18} color={on ? t.chipOnText : t.text} />}
      <T style={{ fontFamily: fonts.semibold, fontSize: 14, color: on ? t.chipOnText : t.text }}>{label}</T>
    </Pressable>
  );
}

/** Pill chip used for goals and specialties (ouro when selected). */
export function PillToggle({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  const inner = (
    <View style={{ minHeight: 44, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {on && <Icon name="check" size={16} color="#FFFFFF" strokeWidth={3} />}
      <T style={{ fontFamily: fonts.medium, fontSize: 15, color: on ? '#FFFFFF' : t.text }}>{label}</T>
    </View>
  );
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} style={{ borderRadius: 999, overflow: 'hidden', borderWidth: on ? 0 : 1, borderColor: t.borderStrong, backgroundColor: on ? undefined : t.surface }}>
      {on ? <LinearGradient colors={brand.ouro} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }}>{inner}</LinearGradient> : inner}
    </Pressable>
  );
}

export function Segmented<T extends string>({ items, value, onChange }: { items: { key: T; label: string }[]; value: T; onChange: (k: T) => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 999, backgroundColor: t.mode === 'light' ? 'rgba(255,255,255,0.6)' : t.segmentedTrack,
      borderWidth: 1, borderColor: t.mode === 'light' ? '#FFFFFF' : t.border }}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <Pressable key={it.key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(it.key)}
            style={{ flex: 1, height: 40, borderRadius: 999, overflow: 'hidden', shadowColor: brand.accent, shadowOpacity: on ? 0.3 : 0, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: on ? 2 : 0 }}>
            {on ? <LinearGradient colors={brand.ouro} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} /> : null}
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <T style={{ fontFamily: fonts.medium, fontSize: 14, color: on ? brand.cacauText : t.text2 }}>{it.label}</T>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Switch({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} onPress={() => onChange(!value)} hitSlop={8}
      style={{ width: 50, height: 30, borderRadius: 999, backgroundColor: value ? brand.brasaSolid : t.switchOff, justifyContent: 'center' }}>
      <View style={{ position: 'absolute', top: 3, left: value ? 23 : 3, width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } }} />
    </Pressable>
  );
}

export const Field = forwardRef<TextInputInstance, TextInputProps & { label?: string; hint?: string; error?: string; right?: ReactNode; multiline?: boolean; containerStyle?: ViewStyle }>(
  function Field({ label, hint, error, right, multiline, containerStyle, style, onFocus, onBlur, secureTextEntry, ...rest }, ref) {
    const t = useTheme();
    // Password fields get an eye to show or hide what was typed.
    const [show, setShow] = useState(false);
    if (secureTextEntry && !right) {
      right = (
        <Pressable accessibilityRole="button" accessibilityLabel={show ? 'Esconder senha' : 'Mostrar senha'} onPress={() => setShow((v) => !v)} hitSlop={6}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={show ? 'eye-off' : 'eye'} size={22} color={t.muted} />
        </Pressable>
      );
    }
    return (
      <View style={[{ gap: 6 }, containerStyle]}>
        {label ? <T style={{ fontFamily: fonts.semibold, fontSize: 13, color: t.text2 }}>{label}</T> : null}
        <View style={{ justifyContent: 'center' }}>
          <TextInput
            ref={ref} accessibilityLabel={label} placeholderTextColor={t.faint} multiline={multiline} onFocus={onFocus} onBlur={onBlur}
            style={[{ minHeight: multiline ? 96 : 52, borderRadius: 16, backgroundColor: t.surface, borderWidth: error ? 2 : 1, borderColor: error ? t.brasaText : t.borderStrong,
              paddingHorizontal: 16, paddingTop: multiline ? 14 : 0, paddingRight: right ? 52 : 16, fontFamily: fonts.body, fontSize: 16, color: t.text, textAlignVertical: multiline ? 'top' : 'center' }, style]}
            secureTextEntry={secureTextEntry && !show}
            {...rest}
          />
          {right ? <View style={{ position: 'absolute', right: 6 }}>{right}</View> : null}
        </View>
        {error ? <T v="caption" tone="brasa">{error}</T> : hint ? <T v="caption" tone="muted">{hint}</T> : null}
      </View>
    );
  },
);

export function Stepper({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  const t = useTheme();
  const b = { width: 36, height: 36, borderRadius: 18, backgroundColor: t.surface2, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <T v="label" tone="muted" style={{ fontSize: 11 }}>{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Menos ${label.toLowerCase()}`} onPress={onMinus} style={b}><T style={{ fontFamily: fonts.bold, fontSize: 18 }}>−</T></Pressable>
        <T style={{ flex: 1, textAlign: 'center', fontFamily: fonts.display, fontSize: 20 }}>{value}</T>
        <Pressable accessibilityRole="button" accessibilityLabel={`Mais ${label.toLowerCase()}`} onPress={onPlus} style={b}><T style={{ fontFamily: fonts.bold, fontSize: 18 }}>+</T></Pressable>
      </View>
    </View>
  );
}

export function Radio({ on, light }: { on: boolean; light?: boolean }) {
  const t = useTheme();
  return <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: on ? 7 : 2, borderColor: light ? '#FFFFFF' : on ? brand.ouroDeep : t.borderStrong }} />;
}

export function CheckCircle({ on, size = 28 }: { on: boolean; size?: number }) {
  const t = useTheme();
  if (!on) return <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: t.borderStrong }} />;
  return (
    <LinearGradient colors={brand.ouro} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="check" size={size * 0.57} color={brand.cacauText} strokeWidth={3} />
    </LinearGradient>
  );
}
