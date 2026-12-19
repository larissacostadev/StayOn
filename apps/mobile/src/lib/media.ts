import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { Alert, Linking, Platform } from 'react-native';

// On the web the browser's own file picker asks nothing first, and waiting on a permission call can
// make Safari drop the tap and refuse to open the picker.
const web = Platform.OS === 'web';

export type PickedMedia = { uri: string; mimeType?: string | null; fileName?: string | null; type: 'image' | 'video' };

function denied(what: string) {
  Alert.alert(`Sem acesso ${what}`, `Libere o acesso ${what} nos Ajustes do iPhone para continuar.`, [
    { text: 'Agora não', style: 'cancel' },
    { text: 'Abrir Ajustes', onPress: () => Linking.openSettings() },
  ]);
}

/**
 * Photos are re-saved as JPEG before upload: HEIC becomes JPEG, the size is capped and the
 * metadata (location, camera) is left behind, with the rotation already applied to the pixels.
 */
async function toPicked(a: ImagePicker.ImagePickerAsset): Promise<PickedMedia> {
  if (a.type === 'video') return { uri: a.uri, mimeType: a.mimeType, fileName: a.fileName, type: 'video' };
  try {
    const big = Math.max(a.width ?? 0, a.height ?? 0) > 2048;
    const r = await manipulateAsync(a.uri, big ? [{ resize: (a.width ?? 0) >= (a.height ?? 0) ? { width: 2048 } : { height: 2048 } }] : [], { compress: 0.82, format: SaveFormat.JPEG });
    return { uri: r.uri, mimeType: 'image/jpeg', fileName: 'foto.jpg', type: 'image' };
  } catch {
    return { uri: a.uri, mimeType: a.mimeType, fileName: a.fileName, type: 'image' };
  }
}

/** Camera capture (photo or short video). Returns null when cancelled or not allowed. */
export async function fromCamera(kind: 'images' | 'videos', opts: { square?: boolean } = {}): Promise<PickedMedia | null> {
  const perm = web ? { granted: true } : await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) { denied('à câmera'); return null; }
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: [kind], quality: 0.8, videoMaxDuration: 60, allowsEditing: !!opts.square, aspect: opts.square ? [1, 1] : undefined });
  return r.canceled ? null : toPicked(r.assets[0]);
}

/** Gallery picker. `limit` > 1 enables multiple selection (no crop in that mode). */
export async function fromLibrary(kinds: ImagePicker.MediaType[], opts: { limit?: number; square?: boolean } = {}): Promise<PickedMedia[]> {
  const perm = web ? { granted: true } : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) { denied('às fotos'); return []; }
  const multiple = (opts.limit ?? 1) > 1;
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: kinds, quality: 0.8, allowsMultipleSelection: multiple, selectionLimit: opts.limit ?? 1,
    allowsEditing: !multiple && !!opts.square, aspect: opts.square ? [1, 1] : undefined,
  });
  return r.canceled ? [] : Promise.all(r.assets.map(toPicked));
}
