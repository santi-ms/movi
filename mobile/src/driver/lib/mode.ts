import { router } from 'expo-router';

import { usePrefs } from '@/store/prefs';

/**
 * MOVI es una sola app con dos modos: pedir viajes (pasajero) y manejar (conductor).
 * El modo queda guardado: al abrir la app se vuelve al último usado.
 * Las sesiones son independientes (cuenta de pasajero y cuenta de conductor).
 */
export function enterDriverMode() {
  usePrefs.getState().setMode('driver');
  // El modo conductor pasa a ser la raíz: "atrás" no vuelve a una pantalla del otro modo.
  if (router.canDismiss()) router.dismissAll();
  router.replace('/driver');
}

export function leaveDriverMode() {
  usePrefs.getState().setMode('rider');
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}
