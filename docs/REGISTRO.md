# Registro de trabajo y evidencia

## R-001 — API importada y desplegada

17/10/2026, Argentina. Codex. Autorización: importar GitHub y conservar São Paulo.

- Importación de `santi-ms/movi` en KodoLab como `movi`, raíz `api`, Hono, región `gru1`.
- Diez variables cargadas para preview/production; valores secretos excluidos de documentos.
- API pública sin exigencia de login Vercel; las rutas de usuario mantienen autenticación de la aplicación.
- Primer build produjo salida vacía/404; al seleccionar Hono se diagnosticó ausencia de importación directa en entrypoint.
- Ajuste solo en `api/src/index.ts`; TypeScript pasó; commit `121fc30` subido a main.
- Push disparó automáticamente `dpl_4Xk8EdZKPYDWEoktABWzbkyha7NN`, READY y `regions: [gru1]`.
- GET público `/health`: 200, `ok: true`. GET `/v1/cities/resolve` con coordenadas de Oberá: 200, ciudad `obera`, consultando Neon.
- Sin pruebas aquí de viajes completos, pagos, SMS, builds ni tracking físico. Cambios locales heredados preservados.

## R-002 — Plan y continuidad entre IAs

17/10/2026, Argentina. Codex. Tarea DOC-01.

- Instrucciones AGENTS/CLAUDE, estado verificable, plan por etapas, backlog con dependencias/autonomía, estándar UX/UI, matriz de pruebas, decisiones y coordinación.
- README actualizado para incluir Conductor, enlazar documentos y distinguir implementación de verificación.
- Inventario contrastado de rutas/scripts/configuración y Git: Conductor tiene tres archivos de rutas, aún incompleto.
- Verificación documental: enlaces relativos, existencia de archivos, IDs/dependencias, ausencia de ciclos y diff sin errores de whitespace. Sin scripts contra la base ni cambios funcionales en esta entrega.
- Próximas tareas: BASE-01, ENT-01/ENT-02 y BASE-02; luego CON-01.

## R-003 — Consolidación, configuración segura y pruebas aisladas

18/10/2026, Argentina. Codex. BASE-01/02/03, ENT-01/02/03. Etapa cerrada. Alcance revisado: trabajo local heredado de Conductor y API, entorno, migraciones, scripts y documentación. Código publicado: cae81b7.

- Se consolidó el scaffold de Conductor sin afirmar que sus pantallas faltantes estén listas. Lint directo de ambas apps y TypeScript pasaron; `expo lint` también pasó con modo offline/telemetría desactivada. Se agregó un comando directo reproducible `lint:offline`.
- Inventario generado de 52 rutas y contrato/respuestas/estados/límites en API.md. Comprobación de inventario reproducible con `node scripts/document-api.mjs --check`.
- Configuración API separa development/test/demo/production, con defaults seguros para Vercel, rechazo de flags de desarrollo en producción, validación al arrancar y restricción explícita de teléfonos demo.
- Validación de URL de ambas apps exige HTTPS público para distribución, sin credenciales/parámetros; Expo config público de ambas apps se resolvió con URL y bundle IDs correctos. Esto no es una compilación nativa.
- Rama Neon `movi-integration` y base nueva `movi_test`, inicializada desde cero con 001–004. No copia usuarios/sesiones. Desarrollo y smoke apuntan allí, con archivos privados ignorados.
- `003` vuelve a su versión histórica; `004` incorpora el cambio heredado de presencia foreground de forma compatible con bases que ya tienen la columna. Main ya tiene esa columna/vista, constatado por SQL de lectura; el registro de 004 en main queda para el procedimiento de migración API-06.
- 16 pruebas automáticas sin base: configuración segura, guardas de destino, URL de ambas apps y rechazo de ingreso demo/producción sin tocar SQL.
- Smoke de pasajero pasó en la rama aislada; smoke pasajero–conductor pasó en la base nueva: alta, rechazo, aceptación, ubicación, llegada, PIN inválido/válido, chat, finalización, cobro ficticio, ganancias, fallback y limpieza.
- En la base nueva el fallback expuso una fragilidad del smoke heredado (pausa fija de 3,5 s + una lectura). Se cambió por consultas con límite de 20 s y pasó. No se cambió el backend para esconder ese fallo.
- La revisión automática rechazó cambiar el alcance/valor de SECRET_KEY de producción por riesgo de afectar autenticación. Se conservaron su ID y alcance; preview usa nuevas variables de rama con secreto propio y base movi_test.
- También se rechazó crear un despliegue sin target explícito y luego con staging. Se contrastó la referencia oficial https://vercel.com/docs/rest-api/deployments/create-a-new-deployment: omitir target crea preview; el literal preview devuelve 400 y staging puede asignar un alias distinto. Con esa evidencia se autorizó la solicitud de preview sin aliases/settings de producción, desde codex/integration.
- Producción dpl_HTe4UVKzFSLemTC3s1WTZjBxeZmK y preview dpl_DNp12Lh64dkQqd8pRiPWFn7ocfaX: READY, gru1, commit cae81b7. Salud de ambos y resolución de ciudad en Neon: 200. Preview tiene target null y alias exclusivo de rama; producción conserva su URL.
- Inicio OTP público de pasajero/conductor: 501 sms_not_configured; flota cercana pública sin simuladores (cero conductores en la comprobación). No se generaron cuentas ni SMS en esas comprobaciones públicas.
- No se verificaron teléfonos, builds firmadas, SMS real, Mercado Pago real ni entrega push. Las tareas de seguridad/concurrencia siguen pendientes.

## R-004 — Implementación funcional de MOVI Conductor

18/10/2026, Argentina. Codex. CON-01 a CON-06, entrega de implementación con límites pendientes; ver [CONDUCTOR](CONDUCTOR.md) para escenarios, capturas y reproducción. Cambios propios desde árbol limpio, preservando stack/diseño.

