import { router } from 'expo-router';

import { usePrefs } from '@/store/prefs';

/**
 * Después de entrar. Si el login se abrió desde el mapa (pidiendo un viaje como
 * invitado), volvemos a ese mismo mapa con el viaje armado; si no, seguimos el
 * recorrido normal: permiso de ubicación (si falta) y después el mapa.
 */
export function finishAuth(from?: string) {
  const askedLocation = usePrefs.getState().askedLocation;
  if (from === 'home' && askedLocation) {
    router.dismissTo('/home');
    return;
  }
  if (router.canDismiss()) router.dismissAll();
  router.replace(askedLocation ? '/home' : '/permissions');
}
