# Ingreso a MOVI: código por SMS, Google y Apple

Claude Code, 19/10/2026 ([R-036](REGISTRO.md) y [R-038](REGISTRO.md)). Contrato de la API en [API.md](API.md); evidencia en [evidence/ingreso-social](evidence/ingreso-social).

## Cómo funciona

Hay tres formas de entrar, desde la misma pantalla (`/auth/methods`, "¿Cómo querés ingresar?"). La primera beta sale **sin SMS**: con Google o Apple alcanza para tener cuenta (decisión de Santino del 19/10/2026, [R-038](REGISTRO.md)); el celular verificado queda como una opción que se enciende más adelante con `REQUIRE_VERIFIED_PHONE`.

| Forma | Qué pasa |
| --- | --- |
| **Continuar con Apple** / **Continuar con Google** (primera vez) | Apple o Google confirman quién es la persona y la API crea su cuenta **sin celular** (la de pasajero o la de conductor, según cómo entró). El nombre y el correo (solo si el proveedor lo marca verificado) completan lo que falte; el pasajero sigue a "¿Cómo te llamás?" si no hay nombre. |
| **Continuar con Apple** / **Continuar con Google** (siguientes veces) | Entra directo a la misma cuenta, sin celular ni código. |
| **Continuar con mi celular** | Se ingresa el número, llega un código de 6 números por SMS y se entra. Registrarse e ingresar es lo mismo. Solo aparece si la API puede mandar el código (SMS configurado, modo desarrollo o demo). |

Cosas que cambian cuando la cuenta no tiene celular:

- **Conductor:** el registro pide un **celular de contacto** (se guarda aparte; sirve para llamarlo y confirmar su identidad antes de aprobar la cuenta). Si la cuenta ya tiene un celular verificado, no se pide.
- **Cambiar de modo (pasajero↔conductor):** como no hay un celular verificado que respalde el atajo, la app lleva a las formas de ingreso del otro modo; se vuelve a tocar Google o Apple (una vez; cada modo guarda su propia sesión y su propia cuenta).
- **Cuenta y datos personales:** el celular se muestra como "Sin celular".

### Exigir celular más adelante: `REQUIRE_VERIFIED_PHONE`

Variable de la API (por defecto `false`; el entorno **demo** la fuerza a `true` porque ahí todo exige celular). Con `true`, la primera vez con Google o Apple la API responde `phone_required` y la app pide verificar el celular una sola vez con el código por SMS, que además vincula la identidad (el flujo de R-036, que sigue implementado y probado). Las cuentas que ya existan sin celular siguen entrando por su identidad. `GET /v1/auth/providers` informa `phoneRequired`, y la app solo muestra "Si elegís Apple o Google, te pedimos verificar tu celular una sola vez." cuando es `true`.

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
   **Hecho el 19/10/2026:** proyecto de Google Cloud `MOVI` (`movi-512121`), pantalla de consentimiento Externa en modo Prueba y cliente iOS `MOVI iOS` con el ID `255422300332-0nlggq2gneakpp0pho8nq76nb4hi9nn1.apps.googleusercontent.com`. Está cargado en la API de producción (`GOOGLE_CLIENT_IDS`, que ya responde `google: true` en `/v1/auth/providers`) y en `codemagic.yaml` (`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`). El 19/10/2026 Santino pasó la pantalla de consentimiento a **En producción** (Google exigió antes la página principal, la política de privacidad, las condiciones y el dominio autorizado `moviapp.ar`): ya no hace falta cargar usuarios de prueba y cualquier cuenta de Google puede entrar. Los textos legales siguen en borrador y el sitio protegido con login (LEG-01): antes de lanzar hay que aprobar los textos y sacar la protección para que esos enlaces se puedan abrir.
3. **SMS (Twilio u otro proveedor) — pospuesto**: la primera beta no lo necesita (se entra con Google o Apple). Sin SMS configurado "Continuar con mi celular" no aparece en producción. Cuando se decida sumarlo, hace falta una cuenta, un número con SMS (o un Messaging Service) que pueda enviar a Argentina y saldo. Las variables de la API en Vercel son `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` y `TWILIO_FROM` (o `TWILIO_MESSAGING_SERVICE_SID`); el adaptador ya existe y está probado con respuestas simuladas, pero **no se probó una entrega real**. Ver INT-01 en [TAREAS](TAREAS.md).

