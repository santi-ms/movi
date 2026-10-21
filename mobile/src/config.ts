import Constants from 'expo-constants';
import { resolveApiUrl } from './lib/api-url';

/**
 * URL de la API.
 * - Producción: EXPO_PUBLIC_API_URL (se define en Codemagic al compilar).
 * - Desarrollo: si no está definida, usa la IP de tu PC que ya conoce Expo
 *   (la misma que muestra el QR) con el puerto 8787 de `npm run dev` en /api.
 */

const httpsOnly = (value?: string) => (value?.trim().startsWith('https://') ? value.trim() : '');

export const config = {
  apiUrl: resolveApiUrl({ value: process.env.EXPO_PUBLIC_API_URL, hostUri: Constants.expoConfig?.hostUri, development: __DEV__ }),
  /** Si no hay GPS (o se denegó el permiso), el mapa arranca acá: Oberá, Misiones. */
  fallbackLocation: { lat: -27.4862, lng: -55.1196 },
  // Canales y documentos reales llegan por configuración pública; vacíos = no se muestran.
  supportEmail: process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() ?? '',
  supportWhatsapp: (process.env.EXPO_PUBLIC_SUPPORT_WHATSAPP ?? '').replace(/\D/g, ''),
  termsUrl: httpsOnly(process.env.EXPO_PUBLIC_TERMS_URL),
  privacyUrl: httpsOnly(process.env.EXPO_PUBLIC_PRIVACY_URL),
  emergencyNumber: '911',
  /** Enlace para actualizar si la API no lo manda (App Store o TestFlight). Vacío = se pide buscar la app. */
  appStoreUrl: httpsOnly(process.env.EXPO_PUBLIC_APP_STORE_URL),
  /** Se enciende solo cuando la build tiene IOS_GOOGLE_MAPS_API_KEY (lo resuelve app.config.ts). Sin clave, iOS usa Apple Maps. */
  googleMapsOnIos: Constants.expoConfig?.extra?.googleMapsOnIos === true,
  /** Avisar a la API cuando la app se rompe (lib/error-report.ts). Encendido en las builds; en desarrollo, solo con EXPO_PUBLIC_REPORT_ERRORS=true. */
  reportErrors: process.env.EXPO_PUBLIC_REPORT_ERRORS ? process.env.EXPO_PUBLIC_REPORT_ERRORS === "true" : !__DEV__,
  /** Avisos push: apagados hasta tener el proyecto de Expo y la clave de APNs (docs/PUSH.md). */
  pushEnabled: process.env.EXPO_PUBLIC_PUSH_ENABLED === 'true',
  easProjectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() ?? '',
  /** Modo conductor: cada cuánto manda la ubicación y pregunta por pedidos, con la pantalla abierta. */
  pingIntervalMs: 3000,
} as const;
