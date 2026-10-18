import Constants from 'expo-constants';

/**
 * URL de la API.
 * - Producción: EXPO_PUBLIC_API_URL (se define en Codemagic al compilar).
 * - Desarrollo: si no está definida, usa la IP de tu PC que ya conoce Expo
 *   (la misma que muestra el QR) con el puerto 8787 de `npm run dev` en /api.
 */
function resolveApiUrl() {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host) return `http://${host}:8787`;
  return 'http://localhost:8787';
}

export const config = {
  apiUrl: resolveApiUrl(),
  /** Si no hay GPS (o se denegó el permiso), el mapa arranca acá: Oberá, Misiones. */
  fallbackLocation: { lat: -27.4862, lng: -55.1196 },
  supportEmail: 'hola@movi.ar',
  supportWhatsapp: '5493755000000',
  termsUrl: 'https://movi.ar/terminos',
  privacyUrl: 'https://movi.ar/privacidad',
  emergencyNumber: '911',
  googleMapsOnIos: process.env.EXPO_PUBLIC_GOOGLE_MAPS_IOS === "true",
} as const;