## Variables

| Dónde | Variable | Para qué |
| --- | --- | --- |
| API (Vercel `movi`) | `GOOGLE_CLIENT_IDS` | IDs de cliente de Google aceptados (separados por coma). Sin ella, "Continuar con Google" no aparece |
| API | `APPLE_CLIENT_IDS` | Opcional; por defecto `ar.movi.app` (el Bundle ID es la audiencia del token de Apple) |
| API | `TWILIO_*` | Envío de SMS |
| App (Codemagic) | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | El mismo ID de Google para iOS; también registra el esquema de regreso de Google |
| API | `REQUIRE_VERIFIED_PHONE` | `true` exige verificar el celular por SMS la primera vez con Google o Apple. Por defecto `false`; el demo la fuerza a `true` |
| App (Codemagic) | `APPLE_SIGN_IN` | Solo `false` para compilar sin la capacidad de Apple |
| Pruebas | `SOCIAL_TEST_KEY_B64` (API), `EXPO_PUBLIC_SOCIAL_TEST` (app web) | Solo desarrollo y pruebas: la API lo rechaza en producción, demo y Vercel |

## Datos y privacidad

Se guardan, por cada cuenta externa vinculada, el identificador del proveedor (`sub`) y el correo si el proveedor lo marca como verificado (tabla `auth_identities`, migraciones 008 y 009: cuelga de la cuenta de cada modo). El nombre y el correo solo completan campos vacíos. El conductor sin celular carga un celular de contacto (`drivers.phone`). Al **eliminar la cuenta** se borran también las identidades cuando no queda ninguna cuenta vinculada a ellas (la del otro modo puede seguir). Hay que reflejarlo en el inventario de datos y en las respuestas de privacidad de Apple y Google (correo electrónico; ver el aviso en [BUZON](BUZON.md)).

## Pruebas

- `cd api && npm test` (43 pruebas sin base; `tests/social.test.ts` cubre la verificación de tokens y `tests/environment.test.ts` la variable `REQUIRE_VERIFIED_PHONE`).
- `cd api && npx tsx scripts/run-integration.ts social` (once escenarios contra `movi_test`: cuenta sin celular, vínculo con celular, ingreso directo, conflictos, borrado).
- `node scripts/ux-modes.mjs <carpeta> social` con la app web `app-web-ux-social` (puerto 8086, `APP_URL=http://localhost:8086`): interfaz, lo que la app manda a la API y los dos modos, incluidas las cuentas sin celular y el celular de contacto del conductor; los tokens y las respuestas se simulan.

## Límites

Probado en la vista web y contra `movi_test`. **Primera prueba en un iPhone real (19/10/2026, TestFlight build 3, Santino):** el ingreso con una cuenta real funcionó ("anda bastante bien"); todavía no se anotó proveedor por proveedor ni el recorrido del conductor ni la entrada con una segunda cuenta. El flujo nativo (ventana de Apple, ventana web de Google con PKCE) necesita una build. Google en Android y Apple en Android no están hechos (Android es AND-01). La migración 008 y la API de R-036 están en producción desde el 19/10/2026 (responde `{google:true,apple:true}` en `/v1/auth/providers`; Google con el ID de cliente de iOS ya cargado). **Cuentas sin celular (R-038) en producción:** El 19/10/2026, a pedido de Santino, se aplicó la migración 009 en producción (rama de respaldo de Neon `respaldo-antes-migracion-009`; la base no tenía usuarios ni identidades) y después se subió `main` (`f66b3bd`): producción responde `/v1/auth/providers` con `{google:true,apple:true,phone:false,phoneRequired:false}` (sin SMS configurado), los endpoints sociales rechazan tokens inválidos (401 `social_token_invalid`) y `otp/start` responde 501 `sms_not_configured`; no se probó un ingreso real.

Sin celular verificado hay tres límites que se aceptan para la primera beta y que se resuelven cuando se active el SMS: (1) no hay pantalla para **sumar un celular verificado** a una cuenta que nació sin él; (2) sin celular **no hay recuperación** si se pierde el acceso a la cuenta de Google o Apple; (3) la **verificación de identidad del conductor** depende del celular de contacto que carga él mismo, que no está verificado. Además, Apple puede entregar un correo de retransmisión (`privaterelay.appleid.com`) o ninguno: la app no depende del correo.
