import * as AppleAuthentication from 'expo-apple-authentication';
import * as Device from 'expo-device';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { MethodButton } from '@/components/auth/MethodButton';
import { api, ApiError, type SocialProvider } from '@/lib/api';
import { finishAuth } from '@/lib/auth';
import { haptic } from '@/lib/haptics';
import { localAvailability, signInWithApple, signInWithGoogle, socialTestMode } from '@/lib/social';
import { api as driverApi } from '@/driver/lib/api';
import { enterDriverMode } from '@/driver/lib/mode';
import { useSession as useDriverSession } from '@/driver/store/session';
import { usePrefs } from '@/store/prefs';
import { useSocialLink } from '@/store/social-link';
import { useSession } from '@/store/session';

/** "G" de Google con sus cuatro colores (marca oficial: no se modifica). */
function GoogleG({ size = 22 }: { size?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
    </View>
  );
}

/** Qué formas de ingreso externas hay: las que este teléfono puede usar Y que la API tiene configuradas. Una sola consulta por sesión. */
export type Availability = Record<SocialProvider, boolean> & { phone: boolean; phoneRequired: boolean };
let availability: Promise<Availability> | null = null;
function loadAvailability() {
  availability ??= (async () => {
    const [local, remote] = await Promise.all([localAvailability(), api.providers().catch(() => ({ google: false, apple: false, phone: true, phoneRequired: false }))]);
    return { apple: local.apple && remote.apple, google: local.google && remote.google, phone: remote.phone, phoneRequired: remote.phoneRequired };
  })();
  // Si no hay ninguna (por ejemplo, sin conexión), la próxima pantalla vuelve a preguntar.
  void availability.then((a) => {
    if (!a.apple && !a.google) availability = null;
  });
  return availability;
}

export function useSocialAvailability() {
  const [available, setAvailable] = useState<Availability | null>(null);
  useEffect(() => {
    let alive = true;
    void loadAvailability().then((a) => alive && setAvailable(a));
    return () => {
      alive = false;
    };
  }, []);
  return available;
}

type Props = { mode: 'rider' | 'driver'; from?: string };

/**
 * Botones de Apple y Google. Solo aparecen los que este teléfono puede usar Y que la API tiene configurados.
 * Con una identidad ya vinculada se entra directo; si no, se sigue al celular (SMS) con el vínculo guardado.
 */
export function SocialButtons({ mode, from }: Props) {
  const available = useSocialAvailability();
  const [busy, setBusy] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (provider: SocialProvider) => {
    if (busy) return;
    setBusy(provider);
    setError(null);
    try {
      const credential = provider === 'apple' ? await signInWithApple() : await signInWithGoogle();
      if (!credential) return;
      const body = {
        provider,
        idToken: credential.idToken,
        nonce: credential.nonce,
        firstName: credential.firstName,
        lastName: credential.lastName,
        device: Device.modelName ?? undefined,
      };
      if (mode === 'rider') {
        const res = await api.socialSignIn(body);
        if (res.status === 'signed_in') {
          haptic.success();
          useSession.getState().setSession(res.token, res.user);
          if (res.isNew || !res.user.firstName) router.replace({ pathname: '/auth/name', params: { from: from ?? '' } });
          else finishAuth(from);
        } else {
          useSocialLink.getState().set({ linkToken: res.linkToken, provider, profile: res.profile });
          router.push({ pathname: '/auth/phone', params: { from: from ?? '' } });
        }
      } else {
        const res = await driverApi.socialSignIn(body);
        if (res.status === 'signed_in') {
          haptic.success();
          useDriverSession.getState().setSession(res.token, res.account, res.driver);
          await enterDriverMode();
        } else {
          useSocialLink.getState().set({ linkToken: res.linkToken, provider, profile: res.profile });
          usePrefs.getState().setMode('driver');
          router.push('/driver/auth/phone');
        }
      }
    } catch (e) {
      haptic.error();
      setError(e instanceof ApiError ? e.message : e instanceof Error && e.message ? e.message : 'No pudimos ingresar. Probá de nuevo.');
    } finally {
      setBusy(null);
    }
  };

  if (!available || (!available.apple && !available.google)) return null;
  return (
    <View style={styles.wrap}>
      {available.apple ? (
        Platform.OS === 'ios' && !socialTestMode ? (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={20}
            style={[styles.apple, busy ? { opacity: 0.5 } : null]}
            onPress={() => void run('apple')}
          />
        ) : (
          <MethodButton label="Continuar con Apple" tone="black" testID="social-apple" disabled={Boolean(busy)} onPress={() => void run('apple')} />
        )
      ) : null}
      {available.google ? (
        <MethodButton label="Continuar con Google" tone="white" icon={<GoogleG />} testID="social-google" disabled={Boolean(busy)} onPress={() => void run('google')} />
      ) : null}
      {error ? (
        <Text variant="footnote" weight="semibold" color="#8A1C1C" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  apple: { height: 56, width: '100%' },
});
