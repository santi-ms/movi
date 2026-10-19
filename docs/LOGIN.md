# Ingreso a MOVI: código por SMS, Google y Apple

Claude Code, 19/10/2026 ([R-036](REGISTRO.md)). Contrato de la API en [API.md](API.md); evidencia en [evidence/ingreso-social](evidence/ingreso-social).

## Cómo funciona

La cuenta de MOVI sigue siendo **del celular**: una cuenta de pasajero y una de conductor por número (así el pasajero y el conductor pueden comunicarse y la API puede identificar a cada persona). Hay tres formas de entrar, desde la misma pantalla (`/auth/methods`, "¿Cómo querés ingresar?"):

| Forma | Qué pasa |
| --- | --- |
| **Continuar con mi celular** | Se ingresa el número, llega un código de 6 números por SMS y se entra. Registrarse e ingresar es lo mismo. |
| **Continuar con Apple** / **Continuar con Google** (primera vez) | Apple o Google confirman quién es la persona; la app le pide verificar su celular **una sola vez** con el código por SMS; desde ese momento esa cuenta de Apple/Google queda vinculada al celular y los datos que trajo (nombre, correo si está verificado) completan lo que falte. |
| **Continuar con Apple** / **Continuar con Google** (siguientes veces) | Entra directo, sin celular ni código. Esa sesión no puede abrir el otro modo (pasajero↔conductor) sin volver a verificar el celular con SMS; cada modo guarda su propia sesión. |

Los botones de Apple y Google solo aparecen si el teléfono los puede usar **y** la API los tiene configurados; si no hay ninguno, "Quiero viajar" / "Quiero manejar" van directo al celular.

## Por qué las tres

Apple (guía 4.8) exige ofrecer "Iniciar sesión con Apple" (u otra opción equivalente que cumpla sus condiciones de privacidad) en toda app que use un ingreso de terceros como Google. Sin esa opción pueden rechazar la app al publicarla. El código por SMS por sí solo no alcanza para cumplir la 4.8 una vez que se agrega Google.

## Lo que falta de afuera (cuentas de Santino)

Nada de esto es código: son cuentas y claves que solo puede crear quien es titular.

1. **Apple Developer → Identifiers → `ar.movi.app` → activar "Sign in with Apple"** y guardar. Hay que hacerlo **antes de la primera build**: la app ya pide esa capacidad al firmarse. (Si todavía no se activó y se quiere compilar igual, poner `APPLE_SIGN_IN=false` en las variables de Codemagic; el botón de Apple no va a funcionar hasta activarla.)
2. **Google Cloud** (console.cloud.google.com), con la cuenta de Google de Santino:
   1. Crear un proyecto "MOVI".
   2. *APIs y servicios → Pantalla de consentimiento de OAuth*: tipo **Externo**, nombre "MOVI", correo de soporte y, cuando exista, el sitio y la política de privacidad (`moviapp.ar`). Alcances: solo `openid`, `email` y `profile` (no requieren verificación pesada). Pasarla a **"En producción"**: en modo "Prueba" solo entran los usuarios que se agreguen a mano.
   3. *Credenciales → Crear credenciales → ID de cliente de OAuth → Tipo: iOS*, con el ID de paquete `ar.movi.app`. Copiar el **ID de cliente** (termina en `.apps.googleusercontent.com`; no es secreto).
   4. Cargar ese ID en **dos** lugares: Vercel, proyecto `movi` (la API), variable `GOOGLE_CLIENT_IDS`; y Codemagic, variable `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (grupo `default` o `vars` del workflow). Después hacer una build nueva.
   **Hecho el 19/10/2026:** proyecto de Google Cloud `MOVI` (`movi-512121`), pantalla de consentimiento Externa en modo Prueba y cliente iOS `MOVI iOS` con el ID `255422300332-0nlggq2gneakpp0pho8nq76nb4hi9nn1.apps.googleusercontent.com`. Está cargado en la API de producción (`GOOGLE_CLIENT_IDS`, que ya responde `google: true` en `/v1/auth/providers`) y en `codemagic.yaml` (`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`). Falta que los testers estén en "Usuarios de prueba" y pasar la pantalla a Producción antes de lanzar.
3. **SMS (Twilio u otro proveedor)**: sin esto **nadie puede entrar a producción por celular** (la API responde "El envío de SMS no está configurado"), y como Google y Apple también verifican el celular la primera vez, tampoco por ahí. Hace falta una cuenta, un número con SMS (o un Messaging Service) que pueda enviar a Argentina y saldo. Las variables de la API en Vercel son `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` y `TWILIO_FROM` (o `TWILIO_MESSAGING_SERVICE_SID`); el adaptador ya existe y está probado con respuestas simuladas, pero **no se probó una entrega real**. Ver INT-01 en [TAREAS](TAREAS.md).

## Variables

| Dónde | Variable | Para qué |
| --- | --- | --- |
| API (Vercel `movi`) | `GOOGLE_CLIENT_IDS` | IDs de cliente de Google aceptados (separados por coma). Sin ella, "Continuar con Google" no aparece |
| API | `APPLE_CLIENT_IDS` | Opcional; por defecto `ar.movi.app` (el Bundle ID es la audiencia del token de Apple) |
| API | `TWILIO_*` | Envío de SMS |
| App (Codemagic) | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | El mismo ID de Google para iOS; también registra el esquema de regreso de Google |
| App (Codemagic) | `APPLE_SIGN_IN` | Solo `false` para compilar sin la capacidad de Apple |
| Pruebas | `SOCIAL_TEST_KEY_B64` (API), `EXPO_PUBLIC_SOCIAL_TEST` (app web) | Solo desarrollo y pruebas: la API lo rechaza en producción, demo y Vercel |

## Datos y privacidad

Se guardan, por cada cuenta externa vinculada, el identificador del proveedor (`sub`) y el correo si el proveedor lo marca como verificado (tabla `auth_identities`, migración 008). El nombre y el correo solo completan campos vacíos. Al **eliminar la cuenta** se borran también las identidades cuando es la última cuenta de ese celular (la del otro modo puede seguir). Hay que reflejarlo en el inventario de datos y en las respuestas de privacidad de Apple y Google (correo electrónico; ver el aviso en [BUZON](BUZON.md)).

## Pruebas

- `cd api && npm test` (42 pruebas sin base; `tests/social.test.ts` cubre la verificación de tokens).
- `cd api && npx tsx scripts/run-integration.ts social` (diez escenarios contra `movi_test`: vínculo, ingreso directo, conflictos, borrado).
- `node scripts/ux-modes.mjs <carpeta> social` con la app web `app-web-ux-social` (puerto 8086, `APP_URL=http://localhost:8086`): interfaz, lo que la app manda a la API y los dos modos; los tokens y las respuestas se simulan.

## Límites

Probado en la vista web y contra `movi_test`; **no probado con una cuenta real de Apple ni de Google, ni en un iPhone**: el flujo nativo (ventana de Apple, ventana web de Google con PKCE) necesita una build. Google en Android y Apple en Android no están hechos (Android es AND-01). La migración 008 se aplicó en producción y la API con las rutas nuevas está desplegada desde el 19/10/2026 (producción responde `{google:false,apple:true}` en `/v1/auth/providers`: Apple queda habilitada por defecto y Google se activa al cargar `GOOGLE_CLIENT_IDS`).
