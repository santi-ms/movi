import { Redirect } from 'expo-router';

/** Vuelta del navegador (`movi://mp/conectado` o `movi://mp/error`): lleva a la pantalla de cobros, que vuelve a consultar el estado. */
export default function MpReturn() {
  return <Redirect href="/driver/account/mercadopago" />;
}
