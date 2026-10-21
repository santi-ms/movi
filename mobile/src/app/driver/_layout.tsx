import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { Screen } from '@/components/ui/Screen';
import { Feedback } from '@/driver/components/Feedback';
import { api } from '@/driver/lib/api';
import { leaveDriverMode } from '@/driver/lib/mode';
import { setBackgroundTracking } from '@/driver/lib/tracking';
import { useChatSeen } from '@/driver/store/chat';
import { useProfileDraft } from '@/driver/store/profile-draft';
import { useSession } from '@/driver/store/session';
import { useTheme } from '@/theme';

/**
 * Modo conductor de MOVI. Tiene su propia sesión (cuenta de conductor) y sus propias
 * consultas, todas con el prefijo ['driver'], para no mezclarse con las del pasajero.
 */
export default function DriverLayout() {
  const t = useTheme();
  const client = useQueryClient();
  const token = useSession((s) => s.token);
  const account = useSession((s) => s.account);
  const driver = useSession((s) => s.driver);
  const profile = useQuery({ queryKey: ['driver', 'session', token], queryFn: api.me, enabled: Boolean(token), refetchOnWindowFocus: 'always', staleTime: 0 });

  useEffect(() => {
    if (profile.data && token && useSession.getState().token === token) useSession.getState().setProfile(profile.data.account, profile.data.driver);
  }, [profile.data, token]);

  const approved = Boolean(driver && account?.status === 'approved');
  useEffect(() => {
    if (!approved || !token) void setBackgroundTracking(false);
  }, [approved, token]);

  // Al cambiar o cerrar la sesión de conductor se limpia solo lo del conductor.
  useEffect(
    () =>
      useSession.subscribe((next, previous) => {
        if (next.token === previous.token) return;
        void client.cancelQueries({ queryKey: ['driver'] });
        client.removeQueries({ queryKey: ['driver'] });
        useChatSeen.setState({ seen: {} });
        if (previous.token) {
          void setBackgroundTracking(false);
          useProfileDraft.getState().clear();
        }
        // Sesión cerrada (a propósito o vencida): se vuelve al modo pasajero. Un instante después,
        // para que el guard de este navegador termine de quitar las pantallas antes de salir.
        if (previous.token && !next.token) setTimeout(leaveDriverMode, 0);
      }),
    [client],
  );

  if (token && !profile.data) {
    return (
      <Screen title="Modo conductor" back={false}>
        <Feedback loading={profile.isPending} error={profile.error} retry={() => void profile.refetch()} />
      </Screen>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: 'default' }}>
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Screen name="help" />
      <Stack.Protected guard={!token}>
        <Stack.Screen name="auth" />
      </Stack.Protected>
      <Stack.Protected guard={Boolean(token)}>
        <Stack.Screen name="account" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="documents" />
        <Stack.Screen name="pending" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Protected guard={approved}>
          <Stack.Screen name="home" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="earnings" />
          <Stack.Screen name="history" />
          <Stack.Screen name="pin" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="chat" options={{ presentation: 'modal' }} />
          <Stack.Screen name="report" options={{ presentation: 'modal' }} />
          <Stack.Screen name="block" options={{ presentation: 'modal' }} />
        </Stack.Protected>
      </Stack.Protected>
    </Stack>
  );
}
