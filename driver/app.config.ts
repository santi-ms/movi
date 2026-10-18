import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Configuración de MOVI Conductor (app para quienes manejan).
 * Variables (se cargan en Codemagic o en un .env local):
 *  - EXPO_PUBLIC_API_URL ......... URL pública de la API (obligatoria en builds de tienda)
 *  - IOS_GOOGLE_MAPS_API_KEY ..... activa Google Maps en iOS (si no, Apple Maps)
 *  - ANDROID_GOOGLE_MAPS_API_KEY . Google Maps en Android
 *  - BUILD_NUMBER ................ número de build creciente (Codemagic usa la fecha)
 */
const VERSION = '1.0.0';
const iosMapsKey = process.env.IOS_GOOGLE_MAPS_API_KEY;
const androidMapsKey = process.env.ANDROID_GOOGLE_MAPS_API_KEY;
const apiUrl = process.env.EXPO_PUBLIC_API_URL;
if (process.env.NODE_ENV === 'production' && !apiUrl?.startsWith('https://')) {
  throw new Error('Definí EXPO_PUBLIC_API_URL con una URL HTTPS antes de compilar MOVI Conductor.');
}

const WHEN_IN_USE =
  'MOVI Conductor usa tu ubicación para ofrecerte viajes cerca y mostrarle al pasajero dónde estás mientras vas a buscarlo.';
const ALWAYS =
  'Mientras estás en línea o en un viaje, MOVI Conductor sigue compartiendo tu ubicación con el pasajero aunque estés usando Google Maps o Waze.';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'MOVI Conductor',
  slug: 'movi-conductor',
  version: VERSION,
  orientation: 'portrait',
  scheme: 'moviconductor',
  userInterfaceStyle: 'automatic',
  icon: './assets/images/icon.png',
  backgroundColor: '#0E0F13',
  ios: {
    bundleIdentifier: 'ar.movi.conductor',
    buildNumber: process.env.BUILD_NUMBER ?? '1',
    icon: './assets/movi.icon',
    supportsTablet: false,
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      CFBundleDevelopmentRegion: 'es',
      CFBundleAllowMixedLocalizations: true,
      NSLocationWhenInUseUsageDescription: WHEN_IN_USE,
      NSLocationAlwaysAndWhenInUseUsageDescription: ALWAYS,
      ITSAppUsesNonExemptEncryption: false,
      // Navegación con Google Maps o Waze, llamar y escribir por WhatsApp al pasajero.
      LSApplicationQueriesSchemes: ['comgooglemaps', 'waze', 'tel', 'whatsapp'],
    },
  },
  android: {
    package: 'ar.movi.conductor',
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
    'expo-secure-store',
    'expo-web-browser',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#0E0F13',
        image: './assets/images/splash-icon-dark.png',
        imageWidth: 120,
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission: WHEN_IN_USE,
        locationAlwaysAndWhenInUsePermission: ALWAYS,
        // Seguir mandando la ubicación con Waze o Google Maps adelante (requiere build propio, no Expo Go).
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
  },
  experiments: {
    typedRoutes: false,
    reactCompiler: true,
  },
});
