import * as Device from 'expo-device';
import { router } from 'expo-router';

import { api as driverApi } from '@/driver/lib/api';
import { useSession as useDriverSession } from '@/driver/store/session';
import { ApiError, api as riderApi } from '@/lib/api';
import { usePrefs } from '@/store/prefs';
import { useSession as useRiderSession } from '@/store/session';

/**
 * MOVI es una sola app con dos modos: pedir viajes (pasajero) y manejar (conductor).
 * El modo queda guardado: al abrir la app se vuelve al último usado.
 * Las sesiones son independientes (cuenta de pasajero y cuenta de conductor), pero si el celular se
 * verificó hace menos de 10 minutos la API deja abrir la del otro modo sin pedir otro SMS. Si no
 * alcanza (verificación vieja, sin conexión), se sigue con el ingreso normal de cada modo.
 */
async function openDriverSession() {
  const riderToken = useRiderSession.getState().token;
  if (useDriverSession.getState().token || !riderToken) return;
  try {
    const res = await driverApi.fromPassenger(riderToken, Device.modelName ?? undefined);
    useDriverSession.getState().setSession(res.token, res.account, res.driver);
  } catch (error) {
    // La sesión de pasajero venció: el cliente de conductor no puede cerrarla solo.
    if (error instanceof ApiError && error.status === 401) useRiderSession.getState().signOut();
  }
}

async function openRiderSession() {
  const { token: driverToken, driver } = useDriverSession.getState();
  if (useRiderSession.getState().token || !driverToken) return;
  try {
    const res = await riderApi.fromDriver(driverToken, Device.modelName ?? undefined);
    useRiderSession.getState().setSession(res.token, res.user);
    // El nombre ya lo dio al registrarse como conductor: no se lo pedimos otra vez al pasar a pasajero.
    if (!res.user.firstName && driver?.firstName) {
      const { user } = await riderApi.updateMe({ firstName: driver.firstName, lastName: driver.lastName || undefined }).catch(() => ({ user: null }));
      if (user) useRiderSession.getState().setUser(user);
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) useDriverSession.getState().signOut();
  }
}

export async function enterDriverMode() {
  await openDriverSession();
  usePrefs.getState().setMode('driver');
  // El modo conductor pasa a ser la raíz: "atrás" no vuelve a una pantalla del otro modo.
  if (router.canDismiss()) router.dismissAll();
  router.replace('/driver');
}

export async function leaveDriverMode() {
  // Primero la sesión, así el inicio del pasajero no salta a pedir el nombre unos segundos después.
  await openRiderSession();
  usePrefs.getState().setMode('rider');
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}
