# Compilar e instalar MOVI en iPhone (Codemagic → TestFlight)

Tarea IOS-01, unificada por APP-01. Responsable: Claude Code, 18/10/2026. El pipeline está en [`codemagic.yaml`](../codemagic.yaml) y reutiliza lo probado en Piki (integración de App Store Connect, firma manual con `keychain` + `fetch-signing-files --create` + `use-profiles`, número de build con `date +%s`).

**Estado honesto:** el pipeline está escrito y su configuración verificada desde Windows ([REGISTRO R-006 y R-007](REGISTRO.md)), pero **todavía no corrió ninguna build en Codemagic**: la firma, la subida a App Store Connect y la instalación en un iPhone no están probadas. Eso necesita las acciones de la sección [Qué tiene que hacer Santino](#qué-tiene-que-hacer-santino).

## Una sola app

MOVI es **una app con dos modos**: pasajero (pedir viajes) y conductor (manejar), elegidos desde `Cuenta → Manejá con MOVI` y recordados al abrir. Un solo Bundle ID, una sola ficha en App Store Connect, una sola revisión y una sola build (decisión D-010).

| | |
| --- | --- |
| Carpeta | `mobile/` |
| Nombre en el teléfono | MOVI |
| Bundle ID (iOS) | `ar.movi.app` |
| Proyecto Xcode / esquema | `MOVI` |
| Esquema de enlaces | `movi://` |
| Workflow de Codemagic | `ios` |
| Se dispara con cambios en | `mobile/**` o `codemagic.yaml` |
| Ubicación en segundo plano | Declarada para toda la app (`UIBackgroundModes`: `location`, `fetch`), pero **solo se pide en modo conductor**, cuando se conecta para recibir viajes |

El Bundle ID, nombre, esquema y el modo de ubicación salen del proyecto Xcode que Expo genera con `expo prebuild`. El workflow `android-release` queda como estaba, **sin verificar** (AND-01).

## Variables

| Nombre | Dónde se define | Valor | Secreto |
| --- | --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | `vars` del workflow en `codemagic.yaml` | `https://movi-kodo-lab.vercel.app` (producción, `gru1`) | No: va dentro de la app |
| `BUNDLE_ID`, `XCODE_NAME` | `vars` del workflow | `ar.movi.app`, `MOVI` | No |
| `BUILD_NUMBER` | La genera el workflow (`date +%s`) | Creciente; se usa como `CFBundleVersion` | No |
| `CERTIFICATE_PRIVATE_KEY` | Codemagic → grupo de variables **`default`** | Clave privada del certificado de distribución, **en base64** (la misma de Piki) | **Sí** |
| `APP_STORE_CONNECT_*` | Las inyecta la integración `piki_asc` | — | Sí, no se copian |
| `EXPO_PUBLIC_SUPPORT_EMAIL`, `EXPO_PUBLIC_SUPPORT_WHATSAPP`, `EXPO_PUBLIC_TERMS_URL`, `EXPO_PUBLIC_PRIVACY_URL` | **No definidas a propósito.** Agregarlas en `vars` solo cuando estén confirmadas (LEG-01, NEG-03) | Sin ellas la app no muestra contacto ni enlaces legales | No |
| `IOS_GOOGLE_MAPS_API_KEY` (enciende Google Maps en iPhone por sí sola) | No definidas: iOS usa Apple Maps | Activar con INT-02, con una clave restringida por bundle ID | La clave sí: no se versiona; va a un grupo de Codemagic |

Reglas:

- La URL de la API la validan tres veces: un paso del workflow (falla en segundos con un mensaje claro), `app.config.ts` cuando `NODE_ENV=production` (comprobado con `expo export`) y `resolveApiUrl` al arrancar la app. Se rechaza ausente, HTTP, localhost/IP/`.local`, credenciales o parámetros. `expo prebuild` y `expo config` **no** aplican la regla de `app.config.ts` (no corren con `NODE_ENV=production`), por eso existe el paso del workflow.
- Para apuntar una build a otra API (por ejemplo la preview de integración) cambiar `EXPO_PUBLIC_API_URL` en `vars` y subir el cambio. No poner secretos en variables `EXPO_PUBLIC_*`: quedan dentro del `.ipa`.
- No se usa un grupo `movi` ni variables manuales para lo público: lo que se puede versionar está en Git y solo la clave del certificado es secreta.

## Qué tiene que hacer Santino

Todo es de la cuenta de Apple/Codemagic (identidad y autenticación humana); el resto lo hace el pipeline. Una sola vez:

1. **Apple Developer:** aceptar el contrato de licencia actualizado (cartel amarillo en App Store Connect; solo el titular de la cuenta puede). Sin eso Apple no deja crear apps nuevas.
2. **Apple Developer** ([Identifiers](https://developer.apple.com/account/resources/identifiers/list)): registrar un *App ID* explícito, `ar.movi.app`, sin capacidades extra. (El pipeline también puede registrarlo con `--create`, pero App Store Connect solo deja crear la app si el identificador ya existe; por eso conviene hacerlo antes.) **No** hace falta `ar.movi.conductor`: ya no existe una segunda app.
3. **App Store Connect → Apps → "+" → Nueva app**: plataforma iOS, idioma principal español, el Bundle ID `ar.movi.app` y un SKU libre (por ejemplo `movi`). **El nombre público tiene que ser único en toda la App Store**: si "MOVI" está tomado, usar otro nombre solo en App Store Connect; el nombre bajo el ícono sigue siendo el de `app.config.ts`. La API de Apple no permite crear estos registros, por eso es manual.
4. **Codemagic:** agregar la app desde el repo de GitHub `santi-ms/movi` (misma cuenta o equipo donde ya está la integración de Piki) y elegir configuración por `codemagic.yaml`. Comprobar que ahí se ven la integración **`piki_asc`** (Settings → Integrations) y el grupo **`default`** con `CERTIFICATE_PRIVATE_KEY`. Si la integración tiene otro nombre, cambiar `app_store_connect:` en el yaml.
5. Confirmar que la clave de la API de App Store Connect de la integración tiene rol *App Manager* o *Admin* (la de Piki ya crea perfiles y sube builds, así que probablemente alcanza).

**Avance (19/10/2026):** Santino hizo los pasos 1 a 3: se aceptó el contrato, se registró el App ID `ar.movi.app` y se creó la app en App Store Connect como "MOVI: Viajes en tu ciudad" (iOS, español de México, SKU `movi`, acceso ilimitado; versión 1.0 en preparación). Faltan los pasos 4 y 5 (Codemagic) y la primera build.

**Primer intento de build (19/10/2026):** Codemagic conectó `santi-ms/movi` y leyó el `codemagic.yaml`, pero la build falló en el chequeo inicial: `CERTIFICATE_PRIVATE_KEY` no estaba disponible. La de Piki es una variable secreta de la app de Piki (las variables secretas no se pueden volver a leer ni son compartidas), así que se generó una clave propia de MOVI (RSA, formato PEM) que queda en `C:/Users/santi/.movi-signing/certificate_key.pem` (fuera del repositorio; **nunca** commitearla ni pegarla en un chat) y se cargó en base64 como variable **secreta** `CERTIFICATE_PRIVATE_KEY` del grupo `default` de la app `movi` en Codemagic. Al usarla, `fetch-signing-files --create` crea un certificado de distribución nuevo en la cuenta de Apple (el límite es de tres).

**Segundo intento (19/10/2026, build 2, commit `c2d3866`):** con la clave cargada, la build **compiló y firmó** (dependencias, tipos y lint, `expo prebuild`, perfil de distribución y certificado creados en la cuenta de Apple, `.ipa` firmado en unos 8 minutos), pero **no subió nada a App Store Connect**: el paso "Publishing" dijo `no IPAs or PKGs found`. Causa: el workflow trabaja en `mobile/` (`working_directory`) y la ruta `build/ios/ipa/*.ipa` de `artifacts` se resuelve desde esa carpeta, pero el `.ipa` se había dejado en la raíz del repo (`$CM_BUILD_DIR/build/ios/ipa`). Corrección: `--ipa-directory "$CM_BUILD_DIR/mobile/build/ios/ipa"`, el paso de compilación ahora imprime la ruta del `.ipa` y falla si no hay ninguno, y `artifacts` lista también `mobile/build/ios/ipa/*.ipa`. Falta una build nueva para confirmarlo.

**Tercer intento (19/10/2026, build 3, commit `fbb2744`):** el paso de compilación imprime la ruta del `.ipa`, Codemagic publicó `MOVI.ipa` (25,43 MB, versión 1.0.0, número de build `1792453555`, Bundle ID `ar.movi.app`, certificado de distribución vigente hasta 20/07/2027) y **App Store Connect lo recibió**: en TestFlight figura "Procesando" (20:56). Falta que termine de procesar, crear el grupo de pruebas internas y probar la instalación en un iPhone.

**Conductores de la beta aprobados a mano (19/10/2026):** mientras no exista la consola de operación (pedido B-028), Santino autoriza cada alta y se aprueba directo en la base de producción (`driver_accounts.status = 'approved'`, sin auditoría de operador; se anota acá). Aprobada: la cuenta de conductor `0445b03c` (ingreso con Google, registro completo con celular de contacto, Toyota Corolla). Queda otra cuenta de Google en producción (`632a8ffe`) que entró como conductor y no completó el registro: sigue pendiente, sin perfil.

**Primer viaje de punta a punta en producción (19/10/2026, 09:43 a 09:47 hora de Argentina):** con el conductor de Santino en un iPhone real (TestFlight build 3, en línea, ubicación real en Posadas) y un **pasajero de prueba simulado por Claude** (con autorización expresa de Santino: se insertó un usuario y una sesión de prueba en la base de producción y se pidió el viaje por la API pública). Recorrido completo: pedido, el conductor aceptó, llegada, PIN, viaje en curso, fin y cobro en efectivo confirmado (`paid`), con tarifa de auto de $5.150 para un trayecto corto. Limpieza: el pasajero se eliminó por `DELETE /v1/me` (la sesión dejó de valer y no queda ningún usuario ni sesión de prueba); el viaje quedó en la base como completado y pagado, sin pasajero asociado, y cuenta como un viaje del conductor. No se calificó el viaje. Faltó probar en el teléfono: notificaciones (no existen todavía, INT-04), ubicación en segundo plano con la pantalla bloqueada y un pedido sin conductor disponible.

**Ingreso con Apple y Google (R-036, [LOGIN](LOGIN.md)):** la app ahora declara `usesAppleSignIn` y agrega el plugin `expo-apple-authentication`, así que **antes de la primera build hay que activar "Sign in with Apple" en el App ID `ar.movi.app`** (Apple Developer → Identifiers); si no, la firma falla. Para compilar sin esa capacidad (el botón de Apple no funcionaría), definir `APPLE_SIGN_IN=false` en Codemagic. "Continuar con Google" aparece solo si se define `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (variable de Codemagic; el mismo ID va en `GOOGLE_CLIENT_IDS` de la API); la app registra además el esquema de regreso de Google a partir de ese ID. Apple exige ofrecer su ingreso si hay Google (guía 4.8).

Después, para **disparar una build**:

- Automático: un `git push` a `main` con cambios en `mobile/` (o en `codemagic.yaml`) dispara el workflow `ios`. Los cambios solo de `*.md` no. Esto sigue el patrón de Piki y los filtros `when` no se probaron en Codemagic todavía.
- Manual: Codemagic → app MOVI → *Start new build* → rama `main` → workflow `ios`.

Resultado esperado: se genera `ios/`, se firma con un perfil `IOS_APP_STORE`, se sube el `.ipa` y a los pocos minutos aparece en App Store Connect → TestFlight. Para instalar: agregar testers internos (personas con rol en App Store Connect) e instalar con la app TestFlight del iPhone. `submit_to_testflight` está en `false`: no se pide revisión beta de Apple (ver más abajo).

**Cuándo sumar los datos pendientes** (no bloquean la primera build): contacto de soporte y URLs legales → `vars`; revisión beta externa → pasar `submit_to_testflight` a `true` cuando exista un grupo externo y la información de prueba (IOS-02).

## Cada release

- La versión que ve el usuario (`VERSION` en `mobile/app.config.ts`) se sube a mano; el número de build se genera solo. Si se repite una versión ya cerrada, Apple rechaza con los errores 90062/90186 (mismo caso que en Piki).
- Mantener `xcode: latest`: el ícono `movi.icon` (Icon Composer) requiere Xcode reciente. Si una Xcode nueva rompe la build, fijar la versión anterior en el yaml y registrarlo en [DECISIONES](DECISIONES.md).

## Límites y observaciones

- **API para testers.** La URL de producción hoy no tiene proveedor SMS: el ingreso general devuelve `501 sms_not_configured` y solo funciona la cuenta de revisión privada ([ENTORNOS](ENTORNOS.md)). Una TestFlight apuntando a producción **no permite que un tester entre con su teléfono**, ni como pasajero ni como conductor. Para QA-03/IOS-02 hace falta decidir entre un proveedor SMS real (INT-01), un entorno de demostración con `MOVI_ENV=demo` y `DEMO_PHONES` (hoy no habilitado en Vercel) o la preview de integración con un OTP controlado. Es decisión de Santino/Codex; no se cambió ninguna variable de la API.
- **Sin evidencia nativa todavía:** firma, instalación, GPS en calle, ubicación en segundo plano del modo conductor, mapas, hápticos y lector de pantalla. QA-03 los cubre.
- **Revisión de Apple (IOS-04), lo que Apple va a mirar por ser una app con ubicación en segundo plano:** el permiso "Siempre" se pide únicamente al conectarse en modo conductor (`mobile/src/driver/lib/tracking.ts`), pero la app lo declara para todos. Las notas de revisión tienen que explicar los dos modos y dar **acceso de prueba a cada uno** (hoy la cuenta de revisión privada cubre solo el ingreso de pasajero; falta una cuenta de conductor aprobada, ligada a NEG-03). Los permisos que Expo agrega por defecto y la app no usa se quitaron en `app.config.ts` (Face ID, movimiento, precisión exacta temporal y la clave antigua de ubicación "Siempre"; [REGISTRO R-010](REGISTRO.md)): hoy quedan solo los dos textos de ubicación en español. Repasar la lista completa con una build real antes de enviar.
- Borrador de las notas de revisión (con los dos modos), permisos, inventario de datos para "App Privacy" y riesgos de rechazo conocidos: [APPLE-REVIEW](APPLE-REVIEW.md).
- Los textos de permisos, nombres e íconos no son aprobación de tienda.

## Reproducir las verificaciones locales (Windows)

Desde `mobile/`:

```bash
export EXPO_PUBLIC_API_URL=https://movi-kodo-lab.vercel.app
npx expo config --type public
npx expo-doctor
npm run typecheck
npm run lint:offline
npx expo export --platform ios --output-dir <carpeta temporal>
```

`expo prebuild --platform ios` **no corre en Windows** (se omite la generación nativa). Para ensayarlo: copiar `mobile/` sin `node_modules` ni `ios/` a una carpeta de Linux/WSL, instalar con `npm ci` bajo Node 22 y ejecutar `npx expo prebuild --platform ios --no-install --clean` con `EXPO_PUBLIC_API_URL` y `BUILD_NUMBER`. No genera el `.xcworkspace` ni compila: eso lo hace CocoaPods y Xcode en el Mac de Codemagic.

Validar el yaml: parsearlo (con anclas) y comprobarlo contra el esquema oficial `https://codemagic.io/codemagic-schema.json`.
