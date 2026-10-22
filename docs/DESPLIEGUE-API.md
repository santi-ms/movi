# Despliegue de la API de operación a producción (migraciones 010 a 019)

20/10/2026, Claude Code. Plan para subir el trabajo de Codex (R-039 a R-048: operación, tarifas con versiones, push, pagos simulados, mapas y SMS acotados, retención, carga) y el ingreso de operadores ([OPERADORES-ALTA](OPERADORES-ALTA.md)). **Nada de esto está ejecutado**: es el plan y la revisión previa. Cada paso que toca producción espera la aprobación de Santino.

## Qué se revisó (antes de subir)

| Tema | Resultado |
| --- | --- |
| Migraciones 010 a 019 | Aditivas. Solo reemplazan tres restricciones `check` (estado del conductor, estado del pago, estado de la bandeja de push), que se vuelven a crear con valores más amplios, y sueltan una clave foránea de tablas nuevas (`settlement_periods`). Agregan columnas con valor por defecto, tablas nuevas y **siete disparadores** en `rides` (eventos de la línea de tiempo y copia de la tarifa al pedir un viaje), `ride_offers`, `ride_messages`, `ride_events` (bandeja de push) y las dos tablas de sesiones (bajas de push al cerrar sesión). La tabla de viajes de producción es chica, así que el costo es despreciable. La copia de la tarifa solo se **escribe**: la aplicación no la lee, así que una cotización vieja sin copia no rompe nada |
| Compatibilidad código viejo con esquema nuevo | Sí: las columnas nuevas tienen valor por defecto y las restricciones solo se amplían. **Se pueden aplicar las migraciones primero**, con el código actual de producción andando, y subir el código después. Si algo sale mal con el código, se revierte solo el despliegue |
| Variables nuevas | Todas con valor por defecto; ninguna es obligatoria. Pero **dos cambian lo que ve la gente si no se cargan** (ver abajo) |
| Mapas y rutas | **Cambia el comportamiento por defecto en producción**: los servidores públicos de OSRM y Photon (de demostración, no aptos para producción) quedan apagados salvo `ALLOW_PUBLIC_MAP_FALLBACK=true`. Sin esa variable la búsqueda de direcciones devuelve vacío y las rutas pasan a línea recta |
| CORS | Pasa de abierto (`*`) a **solo los orígenes de `CORS_ORIGINS`**. La app del teléfono no usa CORS. El panel sí: sin `CORS_ORIGINS=https://ops.moviapp.ar` el navegador lo bloquea |
| Ajuste de la posición a la calle (servidor) | Apagado por defecto en producción (`ROAD_SNAP_PROVIDER=none`) y la API se niega a usar el servidor público de OSRM ahí. La app ya lo hace con la ruta del viaje; para el resto hace falta un proveedor propio o contratado (decisión pendiente) |
| Purga de datos (`RETENTION_ENABLED`) | Apagada por defecto; no hay tareas programadas (`cron`) en la API |
| Límites de uso por IP, sesión, código y operación | Valores por defecto razonables (600, 300, 60 y 180 por minuto). Cambiarlos es una variable |
| Prueba `operations` | Falló una vez en la corrida completa de Codex y no se reprodujo; se repitió cinco veces seguidas (ver REGISTRO) |

## Pasos (con aprobación de Santino en cada uno que toca producción)

1. **Respaldo**: rama de Neon `respaldo-antes-migraciones-010-019` desde `main`, sin cómputo.
2. **Ensayo en una copia de producción — hecho el 20/10/2026:** rama `ensayo-migraciones-010-019` desde `main` (con los 13 viajes, la cuenta de pasajero, las 2 cuentas de conductor y las 2 identidades de Google reales), migraciones 010 a 019 aplicadas con el mismo `db/migrate.ts` (ledger y sumas de control verificados, todas OK); resultado: 19 migraciones, 41 tablas, los 13 viajes con su evento inicial, las cuentas e identidades intactas, 11 disparadores presentes y las restricciones ampliadas. Un cambio de pago de prueba en la copia generó su evento de línea de tiempo y aceptó el valor `refunded`. La rama se **borró** y producción no se tocó (no tiene `ride_events`).
3. **Variables en el proyecto `movi` de Vercel (Production)**, antes de subir el código:
   - `ALLOW_PUBLIC_MAP_FALLBACK=true` (conserva lo que hace hoy producción hasta contratar un proveedor de mapas).
   - `CORS_ORIGINS=https://ops.moviapp.ar`.
