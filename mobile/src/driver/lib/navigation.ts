import { Linking, Platform } from 'react-native';

import type { NavApp } from '@/driver/store/prefs';

import type { LatLng } from './types';

/**
 * Abre la navegación paso a paso en Google Maps o Waze. Primero prueba la app
 * instalada y, si no está (o en Expo Go, que no declara esos esquemas), usa el
 * link universal, que abre la app si existe o el navegador si no.
 */
export async function navigateTo(app: NavApp, to: LatLng) {
  const ll = `${to.lat},${to.lng}`;
  const web =
    app === 'waze'
      ? `https://waze.com/ul?ll=${ll}&navigate=yes`
      : `https://www.google.com/maps/dir/?api=1&destination=${ll}&travelmode=driving`;
  const native =
    app === 'waze'
      ? `waze://?ll=${ll}&navigate=yes`
      : Platform.OS === 'android'
        ? `google.navigation:q=${ll}&mode=d`
        : `comgooglemaps://?daddr=${ll}&directionsmode=driving`;

  if (Platform.OS !== 'web') {
    const installed = await Linking.canOpenURL(native).catch(() => false);
    if (installed) {
      const opened = await Linking.openURL(native).then(
        () => true,
        () => false,
      );
      if (opened) return true;
    }
  }
  return Linking.openURL(web).then(
    () => true,
    () => false,
  );
}

export const navAppLabel: Record<NavApp, string> = { google: 'Google Maps', waze: 'Waze' };

export const call = (phone: string) => Linking.openURL(`tel:${phone}`).catch(() => {});

export const whatsapp = (phone: string, text?: string) =>
  Linking.openURL(`https://wa.me/${phone.replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`).catch(() => {});