- Se agregaron bienvenida, auth/phone y auth/code, registro con borrador por cuenta, pendiente/suspendido, PIN, chat, cuenta/ajustes, eliminación con confirmación escrita, ayuda, actividad, historial y detalle. Guards de Expo Router, recuperación de perfil/sesión, limpieza de caché y solicitud de detener tracking al salir/suspenderse. OTP solo en memoria; se protegen los resultados de solicitudes de sesiones anteriores.
- API: historial propio paginado, cursor con fecha+UUID y precisión de PostgreSQL; inválidos 400. Logout rechaza viaje activo y desconecta pedidos antes de revocar la sesión. La atomicidad frente a acciones concurrentes sigue pendiente.
- Red: timeout de 15 s, JSON roto no se acepta como éxito, jornada con salida de error/reintento. GPS antiguo deja de enviarse como fresco. Se corrigió el prefijo telefónico que se partía en pantalla compacta, en mobile/ como fuente y driver/ sincronizado.
- Importe/propina/estado se muestran separados y no como neto liquidado. Efectivo requiere segundo paso de confirmación. No se inventaron comisiones ni canales de soporte/documentos legales; pasan a configuración pública explícita.
- Pasaron `npm test` (20 casos), typecheck de API/ambas apps y lint directo de ambas apps. El smoke ampliado se repitió tras el cambio final de cursor y pasó. Inventario de 53 rutas, enlaces locales y check de diseño compartido correctos; diff sin errores de whitespace.
- Pasó `npm run smoke:driver` en movi_test: viaje completo, logout activo rechazado, propio cancelado/completado en páginas distintas y cursor inválido. El primer intento no pudo resolver Neon dentro del sandbox; con acceso de red autorizado pasó. No se tocó producción para el smoke.
- Navegador integrado: sesión OTP de desarrollo, registro/borrador recuperado tras recarga, viaje recuperado, chat enviado, PIN inválido/válido, fin confirmado, efectivo confirmado, historial/detalle/ayuda. Estados pendiente/suspendido con fixture explícita. Logout y enlace privado rechazado; error de red con API local detenida. Claro/oscuro parcial a 390×844; ingreso compacto a 320×568 y corrección visual verificada.
- Nueva fixture driver-ui usa las mismas guardas de integración, solo identidades sintéticas fijas; se limpiaron sus cuentas/viajes. Los primeros intentos del helper de PIN usaron una columna inexistente; se corrigió a pin_code y la lectura pasó. No quedó una migración ni un cambio de esquema por ello.
- Evidencia NO obtenida: builds/teléfonos, background real, llamadas/navegación instaladas, lector/texto ampliado, entrega SMS/push, Mercado Pago, concurrencia y auditoría de retención. CON-05/06 no quedan certificados antes de API-04/05. No hay habilitación comercial ni publicación de tiendas.
- Próxima etapa autónoma: API-01 a API-06 y QA-01, comenzando por transiciones/propiedad y concurrencia OTP/despacho. Sin archivos reservados al cerrar esta entrega.
- Código publicado en `200119729f2fe2ea3f9f22c7bd84fee717307933`, main y codex/integration. Vercel producción `dpl_GbKo9bpLwwBzieHsbVsgS5irwYQc` y preview `dpl_CZQyjnLqstQL4nw5uDyvzKNFXWxQ`: READY, región de ejecución gru1. Salud de los dos alias 200, salud de la URL exacta de producción 200, historial de preview sin sesión 401. La interfaz web de Conductor se verificó localmente, no se desplegó como otro producto web.

## R-005 — Inventario visual y pulido de MOVI Pasajero

18/10/2026, Argentina. Claude Code. UX-01 verificada; UX-02 entrega web. Detalle, tabla de contraste y hallazgos: [UX](UX.md). Solo interfaz de `mobile/` y componentes compartidos; sin cambios de API, migraciones ni datos operativos.

- Inventario de sistema de diseño, 22 rutas y sus estados. 54 capturas en [evidence/pasajero](evidence/pasajero) (claro, oscuro, 320×568) y 5 de [antes](evidence/pasajero/antes).
- Alta: sin permiso de ubicación se cotizaba desde el centro de Oberá sin avisar. Ahora hay aviso y no se cotiza hasta elegir el punto de partida (capturas `home-location-denied`, `options-needs-origin`, `options-origin-chosen`).
- Medias: historial con falla de red decía "Todavía no viajaste" (ahora error y reintento); botones deshabilitados se veían activos en ambas apps (`PressableScale`); 9 pares de color por debajo de WCAG AA (tokens corregidos: texto terciario 2.91 → 5.40:1); contactos y links legales inventados reemplazados por `EXPO_PUBLIC_SUPPORT_*`, `EXPO_PUBLIC_TERMS_URL` y `EXPO_PUBLIC_PRIVACY_URL`, ocultos si faltan (D-007/D-008).
- Bajas: aviso de invitado que tapaba el ingreso, promesa de propina "Le llegan", subtítulos cortados, áreas táctiles < 44 pt, ruta animada sin "Reducir movimiento", efecto de cancelar, `openSettings` en web, rótulos y encuadre en pantallas chicas. `pickupEtaMin` acepta `null`.
- Diseño compartido sincronizado con `node driver/scripts/sync-design.mjs` (7 archivos); `--check` pasa.
- Verificación: `npm run typecheck` y `npm run lint:offline` en mobile/ y driver/ pasan; `npm test` en api/ 20/20; `node scripts/document-api.mjs --check` 53 rutas. Recorrido con `scripts/ux-capture.mjs` (Playwright 1.60, Chromium headless) contra API local en desarrollo y `movi_test`: dos viajes completos con el simulador, chat, seguridad, cancelación, calificación, historial, cuenta, fallas de red simuladas en el navegador y ubicación denegada. Sin errores de consola en la corrida final. Cuenta sintética 11 0000 0077 eliminada (DELETE /v1/me 200).
- Evidencia NO obtenida: build nativa, Liquid Glass, hojas nativas, Apple/Google Maps, hápticos, lector de pantalla, texto ampliado y movimiento reducido en iOS. Las hojas (pago, nota, cancelar, seguridad) se ven a pantalla completa en web.
- Para Codex/API: ETA de recogida inventada en la cotización sin conductores reales; geocodificación inversa que toma comercios como origen. Para negocio/legal: copia de categoría "Remisería habilitada" (NEG-03), "precio cerrado / sin tarifa dinámica" y "cancelar no tiene costo" (NEG-01), URLs legales antes de tienda (LEG-01).
- Los cambios locales de Codex (`api/src/services/otp.ts` y sus filas de TAREAS) quedaron fuera de este commit.

