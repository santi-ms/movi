# Entornos y comandos de trabajo

## Separación

| Entorno | Datos | Configuración |
| --- | --- | --- |
| API pública Vercel / main | Neon `main`, base `movi` | `MOVI_ENV=production`, OTP de desarrollo/simulador/autoaprobación apagados; velocidad 1 y cobertura strict |
| Preview `codex/integration` | Rama `movi-integration`, base nueva `movi_test` | Variables de rama preview; secreto propio, flags seguros; no usa usuarios/sesiones copiados |
| Desarrollo local | Rama `movi-integration`, base `movi_test` | `api/.env.development.local`, modo development; admite simulación/OTP de desarrollo |
| Smoke/integración | Misma base `movi_test`; ejecuciones secuenciales | `api/.env.test.local`, modo test; destino fijado en `api/integration-target.json` |

Proyecto Neon `bitter-dream-52726858`, región `aws-sa-east-1`. Rama principal `br-delicate-haze-b6a07lom`; rama aislada `br-cool-bonus-b6r8tnag`. La rama copia el estado del padre, pero la base **movi_test se creó vacía** y se inicializó con migraciones; las apps/pruebas no apuntan a la copia `movi` contenida en esa rama.

Desarrollo, smoke y preview comparten por ahora una base de ensayo: no ejecutar pruebas destructivas mientras alguien usa el preview; pruebas de pasajero y conductor son secuenciales. No hay aislamiento por cada ejecución. Ampliarlo cuando exista trabajo concurrente.

Otros previews fallan al arrancar si el host de DB no coincide con `PREVIEW_DATABASE_HOST`; no heredan silenciosamente la base principal. No interpretar una build READY como API funcional: verificar HTTP.

## Archivos privados

Las credenciales se guardan en `.env.development.local`, `.env.test.local` y el archivo privado `.env.production`, todos ignorados por Git. `.env` heredado se preserva, pero los scripts dev/start/smoke ya no lo cargan automáticamente. Nunca imprimir ni pegar sus valores.

En otra máquina, obtener la conexión de la rama y **base movi_test** con el conector autorizado de Neon y guardar los archivos privados; no reutilizar main. `.env.test.local` requiere:

```text
MOVI_ENV=test
DATABASE_URL=<conexión de movi_test en la rama de integración>
TEST_BRANCH_ID=br-cool-bonus-b6r8tnag
TEST_DATABASE_HOST=<hostname de integration-target.json>
SECRET_KEY=<secreto local de pruebas>
OTP_DEV_MODE=true
SIMULATED_DRIVERS=true
DRIVER_AUTO_APPROVE=true
SIM_TIME_SCALE=4
COVERAGE_MODE=open
```

Para `.env.development.local`, usar el mismo destino y MOVI_ENV=development. No copiar claves reales de proveedores al entorno de ensayo.

## Documentos cifrados y reportes de error (R-065, R-066)

Los documentos de conductores se guardan cifrados en Neon con una clave **derivada de `SECRET_KEY`**: no hay una variable más que cargar. Cambiar `SECRET_KEY` los vuelve ilegibles (igual que los tokens de Mercado Pago), así que no se rota sin un plan. Detalle en [DOCUMENTOS-CONDUCTOR](DOCUMENTOS-CONDUCTOR.md).

## Comandos

Desde api:

```text
npm run dev
npm run typecheck
npm test
npm run db:migrate
npm run smoke
npm run smoke:driver
npx tsx scripts/run-integration.ts documents      # documentos cifrados y reportes de error (R-065/R-066)
```

`npm test` no conecta a Neon. Migración y smoke cargan exclusivamente `.env.test.local`, comparan rama/host/nombre de base y rechazan producción/Vercel y el host compartido de `.env`/`.env.production`. También hay guardas al ejecutar los smoke directamente. Las pruebas generan cuentas sintéticas; no usar personas ni cobros reales.

`db:migrate` prueba por defecto en la rama aislada. Fuera de test, el migrador exige `MIGRATION_DATABASE_HOST` igual al hostname exacto del destino revisado. Antes de aplicar en main: revisar SQL, ensayar en test y validar entorno. La migración 003 permanece igual a Git; 004 contiene el cambio de presencia en foreground y admite que la columna ya exista.

Desde mobile/ (modo pasajero y modo conductor):

```text
npm run typecheck
npm run lint
npm run lint:offline
```

`lint:offline` invoca ESLint instalado directamente, sin el wrapper de Expo/npx. Se verificó también `expo lint` con `EXPO_OFFLINE=1` y `EXPO_NO_TELEMETRY=1`; el bloqueo anterior no reprodujo en ese modo. No se atribuye una causa de red exacta sin evidencia adicional.

`EXPO_PUBLIC_API_URL` es pública: apunta a API local para el ensayo completo o a la pública para verificaciones limitadas. Se rechaza en distribución una URL ausente, HTTP, localhost/IP o con credenciales/parámetros. Build exige HTTPS explícito; resolver runtime vuelve a validarla. Copiar `.env.example` a un archivo local y ajustar URL, sin secretos.

