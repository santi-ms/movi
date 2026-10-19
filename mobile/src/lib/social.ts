import * as AppleAuthentication from 'expo-apple-authentication';
import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import type { SocialProvider } from '@/lib/api';

/** ID de cliente de Google para iOS (Google Cloud → Credenciales). Sin él, el botón de Google no aparece. */
export const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
/** Solo para las pruebas en la vista web: los botones aparecen y devuelven un token que deja puesto la prueba. */
export const socialTestMode = process.env.EXPO_PUBLIC_SOCIAL_TEST === '1';

export type SocialCredential = { idToken: string; nonce: string; firstName?: string; lastName?: string };

/** Qué puede hacer este teléfono (Apple solo en iOS; Google si hay ID de cliente configurado). */
export async function localAvailability(): Promise<Record<SocialProvider, boolean>> {
  if (socialTestMode) return { google: true, apple: true };
  const apple = Platform.OS === 'ios' && (await AppleAuthentication.isAvailableAsync().catch(() => false));
  return { apple, google: Platform.OS === 'ios' && googleIosClientId.length > 0 };
}

function testCredential(provider: SocialProvider): SocialCredential {
  const bag = (globalThis as { __MOVI_SOCIAL_TEST__?: Partial<Record<SocialProvider, { idToken: string; firstName?: string; lastName?: string }>> }).__MOVI_SOCIAL_TEST__;
  const item = bag?.[provider];
  if (!item) throw new Error('Ingreso de prueba sin configurar.');
  return { idToken: item.idToken, nonce: 'nonce-de-prueba', firstName: item.firstName, lastName: item.lastName };
}

/** `null` = la persona cerró la ventana de Apple sin elegir. */
export async function signInWithApple(): Promise<SocialCredential | null> {
  if (socialTestMode) return testCredential('apple');
  const nonce = Crypto.randomUUID();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashed,
    });
    if (!credential.identityToken) throw new Error('Apple no devolvió tu identidad.');
    return {
      idToken: credential.identityToken,
      nonce,
      // Apple entrega el nombre solo la primera vez que la persona se registra con esta app
      firstName: credential.fullName?.givenName ?? undefined,
      lastName: credential.fullName?.familyName ?? undefined,
    };
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null;
    throw error;
  }
}

const googleDiscovery = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
};

/** `null` = la persona cerró la ventana de Google sin elegir. Flujo con PKCE: no hay secretos en la app. */
export async function signInWithGoogle(): Promise<SocialCredential | null> {
  if (socialTestMode) return testCredential('google');
  const nonce = Crypto.randomUUID();
  const redirectUri = 'com.googleusercontent.apps.' + googleIosClientId.replace('.apps.googleusercontent.com', '') + ':/oauthredirect';
  const request = new AuthSession.AuthRequest({
    clientId: googleIosClientId,
    redirectUri,
    scopes: ['openid', 'profile', 'email'],
    responseType: AuthSession.ResponseType.Code,
    usePKCE: true,
    extraParams: { nonce },
  });
  const result = await request.promptAsync(googleDiscovery);
  if (result.type === 'cancel' || result.type === 'dismiss') return null;
  if (result.type !== 'success') throw new Error('No pudimos completar el ingreso con Google.');
  const tokens = await AuthSession.exchangeCodeAsync(
    { clientId: googleIosClientId, code: result.params.code, redirectUri, extraParams: { code_verifier: request.codeVerifier ?? '' } },
    googleDiscovery,
  );
  if (!tokens.idToken) throw new Error('Google no devolvió tu identidad.');
  return { idToken: tokens.idToken, nonce };
}
