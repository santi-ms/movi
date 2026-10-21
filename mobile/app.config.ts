import type { ConfigContext, ExpoConfig } from 'expo/config';
import { withEntitlementsPlist } from 'expo/config-plugins';

/**
 * Configuración de MOVI: una sola app con modo pasajero y modo conductor.
 * Variables (se cargan en Codemagic o en un .env local):
 *  - EXPO_PUBLIC_API_URL ......... URL pública de la API (obligatoria en builds de tienda)
 *  - IOS_GOOGLE_MAPS_API_KEY ..... activa Google Maps en iOS (si no, Apple Maps)
 *  - ANDROID_GOOGLE_MAPS_API_KEY . Google Maps en Android
 *  - BUILD_NUMBER ................ número de build creciente (Codemagic usa la fecha)
 *  - EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID  ID de cliente de Google para iOS (Google Cloud → Credenciales). Sin él no
 *    aparece "Continuar con Google" y no se registra el esquema de regreso de Google.
 *  - APPLE_SIGN_IN=false ......... quita "Iniciar sesión con Apple" de la firma (solo si el App ID todavía no tiene esa
 *    capacidad activada en Apple Developer; Apple la exige para publicar si hay otro ingreso con cuenta externa).
 */
const VERSION = '1.0.0';
const iosMapsKey = process.env.IOS_GOOGLE_MAPS_API_KEY;
const androidMapsKey = process.env.ANDROID_GOOGLE_MAPS_API_KEY;
const apiUrl = process.env.EXPO_PUBLIC_API_URL;
const appleSignIn = process.env.APPLE_SIGN_IN !== 'false';
// Avisos push: apagados por defecto. Encenderlos agrega el permiso "aps-environment" y exige antes activar "Push Notifications" en el App ID
// de Apple (si no, la firma falla) y tener el proyecto de Expo con la clave de APNs. Pasos en docs/PUSH.md.
const push = process.env.EXPO_PUBLIC_PUSH_ENABLED === 'true';
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
if (googleIosClientId && !/^[0-9]+-[a-z0-9]+[.]apps[.]googleusercontent[.]com$/.test(googleIosClientId)) {
  throw new Error('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID no parece un ID de cliente de Google (termina en .apps.googleusercontent.com).');
}
// Google vuelve a la app por un esquema propio: el ID de cliente al revés.
const googleScheme = googleIosClientId ? 'com.googleusercontent.apps.' + googleIosClientId.replace('.apps.googleusercontent.com', '') : null;
if (process.env.NODE_ENV === 'production' && !apiUrl?.startsWith('https://')) {
  throw new Error('Definí EXPO_PUBLIC_API_URL con una URL HTTPS antes de compilar MOVI.');
}

// Ubicación: el pasajero solo la usa con la app abierta. "Siempre" se pide únicamente en
// modo conductor, cuando se conecta para recibir viajes (seguir mandándola con Waze o Google Maps).
const WHEN_IN_USE =
  'MOVI usa tu ubicación para buscarte el conductor más cercano y completar desde dónde salís. Si manejás con MOVI, también para ofrecerte viajes cerca.';
const ALWAYS =
  'Solo si manejás con MOVI: mientras estás en línea o en un viaje, la app sigue compartiendo tu ubicación con el pasajero aunque estés usando Google Maps o Waze.';

