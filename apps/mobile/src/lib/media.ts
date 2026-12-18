import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking } from 'react-native';

export type PickedMedia = { uri: string; mimeType?: string | null; fileName?: string | null; type: 'image' | 'video' };

function denied(what: string) {
  Alert.alert(`Sem acesso ${what}`, `Libere o acesso ${what} nos Ajustes do iPhone para continuar.`, [
    { text: 'Agora não', style: 'cancel' },
    { text: 'Abrir Ajustes', onPress: () => Linking.openSettings() },
  ]);
}

const toPicked = (a: ImagePicker.ImagePickerAsset): PickedMedia => ({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName, type: a.type === 'video' ? 'video' : 'image' });

/** Camera capture (photo or short video). Returns null when cancelled or not allowed. */
export async function fromCamera(kind: 'images' | 'videos', opts: { square?: boolean } = {}): Promise<PickedMedia | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) { denied('à câmera'); return null; }
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: [kind], quality: 0.8, videoMaxDuration: 60, allowsEditing: !!opts.square, aspect: opts.square ? [1, 1] : undefined });
  return r.canceled ? null : toPicked(r.assets[0]);
}

/** Gallery picker. `limit` > 1 enables multiple selection (no crop in that mode). */
export async function fromLibrary(kinds: ImagePicker.MediaType[], opts: { limit?: number; square?: boolean } = {}): Promise<PickedMedia[]> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) { denied('às fotos'); return []; }
  const multiple = (opts.limit ?? 1) > 1;
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: kinds, quality: 0.8, allowsMultipleSelection: multiple, selectionLimit: opts.limit ?? 1,
    allowsEditing: !multiple && !!opts.square, aspect: opts.square ? [1, 1] : undefined,
  });
  return r.canceled ? [] : r.assets.map(toPicked);
}
