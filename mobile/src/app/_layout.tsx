import {
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
  Figtree_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/figtree';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, usePathname, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ConnectionBanner } from '@/components/ui/ConnectionBanner';
import { toast, ToastHost } from '@/components/ui/Toast';
import { AppCrash } from '@/components/AppCrash';
import { UpdateRequired } from '@/components/UpdateRequired';
// El conductor define su tarea de ubicación en segundo plano al cargar el módulo:
// iOS puede despertar la app sin pantallas montadas.
import { setBackgroundTracking } from '@/driver/lib/tracking';
import { usePrefs as useDriverPrefs } from '@/driver/store/prefs';
import { useSession as useDriverSession } from '@/driver/store/session';
import { api, ApiError } from '@/lib/api';
import { useAppHealth } from '@/lib/connection';
import { installErrorReporting, reportError, setCurrentRoute } from '@/lib/error-report';
import { setupNotificationHandler, useNotificationRouting, usePushRegistration } from '@/lib/push';
import { api as driverApi } from '@/driver/lib/api';
import { usePrefs } from '@/store/prefs';
import { useAppStatus } from '@/store/app-status';
import { useSession } from '@/store/session';
import { useTrip } from '@/store/trip';
import { ThemeProvider, useTheme } from '@/theme';

setupNotificationHandler();
installErrorReporting();
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 350, fade: true });

// Con la app en segundo plano no se consulta nada: React Native no tiene "foco de ventana".
focusManager.setEventListener((handleFocus) => {
  const sub = AppState.addEventListener('change', (s) => handleFocus(s === 'active'));
  return () => sub.remove();
});

// `networkMode: 'always'`: no se pausan las consultas porque el navegador diga que no hay red (en el teléfono ese aviso no existe y en la web
// no es confiable). Si falla, la consulta falla de verdad y la capa de conexión (lib/connection.ts) decide si hay que avisar.
const queryClient = new QueryClient({
  defaultOptions: {
    mutations: { networkMode: 'always' },
    queries: {
      networkMode: 'always',
      staleTime: 20_000,
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
    },
  },
});

function AppStack() {
  const t = useTheme();
  const pathname = usePathname();
  useEffect(() => setCurrentRoute(pathname), [pathname]);
  const riderToken = useSession((s) => s.token);
  const driverToken = useDriverSession((s) => s.token);
  // Cada modo registra el teléfono con su propia sesión; al tocar un aviso se abre la pantalla que corresponde.
  usePushRegistration(riderToken, api.registerPushDevice);
  usePushRegistration(driverToken, driverApi.registerPushDevice);
  useNotificationRouting(Boolean(riderToken || driverToken));
  // Versión mínima, conexión y sesión vencida (docs/ACTUALIZACION.md)
  useAppHealth(queryClient);
  const sessionExpired = useAppStatus((s) => s.sessionExpired);
  useEffect(() => {
    if (!sessionExpired) return;
    useAppStatus.getState().ackSessionExpired();
    queryClient.clear();
    if (sessionExpired === 'rider') useTrip.getState().reset();
    else void setBackgroundTracking(false).catch(() => {});
    toast.info('Tu sesión venció', 'Ingresá de nuevo para seguir.');
  }, [sessionExpired]);
  return (
    <>
      <StatusBar style={t.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: t.bg },
          animation: 'default',
        }}>
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="permissions" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="home" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="driver" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="search" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="rate" options={{ presentation: 'fullScreenModal', animation: 'fade_from_bottom', gestureEnabled: false }} />
        <Stack.Screen name="chat" options={{ presentation: 'modal' }} />
        {(['payment', 'note', 'safety', 'cancel', 'report', 'block'] as const).map((name) => (
          <Stack.Screen
            key={name}
            name={name}
            options={{
              presentation: 'formSheet',
              sheetAllowedDetents: 'fitToContents',
              sheetGrabberVisible: true,
              sheetCornerRadius: 30,
              contentStyle: { backgroundColor: t.bgElevated },
            }}
          />
        ))}
      </Stack>
      <ConnectionBanner />
      <ToastHost />
      <UpdateRequired />
    </>
  );
}

/** Si se rompe el dibujo de una pantalla: se avisa a la API y se ofrece reintentar en vez de dejar la app en blanco. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => reportError(error, 'render_error', true), [error]);
  return <AppCrash retry={() => void retry()} />;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Figtree_800ExtraBold,
  });
  const sessionReady = useSession((s) => s.hydrated);
  const prefsReady = usePrefs((s) => s.hydrated);
  const driverSessionReady = useDriverSession((s) => s.hydrated);
  const driverPrefsReady = useDriverPrefs((s) => s.hydrated);
  const ready = fontsLoaded && sessionReady && prefsReady && driverSessionReady && driverPrefsReady;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <AppStack />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
