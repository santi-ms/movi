import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Configuración de MOVI.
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
  throw new Error('Definí EXPO_PUBLIC_API_URL con una URL HTTPS antes de compilar MOVI.');
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'MOVI',
  slug: 'movi',
  version: VERSION,
  orientation: 'portrait',
  scheme: 'movi',
  userInterfaceStyle: 'automatic',
  icon: './assets/images/icon.png',
  backgroundColor: '#FFC915',
  ios: {
    bundleIdentifier: 'ar.movi.app',
    buildNumber: process.env.BUILD_NUMBER ?? '1',
    icon: './assets/movi.icon',
    supportsTablet: false,
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      CFBundleDevelopmentRegion: 'es',
      CFBundleAllowMixedLocalizations: true,
      NSLocationWhenInUseUsageDescription:
        'MOVI usa tu ubicación para buscarte el conductor más cercano y completar automáticamente desde dónde salís.',
      NSLocationAlwaysAndWhenInUseUsageDescription:
        'MOVI usa tu ubicación para buscarte el conductor más cercano mientras esperás tu viaje.',
      ITSAppUsesNonExemptEncryption: false,
      LSApplicationQueriesSchemes: ['whatsapp', 'tel'],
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
    'expo-secure-store',
    'expo-web-browser',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#FFC915',
        image: './assets/images/splash-icon.png',
        imageWidth: 120,
        dark: { backgroundColor: '#0A0B0E', image: './assets/images/splash-icon-dark.png' },
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'MOVI usa tu ubicación para buscarte el conductor más cercano y completar automáticamente desde dónde salís.',
      },
    ],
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
