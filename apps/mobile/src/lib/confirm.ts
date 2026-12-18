import { Alert, Platform } from 'react-native';

/** Yes/no question before a destructive action. On the phone, the native alert; on the web preview (where Alert does nothing), the browser's confirm. */
export function confirmAction(title: string, message: string | undefined, okText: string, onOk: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(message ? `${title}\n\n${message}` : title)) onOk();
    return;
  }
  Alert.alert(title, message, [{ text: 'Cancelar', style: 'cancel' }, { text: okText, style: 'destructive', onPress: onOk }]);
}
