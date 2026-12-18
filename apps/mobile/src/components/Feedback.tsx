import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Ring } from './Ring';
import { T } from './Text';

// ------------------------------------------------------------------ toast
type ToastMsg = { text: string; kind: 'ok' | 'error' };
const ToastCtx = createContext<(text: string, kind?: 'ok' | 'error') => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const op = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();
  const show = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    setMsg({ text, kind });
    if (timer.current) clearTimeout(timer.current);
    Animated.timing(op, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    timer.current = setTimeout(() => Animated.timing(op, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setMsg(null)), 2600);
  }, [op]);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && (
        <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 16, top: insets.top + 8, opacity: op,
          transform: [{ translateY: op.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, backgroundColor: msg.kind === 'ok' ? brand.darkSurface : '#9E2A55', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, elevation: 6 }}>
            <Icon name={msg.kind === 'ok' ? 'check' : 'bell'} size={18} color={msg.kind === 'ok' ? brand.heroAccent : brand.creme} strokeWidth={2.6} />
            <T style={{ flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: brand.creme }}>{msg.text}</T>
          </View>
        </Animated.View>
      )}
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ------------------------------------------------------------------ states
export function Loading({ label = 'Carregando…' }: { label?: string }) {
  return (
    <View style={{ paddingVertical: 60, alignItems: 'center', gap: 12 }} accessibilityLabel={label}>
      <ActivityIndicator color={brand.ouroDeep} size="large" />
      <T v="bodyS" tone="muted">{label}</T>
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = error instanceof Error ? error.message : 'Não foi possível carregar.';
  return (
    <View style={{ paddingVertical: 40, alignItems: 'center', gap: 12 }}>
      <Ring size={84} frac={0} stroke={9}><Icon name="bell" size={28} /></Ring>
      <T v="h2" center>NÃO DEU PARA CARREGAR</T>
      <T v="bodyS" tone="text2" center style={{ maxWidth: 300 }}>{msg}</T>
      {onRetry && <Button title="Tentar de novo" kind="ghost" size="m" onPress={onRetry} />}
    </View>
  );
}

export function EmptyHero({ icon, title, sub }: { icon: IconName; title: string; sub: string }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 14, paddingTop: 26, paddingBottom: 6, paddingHorizontal: 10 }}>
      <Ring size={120} frac={0} stroke={9} track={t.trackSoft}>
        <View style={{ width: 70, height: 70, borderRadius: 35, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={32} color={t.muted} /></View>
      </Ring>
      <T v="h2" center style={{ fontSize: 30, lineHeight: 32 }}>{title}</T>
      <T v="body" tone="text2" center style={{ maxWidth: 310, fontSize: 15 }}>{sub}</T>
    </View>
  );
}

// ------------------------------------------------------------------ bottom sheet
export function Sheet({ visible, onClose, children, title }: { visible: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityLabel="Fechar" style={{ flex: 1, backgroundColor: t.scrim }} onPress={onClose} />
      <View style={{ backgroundColor: t.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 20, gap: 6 }}>
        <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: t.borderStrong, marginBottom: 8 }} />
        {title ? <T v="h2" style={{ marginBottom: 6 }}>{title}</T> : null}
        {children}
      </View>
    </Modal>
  );
}

export function SheetOption({ icon, title, sub, onPress, danger }: { icon: IconName; title: string; sub?: string; onPress: () => void; danger?: boolean }) {
  const t = useTheme();
  const c = danger ? t.brasaText : t.text;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, borderBottomWidth: 1, borderBottomColor: t.divider, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: danger ? t.dangerBg : t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color={c} /></View>
      <View style={{ flex: 1 }}>
        <T style={{ fontFamily: fonts.semibold, fontSize: 16, color: c }}>{title}</T>
        {sub ? <T v="caption" tone="muted">{sub}</T> : null}
      </View>
    </Pressable>
  );
}
