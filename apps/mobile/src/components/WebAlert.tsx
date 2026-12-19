import { useSyncExternalStore } from 'react';
import { Alert, Modal, Platform, Pressable, View, type AlertButton } from 'react-native';
import { T } from '@/components/Text';
import { Button } from '@/components/Button';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Alert.alert does nothing in the browser, so on the web app every "Finalizar o treino?", "Apagar?" and
 * friends silently failed. On the web, Alert.alert is replaced by this dialog in the app's own design;
 * on the phone the native alert stays.
 */
type Pending = { title: string; message?: string; buttons: AlertButton[] };
let current: Pending | null = null;
const subs = new Set<() => void>();
const set = (p: Pending | null) => { current = p; subs.forEach((f) => f()); };

export function installWebAlert() {
  if (Platform.OS !== 'web') return;
  Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
    set({ title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] });
  };
}

export function WebAlertHost() {
  const t = useTheme();
  const p = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => current, () => current);
  if (Platform.OS !== 'web' || !p) return null;
  const press = (b?: AlertButton) => { set(null); b?.onPress?.(); };
  const cancel = p.buttons.find((b) => b.style === 'cancel');
  // The main choice goes on top in the brand gradient; a destructive one in red; cancel last, as a plain button.
  const actions = p.buttons.filter((b) => b !== cancel);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => press(cancel)}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: 'rgba(15,7,22,0.45)' }}>
        <Pressable accessibilityLabel="Fechar" style={{ position: 'absolute', inset: 0 }} onPress={() => cancel && press(cancel)} />
        <View accessibilityRole="alert" style={{ width: '100%', maxWidth: 360, borderRadius: 28, padding: 22, gap: 16, backgroundColor: t.mode === 'dark' ? '#1A1226' : '#FFFFFF',
          borderWidth: 1, borderColor: t.mode === 'dark' ? 'rgba(255,255,255,0.12)' : t.border,
          shadowColor: brand.deep, shadowOpacity: 0.3, shadowRadius: 30, shadowOffset: { width: 0, height: 14 } }}>
          <View style={{ gap: 6 }}>
            <T style={{ fontFamily: fonts.semibold, fontSize: 19, color: t.text }}>{p.title}</T>
            {p.message ? <T v="bodyS" tone="text2">{p.message}</T> : null}
          </View>
          <View style={{ gap: 8 }}>
            {[...actions.filter((b) => b.style !== 'destructive'), ...actions.filter((b) => b.style === 'destructive')].map((b, i) => (
              <Button key={i} title={b.text ?? 'OK'} full kind={b.style === 'destructive' ? 'danger' : i === 0 ? 'primary' : 'ghost'} onPress={() => press(b)} />
            ))}
            {cancel ? <Button title={cancel.text ?? 'Cancelar'} full kind="ghost" onPress={() => press(cancel)} /> : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}