const build = ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'MOVI',
  slug: 'movi',
  version: VERSION,
  orientation: 'portrait',
  scheme: googleScheme ? ['movi', googleScheme] : 'movi',
  userInterfaceStyle: 'automatic',
  icon: './assets/images/icon.png',
  backgroundColor: '#FFC915',
  ios: {
    bundleIdentifier: 'ar.movi.app',
    buildNumber: process.env.BUILD_NUMBER ?? '1',
    icon: './assets/movi.icon',
    supportsTablet: false,
    usesAppleSignIn: appleSignIn,
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      CFBundleDevelopmentRegion: 'es',
      CFBundleAllowMixedLocalizations: true,
      NSLocationWhenInUseUsageDescription: WHEN_IN_USE,
      NSLocationAlwaysAndWhenInUseUsageDescription: ALWAYS,
      ITSAppUsesNonExemptEncryption: false,
      // Modo conductor: navegar con Google Maps o Waze, llamar y escribir por WhatsApp al pasajero.
      LSApplicationQueriesSchemes: ['comgooglemaps', 'waze', 'tel', 'whatsapp'],
    },
  },
  android: {
    package: 'ar.movi.app',
    versionCode: Number(process.env.BUILD_NUMBER ?? 1) % 2_100_000_000,
    adaptiveIcon: {
      backgroundColor: '#FFC915',
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    permissions: ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION'],
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'single',
    favicon: './assets/images/favicon.png',
  },
  locales: { es: './locales/es.json' },
  plugins: [
    'expo-router',
    // Solo guarda el token en el llavero: sin Face ID (no se usa autenticación biométrica).
    ['expo-secure-store', { faceIDPermission: false }],
    'expo-web-browser',
    // Documentos del conductor (DNI, licencia, seguro): foto con la cámara o desde la galería. Sin micrófono.
    [
      'expo-image-picker',
      {
        cameraPermission: 'MOVI usa la cámara para que saques una foto de tus documentos cuando te registrás como conductor.',
        photosPermission: 'MOVI accede a tus fotos solo para que elijas la imagen de un documento cuando te registrás como conductor.',
        microphonePermission: false,
      },
    ],
    ...(appleSignIn ? ['expo-apple-authentication'] : []),
    ...(push ? [['expo-notifications', { mode: 'production' }] as [string, Record<string, unknown>]] : []),
    [
      'expo-splash-screen',
      {
        backgroundColor: '#FFC915',
        image: './assets/images/splash-icon.png',
        imageWidth: 240,
        dark: { backgroundColor: '#0A0B0E', image: './assets/images/splash-icon-dark.png' },
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission: WHEN_IN_USE,
        locationAlwaysAndWhenInUsePermission: ALWAYS,
        // iOS 11+ usa solo la clave AlwaysAndWhenInUse; la antigua y el movimiento (podómetro) no se usan.
        locationAlwaysPermission: false,
        motionUsagePermission: false,
        // Precisión exacta temporal (aviso en inglés de Expo): la app no la pide.
        locationFullAccuracyPermission: false,
        // Modo conductor: seguir mandando la ubicación con Waze o Google Maps adelante
        // (requiere build propio, no Expo Go).
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    // Solo reproduce el aviso de pedido entrante: sin micrófono ni audio en segundo plano.
    ['expo-audio', { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false }],
    [
      'react-native-maps',
      {
        ...(iosMapsKey ? { iosGoogleMapsApiKey: iosMapsKey } : {}),
        ...(androidMapsKey ? { androidGoogleMapsApiKey: androidMapsKey } : {}),
      },
    ],
  ],
  extra: {
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? null,
    // Google Maps en iPhone solo si hay clave: así no puede quedar una variable sin la otra (sin clave, Google no arranca).
    googleMapsOnIos: Boolean(iosMapsKey),
    ...(push && process.env.EXPO_PUBLIC_EAS_PROJECT_ID ? { eas: { projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID } } : {}),
  },
  experiments: {
    typedRoutes: false,
    reactCompiler: true,
  },
});

/**
 * Expo aplica solo el plugin de `expo-notifications` apenas el paquete está instalado, aunque no figure en `plugins`, y ese
 * plugin agrega la capacidad "Push Notifications" (`aps-environment`) a la firma. Con el perfil de distribución actual (sin esa
 * capacidad) Xcode rechaza el archivo: "Provisioning profile doesn't include the Push Notifications capability" (build de
 * Codemagic del 20/10/2026, código 65). Mientras los avisos estén apagados se saca la entitlement; al encenderlos
 * (EXPO_PUBLIC_PUSH_ENABLED=true) se conserva, y antes hay que activar "Push Notifications" en el App ID (docs/PUSH.md).
 * Este plugin se registra antes que los demás, así que su modificación corre después de la de expo-notifications.
 */
export default (context: ConfigContext): ExpoConfig =>
  push
    ? build(context)
    : withEntitlementsPlist(build(context), (c) => {
        delete c.modResults['aps-environment'];
        return c;
      });
