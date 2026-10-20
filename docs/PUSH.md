# Avisos push: cómo activarlos

20/10/2026, Claude Code ([R-053](REGISTRO.md)). El servidor ya guarda los avisos (R-041) y ahora **los entrega** después de responder una solicitud; la app **registra el teléfono, pide el permiso en un momento con sentido y abre la pantalla correcta al tocar un aviso**. Todo está **apagado por defecto**: sin los pasos de abajo la app se comporta como hasta ahora y la firma de la build no cambia (Expo agrega solo la capacidad `aps-environment` apenas el paquete está instalado y la build falló por eso el 20/10/2026: `app.config.ts` y `codemagic.yaml` la sacan mientras `EXPO_PUBLIC_PUSH_ENABLED` no sea `true`, [R-059](REGISTRO.md)).

## Cómo funciona

1. **Servidor** (`api/src/middleware/push-drain.ts`, `PUSH_DELIVERY_ENABLED`): cada evento de un viaje (oferta, cambio de estado, mensaje) deja un aviso en la bandeja de salida dentro de la misma transacción. Después de responder cualquier solicitud de `/v1/rides` o `/v1/driver`, la API vacía la bandeja (como mucho una vez por segundo por instancia, con `waitUntil` de Vercel, sin tareas programadas) y consulta los recibos de Expo cada minuto. Los avisos son genéricos ("Tenés un mensaje nuevo.") y llevan solo `{rideId, kind, deliveryId}`: nunca nombres, direcciones ni el texto del chat.
2. **App** (`mobile/src/lib/push.ts`, `EXPO_PUBLIC_PUSH_ENABLED` y `EXPO_PUBLIC_EAS_PROJECT_ID`): el teléfono se registra con la sesión de cada modo; **el permiso se pide una sola vez**, con un aviso propio que explica el porqué: al **pedir el primer viaje** (pasajero) o al **conectarse** (conductor). Al tocar un aviso se abre el chat (mensajes) o la pantalla principal del modo (el resto; una oferta siempre abre el modo conductor). Cada entrega se procesa una sola vez aunque llegue repetida (`deliveryId`).

## Lo que tiene que hacer Santino (una sola vez)

1. **Apple Developer → Identifiers → `ar.movi.app` → activar "Push Notifications"** y guardar. Si se enciende la bandera sin hacerlo, la firma de la build falla (igual que con "Sign in with Apple").
2. **Apple Developer → Keys → "+" → marcar "Apple Push Notifications service (APNs)"** → descargar el archivo `.p8` (**solo se puede bajar una vez; guardarlo fuera del repositorio y no compartirlo**) y anotar el **Key ID** y el **Team ID**.
3. **Cuenta de Expo** (gratis, https://expo.dev): crear un proyecto `movi` y copiar su **ID de proyecto** (un UUID; no es secreto).
4. **Subir la clave a Expo** (Expo envía los avisos por Apple): desde `mobile/`, con el ID del paso 3:
   ```bash
   EXPO_PUBLIC_PUSH_ENABLED=true EXPO_PUBLIC_EAS_PROJECT_ID=<id> npx eas-cli login
   EXPO_PUBLIC_PUSH_ENABLED=true EXPO_PUBLIC_EAS_PROJECT_ID=<id> npx eas-cli credentials --platform ios
   ```
   Elegir `ar.movi.app`, "Push Notifications: Manage your Apple Push Notifications service key" y cargar el `.p8` con su Key ID y Team ID.
5. **Pasarme el ID del proyecto de Expo.** Yo lo cargo en `codemagic.yaml` (`EXPO_PUBLIC_PUSH_ENABLED=true`, `EXPO_PUBLIC_EAS_PROJECT_ID`) y en la API de producción (`PUSH_DELIVERY_ENABLED=true`), y se lanza una build nueva de iOS.

## Cómo se prueba

Con la build nueva en un iPhone y otra cuenta como conductor: pedir un viaje (acepta el aviso del sistema al pedirlo), poner la app en segundo plano y dejar que el conductor acepte: debe llegar "MOVI" y al tocarlo abrir el viaje. Repetir con un mensaje y con una oferta nueva en el conductor. **No está probado con un iPhone real** (Expo, APNs y la entrega de Apple solo se ejercitan con la build y las credenciales).

## Privacidad y límites

- El servidor guarda el token de Expo **cifrado** (AES-GCM), separado por modo, y lo borra al cerrar sesión o eliminar la cuenta; Expo y Apple reciben el token y el texto genérico. En App Privacy hay que declarar el identificador del dispositivo (Device ID) para funcionalidad de la app, sin rastreo ([APPLE-REVIEW](APPLE-REVIEW.md)).
- La entrega es "al menos una vez": un aviso puede repetirse y la app lo descarta por `deliveryId`; no hay garantía de que llegue al teléfono (modo concentración, permisos, red). La app siempre consulta el viaje autenticado, que es la fuente de verdad.
- Las ofertas vencidas no se envían. Los avisos de otros eventos duran 10 minutos.
- Sin tráfico no hay entrega: la bandeja se vacía cuando entra una solicitud de viajes o del conductor (el conductor en línea consulta cada 3 segundos, así que en la práctica es continuo). Si algún día hace falta, se suma una tarea programada.
- Android no está hecho (AND-01).
