import {
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
  Figtree_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/figtree';
import { focusManager, QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastHost } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api';
import { Feedback } from '@/components/Feedback';
import { Screen } from '@/components/ui/Screen';
import { setBackgroundTracking } from '@/lib/tracking';
import { useChatSeen } from '@/store/chat';
import { useProfileDraft } from '@/store/profile-draft';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';
import { ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 350, fade: true });

// Con la app en segundo plano no consultamos pedidos: el conductor no los vería.
focusManager.setEventListener((handleFocus) => {
  const sub = AppState.addEventListener('change', (s) => handleFocus(s === 'active'));
  return () => sub.remove();
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
    },
  },
});

function AppStack() {
  const t = useTheme();
  const token = useSession((s) => s.token);
  const account = useSession((s) => s.account);
  const driver = useSession((s) => s.driver);
  const profile = useQuery({ queryKey: ['session', token], queryFn: api.me, enabled: Boolean(token), refetchOnWindowFocus: 'always', staleTime: 0 });
  useEffect(() => {
    if (profile.data && token && useSession.getState().token === token) useSession.getState().setProfile(profile.data.account, profile.data.driver);
  }, [profile.data, token]);
  const approved = Boolean(driver && account?.status === 'approved');
  useEffect(() => { if (!approved || !token) void setBackgroundTracking(false); }, [approved, token]);
  if (token && !profile.data) return <Screen title="MOVI Conductor" back={false}><Feedback loading={profile.isPending} error={profile.error} retry={() => void profile.refetch()} /></Screen>;
  return (
    <>
      <StatusBar style={t.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: 'default' }}>
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="help" />
        <Stack.Protected guard={!token}>
          <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
          <Stack.Screen name="auth" />
        </Stack.Protected>
        <Stack.Protected guard={Boolean(token)}>
          <Stack.Screen name="account" />
          <Stack.Screen name="signup" />
          <Stack.Screen name="pending" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Protected guard={approved}>
            <Stack.Screen name="home" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="earnings" />
            <Stack.Screen name="history" />
            <Stack.Screen name="pin" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="chat" options={{ presentation: 'modal' }} />
          </Stack.Protected>
        </Stack.Protected>
      </Stack>
      <ToastHost />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Figtree_800ExtraBold });
  const sessionReady = useSession((s) => s.hydrated);
  const prefsReady = usePrefs((s) => s.hydrated);
  const ready = fontsLoaded && sessionReady && prefsReady;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  useEffect(() => useSession.subscribe((next, previous) => {
    if (next.token !== previous.token) {
      void queryClient.cancelQueries();
      queryClient.clear();
      useChatSeen.setState({ seen: {} });
      if (previous.token) {
        void setBackgroundTracking(false);
        useProfileDraft.getState().clear();
      }
    }
  }), []);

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
