# Alta de operadores en producción (ingreso con Google)

20/10/2026, Claude Code, a pedido de Santino ("avanzá con el alta de operadores con mi cuenta de Google"). Registro: [R-046](REGISTRO.md). Es el mecanismo real que Codex dejó como propuesta en [OPERACION](OPERACION.md): **identidad exacta de Google + rol asignado en el servidor + sesión corta**, separado del ensayo `OPS_TEST_BOOTSTRAP`, que no se tocó. **Encendido en producción el 20/10/2026, con aprobación de Santino:** la API ya tiene las rutas de operación (migraciones 010 a 019) y `OPS_LOGIN_ENABLED=true` con `OPS_GOOGLE_CLIENT_IDS` (cliente web `MOVI Operación`) y `OPS_LOGIN_IDENTITIES` con una sola identidad, la de `santinomartins539@gmail.com`, como `admin` (el identificador se leyó de `auth_identities` sin mostrarlo y se cargó como variable cifrada). Verificado desde afuera: un token inválido responde 401 `social_token_invalid` (no 503), sin `nonce` 400, Apple 400 y operación sin sesión 401; ingreso de la app, cotizaciones y búsqueda sin cambios. **Falta la primera entrada real** de Santino en https://ops.moviapp.ar y la prueba con otra cuenta de Google (debe decir "no autorizada").

## Cómo funciona

1. El panel ([`ops/`](../ops/README.md)) muestra "Continuar con Google" (botón oficial de Google Identity Services) con el **ID de cliente web del panel**. Genera un `nonce` aleatorio por visita.
2. Google devuelve un token de identidad. El panel lo manda a `POST /v1/ops/auth/social` con el `nonce`.
3. La API comprueba la firma RS256 contra las claves públicas de Google, el emisor, que la **audiencia sea el ID de cliente del panel** (`OPS_GOOGLE_CLIENT_IDS`, no el de la app móvil), el vencimiento, que el token sea de **hace menos de cinco minutos** y que el `nonce` coincida. Sin `nonce` de al menos 16 caracteres responde 400.
4. Busca el identificador estable de Google (`sub`, un número) en `OPS_LOGIN_IDENTITIES`, una lista **exacta** de 1 a 10 identidades con su rol (`viewer`, `reviewer` o `admin`). Nunca se deduce un rol del correo ni de lo que mande el cliente; si no está en la lista, 403 y no se crea ninguna cuenta.
5. Crea (o reutiliza) la cuenta operativa, **actualiza su rol según la lista** y abre una sesión de `OPS_SESSION_MINUTES` (60 por defecto; entre 15 y 480), con un evento `operator.login` en la auditoría. La respuesta es `{token, expiresIn, account:{id, role}}`.
6. El panel guarda el token solo en la pestaña (`sessionStorage`). Al vencer, vuelve al ingreso.

El segundo factor lo aporta **tu cuenta de Google** (verificación en dos pasos o llave de acceso): la API solo comprueba que el token es de esa cuenta. Activalo en la cuenta que se use para operar.

## Variables de la API (proyecto `movi`, producción)

| Variable | Valor | Para qué |
| --- | --- | --- |
| `OPS_LOGIN_ENABLED` | `true` | Enciende el ingreso real. Apagado por defecto; la API no arranca si se enciende fuera de producción o pruebas |
| `OPS_GOOGLE_CLIENT_IDS` | ID de cliente web del panel (`…apps.googleusercontent.com`) | Audiencia aceptada. Es un dato público, no un secreto. **Distinto** de `GOOGLE_CLIENT_IDS` (app móvil) |
| `OPS_LOGIN_IDENTITIES` | `[{"provider":"google","subject":"<sub numérico>","role":"admin"}]` | Quién puede entrar y con qué rol. Solo Google; `subject` numérico; sin repetidos |
| `OPS_SESSION_MINUTES` | `60` (opcional) | Duración de la sesión |

La API **rechaza al arrancar** una configuración mala: JSON inválido, lista vacía o de más de diez, proveedor distinto de Google, `subject` que no sea numérico (por ejemplo un correo), rol desconocido, repetidos, ID de cliente mal formado, vigencias fuera de rango.

## Qué tiene que hacer Santino (y qué hago yo)