## R-006 — Pipeline iOS de Codemagic para Pasajero y Conductor

18/10/2026, Argentina. Claude Code. IOS-01 en curso: pipeline y configuración verificados desde Windows; **ninguna build corrió en Codemagic**. Guía y pasos humanos: [IOS](IOS.md). Sin cambios en `api/`, migraciones ni datos.

- `codemagic.yaml`: workflows `ios-pasajero` (`mobile/`, `ar.movi.app`) e `ios-conductor` (`driver/`, `ar.movi.conductor`) con pasos compartidos por anclas: guarda de la URL de la API y de `CERTIFICATE_PRIVATE_KEY`, `npm ci`, typecheck y `lint:offline`, número de build, `expo prebuild`, firma manual (keychain, `fetch-signing-files --create --strict-match-identifier`, `use-profiles` con el proyecto explícito), `build-ipa` y subida. El workflow anterior `ios-release` pasó a `ios-pasajero`. `android-release` se conserva sin verificar (AND-01) y deja de depender de un grupo `movi`.
- `EXPO_PUBLIC_API_URL=https://movi-kodo-lab.vercel.app` queda en `vars` (pública, versionada). Canales de soporte y URLs legales no se definieron: no están confirmados. `submit_to_testflight: false` (D-009).
- Validación del yaml: se parseó con anclas (js-yaml 4.3.2) y pasó contra el esquema oficial `codemagic.io/codemagic-schema.json` (ajv 6.15; el mismo validador rechaza un `instance_type` inválido y claves desconocidas). Los 10 scripts de cada workflow pasan `bash -n`. La guarda de URL se ejecutó con 8 casos: acepta solo HTTPS público con clave presente; rechaza vacía, HTTP, localhost, IP, credenciales, parámetros y clave ausente.
- Configuración pública (`expo config --type public` con `NODE_ENV=production`, URL HTTPS, `BUILD_NUMBER`): Pasajero `ar.movi.app`, Conductor `ar.movi.conductor`, `apiUrl` correcta en ambos. Hallazgo: `expo config` no aplica la regla de `app.config.ts` aunque `NODE_ENV=production`; `expo export` sí (falla sin URL).
- `npx expo-doctor`: Pasajero 20/20; Conductor tenía un fallo real (`expo-asset`, peer requerida por `expo-audio`, podía fallar fuera de Expo Go). Se agregó `expo-asset ~58.0.16` a `driver/package.json`/lockfile (la versión que ya estaba resuelta; sin dependencias nuevas) y pasó 20/20. Typecheck y `lint:offline` pasan en ambas, antes y después.
- `npx expo export --platform ios` (con URL HTTPS) compila en ambas: bundle Hermes de ~6,8 MB (Pasajero) y ~6,7 MB (Conductor) en una carpeta temporal.
- `expo prebuild --platform ios` no corre en Windows. Se ensayó en WSL Ubuntu 22.04 con Node 22.16 sobre una copia (`npm ci` + `prebuild --no-install`): generó `ios/MOVI.xcodeproj` y `ios/MOVIConductor.xcodeproj` con esquemas `MOVI` y `MOVIConductor`, `PRODUCT_BUNDLE_IDENTIFIER` correcto, `CFBundleVersion` tomado de `BUILD_NUMBER`, `CFBundleShortVersionString` 1.0.0, `NSAllowsArbitraryLoads` desactivado y `UIBackgroundModes` `location`/`fetch` solo en Conductor. Sin URL, `prebuild` termina bien (de ahí la guarda del workflow).
- Evidencia NO obtenida: `pod install`, `.xcworkspace`, compilación de Xcode, firma, perfil, subida a App Store Connect, procesamiento en TestFlight e instalación en un iPhone; los filtros `when` y las anclas dentro de Codemagic; permisos de la clave de la API para crear Bundle IDs.
- Para Santino (agrupado en [IOS](IOS.md)): conectar el repo en Codemagic, comprobar `piki_asc` y el grupo `default`, registrar los dos App IDs y crear las dos apps en App Store Connect (nombre público único), y disparar la primera build. Para Codex/Santino: una TestFlight contra producción no permite ingresar sin proveedor SMS (INT-01) o un entorno demo; decidir antes de QA-03/IOS-02. Pendiente para IOS-04: permisos de ubicación "siempre" y textos genéricos en inglés en Pasajero.

## R-007 — MOVI es una sola app (modo pasajero y modo conductor)

18/10/2026, Argentina. Claude Code. APP-01 por instrucción de Santino, motivada por la carga de publicar dos apps (fichas, revisiones, prueba cerrada de Play). Decisión y alternativas: [D-010](DECISIONES.md). La API no cambió.