4. **Migraciones en producción** (`db/migrate.ts`, por la conexión directa al destino revisado): 010 a 019. Verificar el ledger y la auditoría de esquema.
5. **Subir el código**: integrar `origin/main` en `main` (merge; `ops/` ya está publicado desde `0669b59`), correr las pruebas y empujar. Un solo `push` despliega la API (`movi`), el sitio y el panel, y arranca una build de iOS en Codemagic (hay cambios en `mobile/`).
6. **Verificar** (abajo).
7. **Encender el ingreso de operadores** ([OPERADORES-ALTA](OPERADORES-ALTA.md)): `OPS_GOOGLE_CLIENT_IDS`, `OPS_LOGIN_IDENTITIES`, `OPS_LOGIN_ENABLED=true`; redesplegar; probar con la cuenta de Santino y con otra.

## Verificación después de subir

- `GET /health` 200 y `GET /v1/auth/providers` igual que antes (`{google:true,apple:true,phone:false,phoneRequired:false}`).
- Una cotización real: `POST /v1/quotes` devuelve precio, `routeSource` `osrm` (no `estimate`) y `tariffVersions`.
- Búsqueda de direcciones: `GET /v1/places/autocomplete?q=Costanera` devuelve resultados.
- Un viaje de prueba de punta a punta con el conductor aprobado (pasajero de prueba simulado, con autorización de Santino, y borrado al terminar): pedido, aceptación, llegada, PIN, fin y cobro; en la línea de tiempo de operación aparecen sus eventos.
- `GET /v1/ops/me` sin sesión responde 401; con el ingreso apagado, `POST /v1/ops/auth/social` responde 503.
- CORS: una consulta con `Origin: https://ops.moviapp.ar` recibe ese origen; con otro origen, no.
- Los registros de Vercel sin errores de esquema (`column … does not exist`) ni de disparadores.

## Revertir

- **Código:** volver al despliegue anterior de `movi` en Vercel (el esquema nuevo es compatible con el código viejo).
- **Datos:** la rama de respaldo de Neon permite restaurar. Las migraciones no borran datos de las tablas existentes; las líneas de tiempo y la bandeja de push son nuevas.
- **Ingreso de operadores:** poner `OPS_LOGIN_ENABLED=false` y redesplegar corta todo acceso nuevo; las sesiones abiertas duran como mucho `OPS_SESSION_MINUTES`.

## Decisiones que quedan para Santino

Proveedor de mapas y rutas con clave y contrato (hoy se usan servidores públicos de demostración), si el SMS se activa y con qué proveedor, la comisión y la frecuencia de liquidación (NEG-02), el servicio de almacenamiento privado de documentos de conductores, y el ajuste de la posición a la calle en el servidor. Detalle en [ENTORNOS](ENTORNOS.md), [OPERACION](OPERACION.md) y la tabla de decisiones de [TAREAS](TAREAS.md).

## Despliegue del 20/10/2026 (ejecutado con aprobación de Santino)

Respaldo `respaldo-antes-migraciones-010-019` en Neon; variables `ALLOW_PUBLIC_MAP_FALLBACK=true` y `CORS_ORIGINS=https://ops.moviapp.ar` en el proyecto `movi` (producción); migraciones 010 a 019 aplicadas en producción con `db/migrate.ts` (el código anterior siguió respondiendo con el esquema nuevo: cotización 200); merge de `origin/main` y `push` (`c8cc7bb`). **Verificado:** `/health` 200, proveedores de ingreso igual que antes, cotización con ruta de OSRM y `tariffVersions`, CORS solo para `https://ops.moviapp.ar` (otro origen: 403), operación sin sesión 401, ingreso de operadores apagado 503.