La regla de `app.config.ts` solo se activa con `NODE_ENV=production` (lo hace `expo export`); `expo config` y `expo prebuild` no la aplican. En Codemagic la URL de producción está fijada en `vars` de cada workflow de `codemagic.yaml` y un primer paso la valida antes de compilar; grupos, secretos y pasos manuales de App Store Connect están en [IOS](IOS.md). Una build de TestFlight apuntando a producción no permite ingresar con un teléfono real mientras no haya proveedor SMS.

## Producción y demo

La API valida configuración al arrancar en Vercel y local. Producción rechaza banderas de demo activas, velocidad alterada y secretos débiles. Sin proveedor SMS, el inicio general devuelve 501 antes de escribir OTP; la cuenta de revisión explícita mantiene su mecanismo privado. Esto no habilita operación ni garantiza revisión de tienda.

Un demo futuro se declara MOVI_ENV=demo, exige DEMO_PHONES y restringe inicio/verificación a esa lista. No se habilita automáticamente en Vercel; no es un mecanismo para incluir secretos dentro de las apps.

## B-028, cierre de backend R-049 — 20/10/2026

Codex solo usó rama br-cool-bonus-b6r8tnag y DB movi_test, con la guarda de integration-target; migraciones nuevas 010–019 allí, sin modificar 001–009 ni tocar producción. Producción conocida tiene 001–009 según R-038; verificar destino/Current/ledger tras aprobación futura. La primera beta usa social en producción por decisión de Santino, demo separado en pausa. No crear movi-demo por este documento. Panel local ops/ es de Claude; su login productivo apagado está en 445e32a/R-046 de Claude y no forma parte de una activación de Codex.

Configuración nueva documentada sin valores secretos:

| Grupo | Variables / defaults conservadores |
| --- | --- |
| Operación | OPS_TEST_BOOTSTRAP=false (solo test local), OPS_TEST_IDENTITIES vacía; OPS_ALLOW_IN_PROGRESS_CANCEL=false; SETTLEMENT_PERIOD_DAYS=7. Ninguna comisión por defecto, se crea regla auditada |
| Mapas | MAP_REQUESTS_PER_MINUTE=120, GOOGLE_QUERY_MICROUSD sin valor (costo desconocido), ALLOW_PUBLIC_MAP_FALLBACK=false. GOOGLE_MAPS_API_KEY existente no se modificó |
| SMS | SMS_PHONE_PER_HOUR=8, SMS_PHONE_PER_DAY=12, SMS_IP_PER_HOUR=20, SMS_IP_PER_DAY=50, SMS_GLOBAL_PER_DAY=100. TWILIO_* y PUBLIC_BASE_URL existentes, sin credenciales nuevas; callback exige URL canónica |
| HTTP | CORS_ORIGINS vacía; HTTP_IP_PER_MINUTE=600, HTTP_TOKEN_PER_MINUTE=300, HTTP_OTP_PER_MINUTE=60, HTTP_OPS_PER_MINUTE=180 |
| Retención | RETENTION_ENABLED=false; RETENTION_OTP_DAYS=1, RETENTION_SESSION_DAYS=7, RETENTION_QUOTE_DAYS=1, RETENTION_CHAT_DAYS=30. Plazos técnicos propuestos, no aprobados legalmente |
| Push/documentos | No recursos ni scheduler creados. Push recibe proveedor por interfaz; cifrado deriva de SECRET_KEY, rotación exige renovar registros de dispositivo. Almacenamiento documental es mock efímero solo local; no habilita custodia productiva |

Verificar desde api/: npm test; npx tsc --noEmit; node --import tsx scripts/run-regression.ts otp sessions privacy schema migrations consistency review social driver operations tariffs push payments providers hardening load matrix ops-login roads panel-contract. Todos los guiones de integración escriben/limpian datos sintéticos, no ejecutarlos contra URL pública. Desde raíz: node scripts/document-api.mjs --check y node scripts/document-route-matrix.mjs --check. Nuevo ensayo 001–019 en schema temporal del mismo movi_test, no crea recursos de proveedor. No hay nuevas credenciales en archivos/commits.

Login operativo adicional de Claude: OPS_LOGIN_ENABLED=false, OPS_LOGIN_IDENTITIES, OPS_GOOGLE_CLIENT_IDS, OPS_SESSION_MINUTES (60 por defecto). Contrato/pasos en [OPERADORES-ALTA](OPERADORES-ALTA.md); no confundir con OPS_TEST_BOOTSTRAP. Ninguna variable productiva fue cambiada por Codex.

R-047 agrega ROAD_SNAP_PROVIDER (none por defecto productivo; osrm local), ROAD_SNAP_BASE_URL (HTTPS propio/contratado; demo público rechazado en producción), ROAD_SNAP_API_KEY opcional para X-API-Key y ROAD_SNAP_PER_MINUTE=300. Solo cambian presentación de GPS, no despacho ni datos crudos. `run-integration.ts roads` usa mock; no hay recurso/credencial nueva. No activado en Vercel.

R-048: `run-integration.ts panel-contract` verifica solo el contrato HTTP de listado/detalle de conductores y liquidación en movi_test. No levanta ni valida el panel visual; su comprobación por navegador quedó pendiente por timeout de acceso a localhost. No apuntar el panel publicado a fixtures ni copiar tokens de QA a documentos.