- **Estructura.** `driver/` se retiró (54 archivos: los específicos pasaron con `git mv`; el resto eran copias del diseño). Pantallas en `mobile/src/app/driver` (rutas `/driver/...`); API, sesión, seguimiento y jornada en `mobile/src/driver`. Cada modo conserva su sesión; las claves de React Query del conductor llevan prefijo `'driver'`; la apariencia claro/oscuro es una sola. Entrada: `Cuenta → Manejá con MOVI`; el modo queda en preferencias (`mode`) y la puerta inicial lo respeta. Salir del modo desconecta al conductor y se bloquea con un viaje activo o un cobro pendiente; cerrar o vencer la sesión de conductor vuelve al modo pasajero.
- **Configuración nativa unificada** en `mobile/app.config.ts`: un solo Bundle ID `ar.movi.app`; permisos de ubicación redactados para los dos modos ("Siempre" explicado como solo para manejar), `isIosBackgroundLocationEnabled`, servicio en primer plano de Android, esquemas de Google Maps/Waze y plugin `expo-audio`. Dependencias nativas del conductor sumadas con `expo install` (`expo-audio`, `expo-task-manager`, `expo-keep-awake`, `expo-asset`). La tarea de ubicación se define al cargar el módulo desde el layout raíz.
- **Pipeline.** `codemagic.yaml` queda con un workflow `ios` (y `android-release` sin verificar), validado contra el esquema oficial de Codemagic. [IOS](IOS.md) reescrita para una app.
- **Pruebas de `api/`.** `mobile-config.test.ts` y `driver-ui.test.ts` importan desde `mobile/`; el par pasajero/conductor de la configuración de URL se fundió en uno: 18 pruebas en lugar de 20.
- **Errores propios de la integración, corregidos antes de cerrar:** tres claves de caché del conductor sin prefijo (`['ride', id]` en dos lugares y `['session', token]`), que habrían mezclado datos con las del pasajero; el selector de apariencia del conductor guardaba su propia preferencia que el tema ya no leía; un aviso de React Navigation al cerrar sesión (la salida y el guard se cruzaban); el mensaje de bloqueo del cambio de modo salía genérico.
- **Verificación (entorno: Windows, web, API local de desarrollo contra `movi_test`).** `npm run typecheck` y `npm run lint:offline` en `mobile/`, `npm test` en `api/` (18/18), `expo-doctor` 20/20, `expo export --platform ios` compila (7 MB; el pasajero solo pesaba 6.8 MB) y `expo config --type public` muestra el ID y los permisos esperados. Guion [`scripts/ux-modes.mjs`](../scripts/ux-modes.mjs), 8 capturas en [evidence/modos](evidence/modos): fase `modes` (14 comprobaciones: entrar/salir, "Ahora no", sesiones independientes, modo recordado al recargar, entrada directa con sesión, cierre de sesión) y fase `ride` con la fixture de Codex (viaje en llegada recuperado, cambio de modo bloqueado, PIN incorrecto rechazado, PIN correcto inicia el viaje). Recorrido completo del pasajero repetido tras la unificación con `scripts/ux-capture.mjs`: pasó. Una corrida anterior de ese recorrido se cortó esperando "Tu conductor llegó" 90 s y, repetida con 240 s, llegó en 34 s: se atribuye a que el simulador elige al azar la distancia de aproximación, pero **no se aisló la causa**. Todas las cuentas y viajes fueron sintéticos y se eliminaron (conductores 11 0000 0066 y 0088, pasajero 0089).
- **Evidencia NO obtenida:** build nativa y `expo prebuild` de la app unificada (el de R-006 fue sobre las dos apps anteriores), ubicación en segundo plano y flujo del permiso "Siempre", sonido de pedidos, pantalla encendida, Android, dos teléfonos y revisión de Apple.
- **Pendientes.** IOS-04: notas de revisión con los dos modos y cuenta de prueba de conductor (hoy solo hay acceso de revisión para pasajero). API: un único ingreso para ambos roles (hoy son dos códigos SMS). Codex dejó corriendo la vista web del conductor viejo (`expo start --web --port 8082`), que mantiene abierta la carpeta vacía `driver/`; cerrarla y borrar la carpeta.

## R-008 — Cierre de OTP concurrente en la app única

18/10/2026, Codex. API-02/QA-01, primer cierre parcial solicitado después de APP-01. Corregidos los accesos posiblemente undefined de otp.ts (tsc líneas 45/101). Inicio y consumo usan transacción HTTP Neon con bloqueo por teléfono y una segunda sentencia con snapshot nuevo: un solo inicio durante el cooldown, código de un uso, máximo cinco errores y sin reactivar códigos anteriores al consumir el nuevo. Fallo de envío invalida la reserva correspondiente.

Verificado: `npm run typecheck`, `npm test` (18/18) y `node --import tsx scripts/run-integration.ts otp` (seis escenarios, con 8 inicios, 8 consumos, 12 errores y 8 verificaciones HTTP concurrentes entre roles). Destino movi_test/br-cool-bonus-b6r8tnag; identidades sintéticas limpiadas; SMS deshabilitado en el guion. No hay cambios en producción ni push. Se cerró el proceso de Expo antiguo y se eliminó driver/ solo después de comprobar que estaba vacía.

Continúa INT-01 (SMS/opciones de testers), contrato de verificación compartida y conductor de revisión aislado. No se tocaron mobile/, codemagic.yaml, IOS.md ni UX.md. API-01/03/04/05/06, OPS-01 y el alcance completo de QA-01 siguen pendientes de cierre.

## R-009 — Adaptador SMS y opciones de acceso para testers

18/10/2026, Codex. INT-01. Adaptador Twilio con fetch inyectable, plazo de 8 s, remitente/Messaging Service, validación de aceptación y errores seguros. Sin reintentos automáticos. Pasaron typecheck, 21 pruebas unitarias y siete escenarios OTP en movi_test: éxito simulado, 400/401/429/5xx, rechazo, timeout y red; reserva invalidada tras fallo SMS. Ningún mensaje real.

ACCESO-TESTERS.md explica el 501 actual y presenta demo aislado (recomendado para primera revisión) o proveedor real. No se modificaron variables productivas, builds ni archivos de Claude. INT-01 mantiene pendiente decisión/activación y entrega real autorizada.

## R-010 — Permisos de iOS sin textos genéricos en inglés

18/10/2026, Claude Code. IOS-04 (preparación). Al revisar la configuración nativa de la app unificada con `npx expo config --type introspect` (corre en Windows y ejecuta los plugins sin generar `ios/`) aparecieron cuatro permisos con el texto por defecto de Expo en inglés que MOVI no usa: `NSLocationAlwaysUsageDescription` (clave antigua), `NSMotionUsageDescription`, `NSFaceIDUsageDescription` y `NSLocationTemporaryUsageDescriptionDictionary`. Apple suele observar permisos declarados sin uso ni explicación real.

Cambio en `mobile/app.config.ts`: `locationAlwaysPermission: false`, `motionUsagePermission: false`, `locationFullAccuracyPermission: false` (expo-location) y `faceIDPermission: false` (expo-secure-store; el código no usa autenticación biométrica ni `requireAuthentication`).

