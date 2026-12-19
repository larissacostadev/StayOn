import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Modal, Pressable, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { ApiError } from '@/api/client';
import { useOnline } from '@/lib/network';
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
/** One pulsing placeholder block. All blocks on screen pulse together. */
const pulse = new Animated.Value(0.55);
let pulsing = 0;
let loop: Animated.CompositeAnimation | null = null;
function usePulse() {
  useEffect(() => {
    if (pulsing++ === 0) {
      loop = Animated.loop(Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.55, duration: 650, useNativeDriver: true }),
      ]));
      loop.start();
    }
    return () => { if (--pulsing === 0) loop?.stop(); };
  }, []);
  return pulse;
}

export function Skeleton({ w = '100%', h = 14, r = 8, style }: { w?: ViewStyle['width']; h?: number; r?: number; style?: ViewStyle }) {
  const t = useTheme();
  const op = usePulse();
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: t.surface2, opacity: op }, style]} />;
}

/** Card-shaped placeholders while data loads. Offline with nothing cached, it says so instead of loading forever. */
export function Loading({ label = 'Carregando…', rows = 3 }: { label?: string; rows?: number }) {
  const t = useTheme();
  const online = useOnline();
  if (!online) {
    return (
      <View style={{ paddingVertical: 40, alignItems: 'center', gap: 12 }} accessibilityLiveRegion="polite">
        <Ring size={84} frac={0} stroke={9}><Icon name="globe" size={28} /></Ring>
        <T v="h2" center>SEM INTERNET</T>
        <T v="bodyS" tone="text2" center style={{ maxWidth: 300 }}>Assim que a conexão voltar, isto carrega sozinho.</T>
      </View>
    );
  }
  return (
    <View style={{ gap: 12 }} accessible accessibilityLabel={label} accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ padding: 16, borderRadius: 22, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Skeleton w={42} h={42} r={21} />
            <View style={{ flex: 1, gap: 8 }}>
              <Skeleton w="55%" h={14} />
              <Skeleton w="35%" h={11} />
            </View>
          </View>
          {i === 0 ? <Skeleton h={120} r={16} /> : <Skeleton w="80%" h={12} />}
        </View>
      ))}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const online = useOnline();
  const noNet = !online || (error instanceof ApiError && error.status === 0);
  // When the connection comes back, try again by itself.
  const wasOffline = useRef(!online);
  useEffect(() => {
    if (!online) { wasOffline.current = true; return; }
    if (wasOffline.current) { wasOffline.current = false; onRetry?.(); }
  }, [online, onRetry]);
  const msg = error instanceof Error ? error.message : 'Não foi possível carregar.';
  return (
    <View style={{ paddingVertical: 40, alignItems: 'center', gap: 12 }} accessibilityLiveRegion="polite">
      <Ring size={84} frac={0} stroke={9}><Icon name={noNet ? 'globe' : 'bell'} size={28} /></Ring>
      <T v="h2" center>{!online ? 'SEM INTERNET' : noNet ? 'SEM CONEXÃO' : 'NÃO DEU PARA CARREGAR'}</T>
      <T v="bodyS" tone="text2" center style={{ maxWidth: 300 }}>{msg}</T>
      {onRetry && <Button title="Tentar de novo" kind="ghost" size="m" onPress={onRetry} />}
    </View>
  );
}

/** Small pill while the phone is offline. Taps go through it. */
export function OfflineBanner() {
  const online = useOnline();
  const insets = useSafeAreaInsets();
  if (online) return null;
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', zIndex: 50, elevation: 8, left: 0, right: 0, bottom: insets.bottom + 92, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: brand.darkSurface }}>
        <Icon name="globe" size={16} color={brand.creme} />
        <T style={{ fontSize: 13, fontFamily: fonts.semibold, color: brand.creme }}>Sem internet · mostrando o que já carregou</T>
      </View>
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
  const glass = t.surface.startsWith('rgba');
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityLabel="Fechar" style={{ flex: 1, backgroundColor: t.scrim }} onPress={onClose} />
      {/* Glass palettes have translucent surfaces: the sheet gets the palette's solid background under its surface,
          so the screen behind never shows through, and a fine edge along the top. */}
      <View style={{ backgroundColor: glass ? t.bg : t.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden',
        borderWidth: 1, borderBottomWidth: 0, borderColor: t.mode === 'dark' ? 'rgba(255,255,255,0.14)' : t.border,
        shadowColor: brand.deep, shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: -8 }, elevation: 12 }}>
      <View style={{ backgroundColor: glass ? t.surface : 'transparent', paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 20, gap: 6 }}>
        <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: t.mode === 'dark' ? 'rgba(255,255,255,0.3)' : t.borderStrong, marginBottom: 8 }} />
        {title ? <T v="h2" style={{ marginBottom: 6 }}>{title}</T> : null}
        {children}
      </View>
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
