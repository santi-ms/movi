import type { DocumentKind } from './types';

/**
 * Parte pura de la carga de documentos (sin cámara ni archivos), para probarla con node: qué se pide, el tope de peso y la
 * detección del tipo real del archivo por su contenido.
 */

/** Los cuatro documentos que se piden a todo conductor, en el orden en que se muestran. */
export const REQUIRED_DOCUMENTS: { kind: DocumentKind; title: string; hint: string }[] = [
  { kind: 'identity', title: 'DNI', hint: 'Foto clara del frente y del dorso, sin reflejos. Si querés mandar las dos caras, juntalas en un PDF.' },
  { kind: 'license', title: 'Licencia de conducir', hint: 'Profesional y vigente, frente y dorso.' },
  { kind: 'vehicle', title: 'Cédula verde o título del vehículo', hint: 'Tiene que figurar tu nombre o la autorización del titular.' },
  { kind: 'insurance', title: 'Seguro del vehículo', hint: 'Póliza o comprobante de pago vigente. Sirve el PDF que te manda la aseguradora.' },
];

export const documentTitle = (kind: string) => REQUIRED_DOCUMENTS.find((d) => d.kind === kind)?.title ?? 'Documento';

/**
 * Tope del archivo en base64. La API acepta hasta 5 MB, pero la subida viaja en un pedido JSON y la plataforma donde se
 * aloja corta los pedidos de más de 4,5 MB: con 4 millones de caracteres (≈3 MB de archivo) queda margen.
 */
export const MAX_BASE64_LENGTH = 4_000_000;

/** Bytes de archivo que equivalen al tope en base64 (cada 4 caracteres son 3 bytes). */
export const MAX_FILE_BYTES = (MAX_BASE64_LENGTH * 3) / 4;

export type PickedDocument = { mime: 'image/jpeg' | 'image/png' | 'application/pdf'; dataBase64: string; name: string };

/** Error pensado para mostrarse tal cual a la persona. */
export class DocumentPickError extends Error {}

/** El tipo real sale del contenido (no del nombre ni de lo que informe el sistema): la API vuelve a comprobarlo. */
export function sniffMime(base64: string): PickedDocument['mime'] | null {
  if (base64.startsWith('/9j/')) return 'image/jpeg';
  if (base64.startsWith('iVBOR')) return 'image/png';
  if (base64.startsWith('JVBER')) return 'application/pdf';
  return null;
}

export function checkPicked(base64: string, name: string): PickedDocument {
  if (base64.length > MAX_BASE64_LENGTH) {
    throw new DocumentPickError('El archivo pesa demasiado (máximo 3 MB). Sacá la foto de nuevo o usá un PDF más liviano.');
  }
  const mime = sniffMime(base64);
  if (!mime) throw new DocumentPickError('Solo podemos recibir fotos (JPG o PNG) y archivos PDF.');
  return { mime, dataBase64: base64, name };
}