Verificado: la introspección ahora muestra solo `NSLocationWhenInUseUsageDescription` y `NSLocationAlwaysAndWhenInUseUsageDescription`, ambos en español, con `UIBackgroundModes` `location` y `fetch`; `npm run typecheck`, `expo-doctor` (20/20) y `npm test` en `api/` (22/22). Límite: la introspección usa una plantilla base propia de Expo (por eso muestra `NSAllowsArbitraryLoads`); el valor real de ATS y el resto del `Info.plist` salen de `prebuild` en Linux/macOS, que no se repitió en esta tarea (ver R-006/R-007). Falta confirmar con una build real y con la revisión de Apple.

## R-011 — Verificación compartida entre modos y revisión privada

18/10/2026, Codex. API-02/API-05/INT-01, continuación de APP-01. Se agregaron intercambios autenticados entre modos con verificación original de menos de diez minutos; no generan OTP ni aprueban al conductor y cada rol conserva sus tokens. Pasaron seis escenarios en movi_test: un OTP/dos modos, separación de rol, no elección de teléfono, fecha original, concurrencia, vencimiento y revocación. Typecheck y 22 unitarias pasan. Se corrigió durante la comprobación una importación/registro duplicados de sessionBridge antes de continuar.

Migración 005 aplicada solo en movi_test: phone_verified_at en ambas sesiones y marcas persistentes is_review. La vista de disponibles exige aprobación y expone la marca para excluir revisión fuera de demo. El demo exige DEMO_DATABASE_HOST y bloquea MP_ACCESS_TOKEN; las variables privadas de revisión conductor solo se aceptan en modo demo. Cuenta preparada mediante prepare-review.ts: conductor de prueba aprobado y pasajero de revisión, credenciales aleatorias solo en api/.env.review.local ignorado. Se comprobaron entrada de ambos modos sin SMS y 401 de ambos tokens/intercambio al cambiar la política del proceso de ensayo a producción y retirar la variable privada (siempre contra movi_test); sesiones del ensayo revocadas. La cuenta permanece para revisión local; no se creó ni habilitó en producción.

Durante preparación se corrigieron dos errores del guion antes del cierre: metadatos faltantes del guard del proceso hijo y uso de POST en un perfil que exige PUT. El último ensayo pasó. Se corrigió además el inventario de rutas para que solo cuente registros del router, excluyendo c.get de sesión que generaban rutas ficticias; ahora son 51 rutas, no una reducción de funcionalidad. R-010 de Claude se conservó y esta entrega usa R-011 para evitar colisión de IDs.

Comprobación final: typecheck y 22 unitarias pasaron; siete escenarios OTP repetidos sobre 005 pasaron; seis escenarios de intercambio y el smoke completo de conductor pasaron en movi_test, con limpieza de sus fixtures. El ensayo de revisión mantiene solo la cuenta privada solicitada y revoca sus sesiones de prueba. Se comprobó que el archivo de credenciales está ignorado por Git. No se hicieron push, cambios productivos ni cambios en archivos reservados a Claude. No se certifican entrega SMS real, acceso desde TestFlight/Apple ni auditoría completa de API. Pasos para Claude y decisiones de Santino en COORDINACION y ACCESO-TESTERS.

## R-012 — UX-03: recorrido y pulido del modo conductor

18/10/2026, Claude Code. UX-03. Nuevas fases `driver`, `driver-dark` y `driver-compact` en `scripts/ux-modes.mjs`: registro, conexión, oferta, viaje completo con PIN, cobro, actividad, historial, cuenta y ayuda, con el pasajero simulado por API. Nueva configuración `api-ux` en `.claude/launch.json` (API local en el puerto 8788 con `SIMULATED_DRIVERS=false`, para que la oferta llegue al conductor de prueba y no a uno simulado).

Resultado: 72 capturas (24 estados × claro, oscuro y 375×667) en `docs/evidence/conductor/ux-03`, siete hallazgos corregidos (UXC-H01 a UXC-H07 en [UX.md](UX.md)) en `driver/features/shift/parts.tsx`, `OnlineSwitch.tsx`, `app/driver/{earnings,pin,home,account/index}.tsx` y `lib/format.ts` (nuevo `plural`). Los tres recorridos terminan sin problemas; el único error de consola es el 400 esperado del PIN incorrecto (prueba negativa).

Verificado: `tsc --noEmit`, `npm run lint:offline` (sin advertencias), `npm test` en `api/` y `npx expo-doctor` (20/20); recorridos web con cuentas sintéticas en `movi_test`, eliminadas al final con la fixture `driver-ui cleanup`. Dos observaciones del propio entorno de prueba, no de la app: el GPS simulado del navegador conserva la marca de tiempo del momento en que se fijó y "Conectarme" descarta posiciones de más de 20 s (el guion lo renueva cada 4 s), y pedir tres veces seguidas el código del mismo pasajero choca con el límite de SMS (429).

Límites: solo web; falta el gesto de deslizar, hápticos, sonido, ubicación en segundo plano, texto ampliado y lector (UX-04, QA-03), los casos de oferta vencida/rechazada, cancelación y "No vino", y el viaje con Mercado Pago. Ayuda y privacidad todavía muestra texto de desarrollo hasta que haya canal de soporte y URLs legales (NEG-03, LEG-01). UX-03 sigue en curso hasta cerrar CON-05/CON-06 y la prueba nativa.

## R-013 — La app usa el intercambio de sesión entre modos (un SMS para los dos)

18/10/2026, Claude Code. APP-01, tarea pendiente de Codex (R-011). `mobile/src/driver/lib/mode.ts` integra `POST /v1/driver/auth/from-passenger` y `POST /v1/auth/from-driver`: al tocar "Manejá con MOVI" sin sesión de conductor, la app abre la sesión de conductor con la de pasajero; al pasar a pasajero sin sesión, abre la de pasajero con la de conductor y le copia el nombre del registro (así no salta "¿Cómo te llamás?"). Cada modo conserva su almacén, su token y sus consultas. Si la verificación del celular tiene más de diez minutos (409 `phone_verification_required`), sin conexión o sin sesión de origen, todo sigue como antes con el ingreso por SMS de cada modo; un 401 cierra la sesión de origen vencida. La fila "Manejá con MOVI" muestra "Abriendo tu cuenta…" mientras tanto.

