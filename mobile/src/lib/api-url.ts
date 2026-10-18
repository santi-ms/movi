/** Compartido con Conductor por scripts/sync-design.mjs. Sin dependencias nativas. */
export function resolveApiUrl(input: { value?: string; hostUri?: string | null; development: boolean }) {
  const value = input.value?.trim();
  if (value) {
    let url: URL;
    try { url = new URL(value); } catch { throw new Error('EXPO_PUBLIC_API_URL no es una URL válida.'); }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
      throw new Error('La URL de MOVI debe ser HTTP(S), sin credenciales ni parámetros.');
    }
    const local = url.hostname === 'localhost' || url.hostname.endsWith('.localhost') || url.hostname.endsWith('.local') || /^[\d.]+$/.test(url.hostname) || url.hostname.includes(':');
    if (!input.development && (url.protocol !== 'https:' || local)) {
      throw new Error('Una build de distribución requiere una API HTTPS pública.');
    }
    return url.href.replace(/\/$/, '');
  }
  if (!input.development) throw new Error('Falta EXPO_PUBLIC_API_URL para esta build de MOVI.');
  if (input.hostUri) {
    try {
      const host = new URL(input.hostUri.includes('://') ? input.hostUri : `http://${input.hostUri}`).hostname;
      return `http://${host}:8787`;
    } catch { throw new Error('No pudimos resolver el host de desarrollo de MOVI.'); }
  }
  return 'http://localhost:8787';
}