| # | Quién | Qué |
| --- | --- | --- |
| 1 | **Santino** | **Aprobar el despliegue de la API de Codex** (migraciones 010 a 019 en producción con rama de respaldo, y subir `main`). El panel usa esas rutas: hoy producción solo tiene las de la primera versión. Lo preparo y lo aplico yo cuando lo apruebes, la migración primero |
| 2 | **Santino** (hecho 20/10/2026) | Cliente de OAuth **Aplicación web** `MOVI Operación` creado en Google Cloud (proyecto `MOVI`) con los orígenes `https://ops.moviapp.ar` y `http://localhost:5174`. ID de cliente: `255422300332-rh3fvhbeeq7m8o3bhk3pamrgiu0kkrkb.apps.googleusercontent.com` (público; el secreto del cliente no se usa ni se comparte). Va en `OPS_GOOGLE_CLIENT_IDS` de la API y en `VITE_GOOGLE_CLIENT_ID` de la build del panel (ya está en `ops/vercel.json`) |
| 3 | **Santino** (hecho 20/10/2026) | **Hecho:** proyecto `movi-ops` de Vercel (KodoLab, carpeta raíz `ops/`, conectado a `santi-ms/movi`, rama `main`, build solo si cambia `ops/`, protección de Vercel en `all_except_custom_domains`: las vistas previas y las URL de `vercel.app` piden login, el dominio propio no) con el dominio `https://ops.moviapp.ar` (responde 200 con https y los encabezados de seguridad) y `VITE_GOOGLE_CLIENT_ID` cargada. Se subió a GitHub solo la carpeta `ops/` (commit `0669b59`). La build publicada no ofrece el token pegado a mano. **Pendiente:** Google todavía responde "The given origin is not allowed for the given client ID" para ese origen (la propagación de los orígenes autorizados puede tardar hasta unas horas); si pasa de unas horas, revisar que el origen esté escrito exactamente `https://ops.moviapp.ar`. Antes: elegir dónde vive el panel y aprobar crear el proyecto en Vercel. Recomendado: proyecto `movi-ops` (KodoLab, carpeta raíz `ops/`) con dominio `ops.moviapp.ar` (el dominio ya delega a Vercel). El origen autorizado de (2) tiene que ser exactamente ese (`https://ops.moviapp.ar`) |
| 4 | Claude (con tu OK) | Leer **solo lectura** en producción tu identificador de Google: ya entraste a la app con Google, así que tu `sub` está en `auth_identities` junto al correo verificado. Te muestro el correo y los últimos dígitos para que confirmes que es el tuyo |
| 5 | Claude (con tu OK) | Cargar las variables de arriba en Vercel, desplegar la API y el panel con `VITE_GOOGLE_CLIENT_ID`, y verificar |
| 6 | **Santino** | Probar el ingreso desde el panel con tu cuenta; probar con otra cuenta de Google y comprobar que dice "no autorizada" |
| 7 | **Santino** | Activar la verificación en dos pasos (o una llave de acceso) en la cuenta de Google con la que operás |

## Verificación después de activar

1. `POST /v1/ops/auth/social` con un token inválido responde 401 (y no 503: 503 significa que el ingreso sigue apagado).
2. Entrar desde el panel con tu cuenta: `GET /v1/ops/me` devuelve tu rol; `GET /v1/ops/audit` muestra `operator.login`.
3. Entrar con otra cuenta de Google: 403 "Identidad no autorizada para operación", y no aparece ninguna cuenta operativa nueva.
4. `GET /v1/auth/providers` y el ingreso de la app móvil siguen igual (el ID de cliente del panel no se acepta para pasajeros ni conductores).

## Revocar y recuperar

- **Sacar a alguien:** quitarlo de `OPS_LOGIN_IDENTITIES` y volver a desplegar la API. Sus sesiones abiertas duran como máximo `OPS_SESSION_MINUTES`. Para cortar **ya**, deshabilitar la cuenta operativa (`update operation_accounts set disabled_at = now() where label = 'google:' || <sha256 de "google:<sub>">`): no puede volver a entrar y sus sesiones devuelven 401 en la próxima solicitud.
- **Cambiar un rol:** editar la lista y desplegar; se aplica en el siguiente ingreso.
- **Perdiste el acceso a tu cuenta de Google:** se agrega otra identidad a la lista desde el panel de Vercel (quien tenga acceso a Vercel puede hacerlo). Por eso la cuenta de Vercel también necesita verificación en dos pasos.

## Límites

- Solo Google. Sin Apple ni correo y contraseña.
- La API no puede exigir ni comprobar la verificación en dos pasos: confía en que Google la pidió al emitir el token.
- La lista vive en una variable de entorno: no hay pantalla para agregar operadores. Cambiarla requiere un despliegue.
- No se probó con un token real de Google: la verificación se probó con claves de prueba y el botón con un script simulado. La primera entrada real es el paso 6.
- Un token interceptado dentro de sus primeros cinco minutos y con el mismo `nonce` podría reutilizarse; el `nonce` no se guarda en el servidor. La protección es el HTTPS, la antigüedad máxima y la sesión corta.
- El panel todavía no distingue "sesión por vencer": al vencer pide ingresar de nuevo.