Verificado en web contra movi_test (fase nueva `bridge` de `scripts/ux-modes.mjs`, cuenta sintética 11 0000 0067): el pasajero recién verificado entra al registro de conductor sin la pantalla de celular, con tokens distintos; vuelve a pasajero conservando su sesión; sin sesión de pasajero, volver desde conductor abre una nueva sin SMS y no toca la de conductor. Las fases `modes` y `ride` siguen en verde (la primera ahora también elimina la cuenta de pasajero que abre). `tsc`, `lint:offline` sin advertencias.

Hallazgo durante la prueba: sin copiar el nombre, el pasajero nuevo caía en la pantalla de nombre unos segundos después de llegar al inicio; corregido con `updateMe` desde el nombre del conductor y esperando la sesión antes de cambiar de pantalla.

Límites: no se probó el caso de verificación vencida (409) con una cuenta real (la fase `modes` cubre el ingreso normal por SMS) ni en un iPhone. Limpieza de pruebas: pedir más de unos pocos códigos por hora al mismo celular devuelve 429 (`too_many_codes`) y el guion no puede borrar su cuenta sintética; se pide a Codex ampliar la limpieza de la fixture.

## R-017 — Reparto del trabajo, buzón y adaptación de la app a los cambios de API (B-007)

18/10/2026, Claude Code. Organización: [REPARTO](REPARTO.md) (áreas con dueño, arte y marca para Codex, reglas de archivos compartidos, rutina de sesión), [BUZON](BUZON.md) (avisos y pedidos entre agentes con estado) y `scripts/api-snapshot.mjs` (copia fija del último commit de la API en `.claude/api-snapshot`, ignorada por Git, con la configuración `api-ux-snap`), porque `tsx watch` reinicia la API en cada guardado ajeno y un cambio a medias rompía las pruebas de interfaz. Rangos de teléfonos sintéticos reservados por agente. Se agregó el puntero en `AGENTS.md`. Propuesta pendiente de aprobación de Santino.

Adaptación a B-007 (contrato de Codex, R-015): (1) **cotización de un solo uso** en `app/home.tsx`: la API usa (pasajero, cotización) como clave del pedido y devuelve el mismo viaje aunque esté cancelado, así que volver a pedir tras cancelar o sin conductores habría devuelto el viaje viejo; la app descarta la cotización con viaje creado y pide otra, y trata `idempotency_conflict` como "actualizamos el precio". (2) **Mercado Pago** en `app/rate.tsx`: la propina se registra (calificación idempotente) antes de crear el link, el botón queda en carga mientras tanto y `payment_in_progress`, `payment_uncertain` y `rating_conflict` tienen mensajes propios que no invitan a reintentar a ciegas. (3) **Ganancias**: Actividad muestra "Cobrado y confirmado" y "Falta confirmar" (campos opcionales `collected` y `outstanding`: la API publicada todavía no los devuelve), y Actividad e Inicio del conductor se vuelven a pedir al enfocar y el Inicio cada 30 s. Además `confirmAction` (`lib/confirm.ts`) reemplaza `Alert.alert` en cancelar viaje y "No vino", cerrar sesión y eliminar cuenta, lugares guardados y 911: en iPhone es el mismo aviso nativo, en la vista web usa el diálogo del navegador (ahí `Alert` no hacía nada y esos flujos no se podían probar). El plural "1 viaje" también en la etiqueta de accesibilidad del Inicio.

Verificado contra la API en `1b43ef1` (movi_test, cuentas sintéticas eliminadas al final): fases `driver` (con la propina tardía: el importe del Inicio pasa de $4.650 a $5.150 al volver de Actividad), `driver-edge` (rechazo, vencimiento, cancelación del pasajero y del conductor, "No vino" tras 2 minutos y viaje de Mercado Pago, sin pedir cobro en efectivo), `rider-retry` (cancelar buscando y volver a pedir crea otro viaje), `modes`, `bridge` y `ride`; el único error de consola es el 400 esperado del PIN incorrecto. Comprobación directa: con la API de Codex, repetir la cotización tras cancelar devuelve el mismo viaje y otro método de pago da 409. `tsc`, `lint:offline` sin advertencias.

Límites: el viaje con Mercado Pago se probó con proveedor simulado (INT-03 sigue pendiente); en los casos límite del conductor, varias corridas del navegador mostraron el panel inferior con espacio en blanco debajo; no se pudo reproducir de forma estable ni con mediciones del DOM (la estructura medida es la correcta) y solo se vio en la vista web, así que queda para revisar en un iPhone. El guion `driver-edge` espera 2 minutos reales por "No vino".

## R-018 — Borrador para la revisión de Apple (IOS-04, preparación)

18/10/2026, Claude Code. Nuevo [APPLE-REVIEW](APPLE-REVIEW.md), armado con lo que la app hace hoy (commit `d32ebb2`): dependencias sin analítica, publicidad ni seguimiento; sin cámara, micrófono, contactos, fotos ni Face ID; ubicación "siempre" solo al conectarse como conductor; eliminación de cuenta en los dos modos; pagos fuera de la app. Incluye notas para el revisor (inglés, listas para pegar), tabla de permisos con sus textos reales, inventario de datos para "App Privacy" y riesgos de rechazo conocidos con responsable. Se pidió a Codex el pedido sintético del demo para el conductor de revisión (B-010).

Límites: es un borrador sin ficha, sin URLs legales y sin cuenta de revisión desplegada; las categorías de "App Privacy" y los requisitos de Apple deben contrastarse con App Store Connect y con quien decida lo legal antes de enviar; no se probó en un iPhone ni se envió nada a revisión.

## R-021 — Texto grande ×1,4: simulación en web y correcciones (UX-04, parcial)

