// Datos del sitio que cambian cuando salga la app o se compre el dominio.

/** Enlaces a las tiendas. Mientras sean `null` los botones muestran "Próximamente". Se completan al publicar. */
export const storeLinks = {
  ios: null as string | null, // https://apps.apple.com/ar/app/...
  android: null as string | null, // https://play.google.com/store/apps/details?id=...
};

/** Correo de soporte. Se completa cuando exista el dominio (NEG-03, LEG-01). Vacío = no se muestra. */
export const supportEmail = 'soporte@moviapp.ar';

export const siteName = 'MOVI';
