import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { checkPicked, DocumentPickError, MAX_FILE_BYTES, type PickedDocument } from './documents-core';

export * from './documents-core';

/** Calidad 0,6 en JPEG: se lee bien el documento y una foto de celular queda por debajo del tope. */
const IMAGE_OPTIONS = { mediaTypes: 'images', quality: 0.6, base64: true, exif: false, allowsEditing: false } as const;

function fromImageResult(result: ImagePicker.ImagePickerResult): PickedDocument | null {
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset?.base64) throw new DocumentPickError('No pudimos leer la foto. Probá de nuevo.');
  return checkPicked(asset.base64, asset.fileName ?? 'foto.jpg');
}

export async function pickFromCamera(): Promise<PickedDocument | null> {
  if (Platform.OS !== 'web') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new DocumentPickError('Para sacar la foto necesitamos permiso para usar la cámara. Podés darlo en Ajustes, o elegir la foto de tu galería.');
    }
  }
  return fromImageResult(await ImagePicker.launchCameraAsync(IMAGE_OPTIONS));
}

export async function pickFromLibrary(): Promise<PickedDocument | null> {
  return fromImageResult(await ImagePicker.launchImageLibraryAsync(IMAGE_OPTIONS));
}

export async function pickPdf(): Promise<PickedDocument | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;
  // Se rechaza antes de leer el archivo entero en memoria.
  if (asset.size && asset.size > MAX_FILE_BYTES) {
    throw new DocumentPickError('El PDF pesa más de 3 MB. Probá con uno más liviano o sacale una foto.');
  }
  let base64 = asset.base64;
  if (!base64) {
    // La lectura de archivos es nativa; se importa recién acá para que la web no la cargue.
    const { File } = await import('expo-file-system');
    base64 = await new File(asset.uri).base64();
  }
  return checkPicked(base64, asset.name);
}