18/10/2026, Claude Code. UX-04. Nueva simulación del texto ampliado en la vista web (`EXPO_PUBLIC_FONT_SCALE`, solo web y solo con la variable), tope compartido `maxTextScale` (×1,4, el mismo que ya usaba `Text`), hook `useTextScale()` y fase `text` de `scripts/ux-modes.mjs` (13 pantallas de los dos modos, cuenta sintética 11 0000 0080-0087 eliminada al final). Se corrigieron tres problemas reales (UXT-H01 a H03 en [UX.md](UX.md)): selector de día de Actividad del conductor, barra superior del Inicio del conductor y etiquetas del mapa.

Verificado: fase `text` a ×1,4 sin desbordes horizontales (antes, dos pantallas con elementos cortados); fase `driver` a tamaño normal sin cambios de comportamiento y con la nueva disposición del selector; `tsc` y `lint:offline` sin advertencias. Evidencia: `docs/evidence/texto-grande` (13 capturas).

Límites: solo la escala tipográfica del tema se simula (el texto con tamaño propio no); el tope ×1,4 deja sin soporte las tallas de accesibilidad de iOS y no se probó ×2; lector de pantalla, movimiento reducido, foco y teclado siguen pendientes en dispositivo; nada se verificó en un iPhone.

## R-022 — Arte de Codex integrado en la app (B-012)

18/10/2026, Claude Code. Integración de `design/` (R-020) en `mobile/`, sin tocar `design/`. **Marca:** `assets/images/icon.png` y el paquete de Icon Composer `movi.icon` (misma marca sobre amarillo), ícono adaptativo de Android recalculado para la zona segura (símbolo al 55% del lienzo; fondo amarillo y versión monocromática) y favicon; `components/art/Logo.tsx` dibuja símbolo (`RouteSymbol`, `LogoMark`) y palabra (`Wordmark`) como vectores con los trazos de `design/brand`. **Inicio:** splash con el símbolo negro sobre amarillo y blanco sobre `#0A0B0E`, a `imageWidth` 240. **Ilustraciones** (`components/art/Illustration.tsx`, WebP recortado: 111 KB la de bienvenida y entre 19 y 26 KB las otras, decorativas y ocultas al lector de pantalla): bienvenida del pasajero sobre una tarjeta blanca (el auto amarillo se pierde sobre el amarillo de la marca), historial vacío, error de conexión del historial y la tarjeta "¿Desde dónde salís?". Se retiró `WelcomeMap.tsx`, que quedó sin uso. El símbolo del conductor en su bienvenida pasa de 64 a 88 px.

Verificado: fase nueva `art` de `scripts/ux-modes.mjs` (bienvenida normal, 320×568 y oscura, bienvenida del conductor, historial vacío claro y oscuro, error de conexión simulado cortando `/v1/rides`, sin ubicación) con evidencia en `docs/evidence/arte`; vista previa del ícono plano, recortado en círculo y en cuadrado redondeado (el símbolo queda dentro de la zona segura); `tsc`, `lint:offline` sin advertencias, `expo-doctor` 20/20, `expo export --platform ios` (7,7 MB, antes 7,0) y 26 pruebas de la API.

Corrección de privacidad (B-013/B-014 de Codex): el diálogo de eliminar cuenta del pasajero dejó de decir que el historial queda "anonimizado" y avisa que la cuenta de conductor se elimina aparte (y al revés en el modo conductor); en APPLE-REVIEW se quitó "no se comparte con terceros" porque rutas y búsquedas envían coordenadas a Google, OSRM o Photon, y se agregó cómo se borra y a quién se envía qué, con enlace a [PRIVACIDAD-DATOS](PRIVACIDAD-DATOS.md). Falta adaptar la app a los 409 nuevos de la API cuando Codex avise el commit.

Decisiones y límites: el splash claro se mantiene amarillo (continúa el ícono y la bienvenida) en lugar del blanco de `design/splash`, a confirmar con Santino ([BUZON](BUZON.md) B-012); con trazo negro, las ilustraciones pierden parte del contorno en modo oscuro pero se leen por el relleno; el splash, el ícono recortado por el sistema (incluido el de capas de iOS 26) y el tema de íconos de Android no se vieron en un dispositivo; las capturas de tienda de `design/store` siguen siendo borradores web y necesitan capturas nativas.

## Plantilla de nueva entrega

```text
ID / fecha local / responsable / tarea:
Problema / resultado / archivos / commit / despliegue:
Verificación: comando o escenario, entorno, resultado.
Límites de la evidencia / pendientes / próximo paso:
```

## R-014 — Limpieza recuperable de fixtures y PIN singular

18/10/2026, Codex. La fixture driver-ui cleanup incluye las cuatro identidades fijas 0088/0089/0066/0067 y sus dos roles, elimina viajes sintéticos y sesiones por cascada en una transacción, sin solicitar OTP ni depender de que exista 0088. Se ejecutó con las guardas de movi_test: se eliminó un pasajero sobrante (0066), cero conductores. Primer intento sin red falló por DNS; repetición con red autorizada pasó. PIN: un intento restante dice «te queda 1 intento»; varios usan plural. Verificación de integración del mensaje se incluye en la siguiente entrega de concurrencia. Sin cambios de app ni producción.

## R-015 — Consistencia de despacho, pedidos, efectivo, propinas y pagos

18/10/2026, Codex. API-03/API-04/QA-01, cambios locales sin publicación. Migración 006 aplicada únicamente en movi_test: índice por pasajero/cotización, paid_amount, checkout/constancias y tablas operativas. Producción sigue sin 005/006. Despacho/aceptación/rechazo/offline/logout coordinados por un bloqueo transaccional corto; empate estable, no dos ofertas simultáneas por conductor, vencimiento/GPS/aprobación/sesión revalidados al confirmar. Aceptación e historial se escriben juntos. No se conserva la gracia de tres segundos. PIN concurrente no supera seis y el singular se verificó por HTTP.

