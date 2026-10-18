import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

import { config } from '@/config';

/**
 * Canales de ayuda y documentos legales configurados (EXPO_PUBLIC_*).
 * Sin configuración no se muestran contactos ni enlaces inventados (D-007).
 */
export const support = {
  available: Boolean(config.supportWhatsapp || config.supportEmail),
  /** "Por WhatsApp" / "Por correo", para el subtítulo del acceso a ayuda. */
  channelLabel: config.supportWhatsapp ? 'Por WhatsApp' : config.supportEmail ? 'Por correo' : null,
  hasLegal: Boolean(config.termsUrl && config.privacyUrl),
};

export function openSupport(message?: string) {
  if (config.supportWhatsapp) {
    const text = message ? `?text=${encodeURIComponent(message)}` : '';
    return Linking.openURL(`https://wa.me/${config.supportWhatsapp}${text}`).catch(() => {});
  }
  if (config.supportEmail) {
    const subject = message ? `?subject=${encodeURIComponent(message)}` : '';
    return Linking.openURL(`mailto:${config.supportEmail}${subject}`).catch(() => {});
  }
  return Promise.resolve();
}

export const openLegal = (kind: 'terms' | 'privacy') => {
  const url = kind === 'terms' ? config.termsUrl : config.privacyUrl;
  if (url) WebBrowser.openBrowserAsync(url).catch(() => {});
};