**Incidencia (corregida y verificada el mismo día, commit `23e37a5`):** la búsqueda de direcciones y la dirección de "Tu ubicación" quedaron vacías. Causa: el transporte nuevo de mapas (`map-transport.ts`) corta a los 2 segundos y el geocodificador público (Photon) tarda de 4 a 6 segundos desde hace un tiempo; antes se le daba 5. Efecto: cada pedido tardaba ~4 s en fallar y luego el corte de circuito devolvía vacío 30 s. Arreglo: 6,5 s y sin reintento para Photon, 3,5 s para OSRM. **Lección:** los servidores públicos de mapas son de demostración y no sostienen producción; hace falta un proveedor contratado (decisión pendiente de Santino).

**Después del arreglo:** la búsqueda de direcciones y la dirección de "Tu ubicación" volvieron a responder en producción. **Viaje de prueba** con un pasajero de prueba (autorizado por Santino, borrado al terminar): cotización con ruta de OSRM, las **mismas tarifas de antes** (moto $2.700, auto $5.150, remis $6.000, XL $7.600) y versiones de tarifa; pedido (201, buscando), cancelación y borrado del pasajero (200; el token dejó de valer, no quedó usuario ni sesión de prueba); en la base, el viaje quedó con la **tarifa copiada** y su **línea de tiempo** (`requested:searching > changed:canceled`), sin pasajero asociado. No se probó un viaje con conductor: el conductor aprobado estaba desconectado. **Pendiente:** encender el ingreso de operadores ([OPERADORES-ALTA](OPERADORES-ALTA.md)) y probar la entrada al panel.

## Segundo despliegue del 20/10/2026 (reportes, bloqueo, versión mínima y push apagado)

Ejecutado con aprobación de Santino, detalle y verificación en [R-056](REGISTRO.md): respaldo `respaldo-antes-migracion-020` en Neon, **migración 020 aplicada en producción** (20 migraciones, datos intactos), `push` de 9 commits y despliegue de la API en Vercel. Quedó en producción: (1) reportes desde la app ([R-052](REGISTRO.md)); (2) entrega de push (`middleware/push-drain.ts`, **apagada** con `PUSH_DELIVERY_ENABLED` sin definir, [R-053](REGISTRO.md)); (3) bloquear usuarios ([R-054](REGISTRO.md)); (4) la versión mínima de la app y `GET /v1/app/config` ([R-055](REGISTRO.md), [ACTUALIZACION](ACTUALIZACION.md)), **sin exigir nada** porque `APP_MIN_VERSION` no está definida. **Falta:** una build manual de Codemagic para que la app traiga las pantallas nuevas (hasta entonces las builds instaladas siguen funcionando igual: la API es compatible hacia atrás), y probarlas en un iPhone. Para revertir el código basta volver al despliegue anterior de `movi` en Vercel; la tabla `user_blocks` no molesta al código viejo.

## Desplegado el 21/10/2026: documentos cifrados y reportes de error (R-065, R-066, [R-067](REGISTRO.md))

**Ejecutado con la aprobación de Santino** (rama de respaldo `respaldo-antes-migraciones-022-023`, `br-crimson-mud-b6ck1sac`; migraciones 022 y 023 aplicadas; commit `149d13e` en `main`; la integración de Git sí tomó el push y desplegó `movi`, `movi-site` y `movi-ops`). Lo que sigue son los pasos que se siguieron:

1. Rama de respaldo en Neon (`respaldo-antes-migracion-022`) y migraciones **022** (`private_objects`) y **023** (`client_errors`) en producción; son aditivas, no tocan datos existentes.
2. No hay variables nuevas: los documentos se cifran con una clave derivada del `SECRET_KEY` que ya está en Vercel.
3. Desplegar la API (la integración de Git no toma los push: crear el despliegue desde `main` como en R-063/R-064) y el panel `ops/` (vista "Errores de la app").
4. Verificar: `GET /health` 200; `POST /v1/client-errors` con un cuerpo válido responde 202 y aparece en el panel; con una cuenta de conductor real subir un documento y abrirlo desde operación; eliminar la cuenta de prueba.
5. Revertir: el código anterior ignora las tablas nuevas, que pueden quedar sin uso (los documentos ya subidos quedarían guardados, cifrados).
Antes de publicar la política de privacidad nueva (documentos y reportes de error) hay que desplegar el sitio con ella y que la revise un abogado.