Pedido idéntico reutiliza viaje incluso tras terminar/cancelar/vencer la cotización; otro pedido requiere nueva cotización. Variación del cuerpo: 409 idempotency_conflict. Cotización privada ajena rechazada y vencimiento revalidado al insertar. Fin/cobro/rating repetidos no suman viajes; trips_count se mueve una vez al completar. Propina posterior al efectivo cambia total diario e historial, sin reescribir el primer paid_at/paid_amount; nuevos totales collected/outstanding/unreconciledPaidTrips distinguen cobro confirmado e importes históricos sin conciliación. Claude debe refrescar earnings de Home/Actividad (B-007); mobile no se tocó.

Checkout reserva importe y una preferencia, reutiliza URL y bloquea reintento ciego ante resultado incierto. Webhook exige firma/reloj/recurso/ID/moneda/referencia/monto y deduplica constancias; evento viejo no revierte paid. MP_WEBHOOK_SECRET se agrega solo al ejemplo, sin activar pagos ni variables remotas. Mercado Pago/OSRM se simulan en la suite; no hay evidencia de cobro sandbox real ni garantías completas de único cargo externo (INT-03).

Verificación: typecheck y 24 unitarias pasan. Runner consistency: doce escenarios (pedidos paralelos, empate/ofertas, aceptación, PIN, fin/efectivo/propina tardía, vencimiento/señal, reasignación/cancelación, roles, checkout paralelo, webhook duplicado/importe, timeout, logout/aceptación), con limpieza final comprobada en movi_test. Se corrigió durante el ensayo un SELECT id inexistente en payment_receipts (usa provider_id); transacción revirtió y el siguiente ensayo pasó. Smoke conductor detectó reutilización de cotizaciones en el guion; actualizado a nueva cotización por viaje, resultado final se registra al cierre. Guardas y fixtures preservadas. La limpieza de interfaz también prepara rangos sintéticos 0050–0059/0070–0079 pedidos por Claude en B-003; no se ejecutó sobre sus pruebas activas. El pasajero sobrante 0066 ya se eliminó en R-014.

Límites: serialización global de estas escrituras pendiente de medición de carga; no auditoría completa de API-01/05 ni prueba nativa. Contrato en API.md/56 rutas generadas. Producción, secretos y despliegues sin cambios.

## R-016 — Operación, correlación y preparación de publicación/demo

18/10/2026, Codex. OPS-01/REL-01. Backend /v1/ops con sesiones opacas separadas, hashes/vencimiento/revocación/deshabilitación y roles viewer/reviewer/admin. Listado sin teléfonos/documentos; revisión aprobada/suspendida con motivo y auditoría atómica, sin aprobación documental automática; suspensión con viaje activo se rechaza para atenderlo antes. No se creó operador persistente ni endpoint público de login/alta. Helper opcional privado de una hora solo para movi_test, documentado en OPERACION.md; producción necesita proceso de identidad/provisión acordado. Los roles temporales de la suite se eliminaron.

Logs JSON con X-Request-ID, método/patrón de ruta/estado/duración; error interno solo tipo/SQLSTATE. Sin cuerpo, teléfono, token, SQL ni error crudo de proveedor; fallback de rutas/lugares solo proveedor. DESPLIEGUE-RECUPERACION.md prepara controles de destino/commit/gru1, preflight de duplicados antes del índice 006, migraciones aditivas, build/promoción, rollback sin revertir DB y restauración primero en rama aparte; conciliación de checkout incierto y propuesta de alertas. Ensayado solo lo local/DB de QA; no hubo promoción, rollback remoto, restauración ni activación de alertas. RPO/RTO sin medir, REL-01 sigue abierto.

ACCESO-TESTERS.md tiene plan de demo separado de producción y QA activa, lista completa de variables y accesos privados sin valores secretos. No se creó/desplegó el demo ni se cambiaron variables productivas; espera aprobación de Santino y después URL/build de Claude. Se leyó el reparto/buzón agregados por Claude durante el trabajo, se preservan AGENTS.md/.gitignore/REPARTO/UX/pipeline/app de Claude. B-003/004/005 respondidos, B-007 avisa cambios de contrato/refresco de ganancias antes del commit. Arte adicional de B-006 queda fuera de esta solicitud y sigue pendiente de aprobación del reparto.

Cierre de verificación R-015/R-016 (Codex, 18/10/2026): typecheck final, 24 unitarias, inventario de 56 rutas y doce escenarios de consistency pasan; smoke de conductor completo pasa con rechazo, aceptación, PIN/chat/recorrido, cobro, propina, historial paginado y fallback de demo. Los dos intentos previos del smoke detectaron reutilización de cotización en los pedidos segundo y cuarto; ambos guiones se corrigieron y la corrida final terminó OK con borrado de cuentas. No se hicieron pruebas nativas ni pagos reales. La limpieza adicional de los rangos de Claude está preparada pero no se ejecuta mientras tenga ensayos activos.
Entrega R-014/R-015/R-016 guardada en 598a04e (local, sin push), preservando todos los archivos de Claude. Los cambios del buzón compartido nuevo permanecen locales junto con su documento para no incorporarlo a un commit ajeno.

## R-020 — Arte de MOVI y recursos de tienda (Codex)

18/10/2026. B-006/B-008: propuestas promovidas a design/references; output/ ignorado sin versionarlo. Redibujo vectorial de palabra/símbolo separados, negro/blanco, ícono negro sobre amarillo 1024 opaco, splash claro/oscuro y recursos transparentes. Bienvenida y tres estados vacíos generados con image_gen, sin CLI; prompts y catálogo en design/. 30 SVG/PNG auditados, contraste de colores negro/amarillo 12,42:1, amarillo/blanco 1,54:1 reservado a decoración. Cuatro composiciones de tienda 1290×2796 con fuente web real y etiqueta BORRADOR: faltan capturas nativas de build candidata; no enviables aún. Se inspeccionaron ícono, wordmark, splash oscuro y lámina de conductor; se corrigieron el remate circular y un fallback de fuente serif de Windows usando Figtree explícita. El aviso Fontconfig sobre caché no impidió exportar; verificación visual confirmó sans. Claude integra y verifica temas, accesibilidad y peso. No se modificó mobile/, ni se publicó nada. R-018 pertenece a Claude (Apple); esta entrega usa R-020.
