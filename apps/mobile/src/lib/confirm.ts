import { Alert } from 'react-native';

/** Yes/no question before a destructive action. Native alert on the phone; on the web, the app's own dialog (components/WebAlert). */
export function confirmAction(title: string, message: string | undefined, okText: string, onOk: () => void) {
  Alert.alert(title, message, [{ text: 'Cancelar', style: 'cancel' }, { text: okText, style: 'destructive', onPress: onOk }]);
}
