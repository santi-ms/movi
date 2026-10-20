# Runbook de despliegue, reversa y recuperación

18/10/2026, Codex. REL-01 en curso. **Plan preparado: no autoriza push, despliegue, cambios de variables ni restauración de producción.** Santino debe aprobar el destino y la versión concreta antes de ejecutarlos. No tocar el pipeline iOS de Claude.

## Destinos y registro de cada ejecución

API: equipo KodoLab, proyecto `prj_h24gpJpeAPlh9h5XJKo8MMfRe0DF`, raíz `api`, región efectiva `gru1`. Neon: `bitter-dream-52726858`, São Paulo. Producción: rama `br-delicate-haze-b6a07lom`, DB `movi`; QA: `br-cool-bonus-b6r8tnag`, DB `movi_test`. La primera beta usa producción social sin SMS según decisión R-038; el demo separado está en pausa. No crear otro destino ni compartir QA con testers por inferencia.

Registrar commit exacto, responsable, aprobación, proyecto/entorno, deployment anterior/nuevo, migraciones antes/después, host y nombre de DB (sin credenciales), hora y resultado. Los IDs históricos de ESTADO no sustituyen inspeccionar el deployment Current al ejecutar este runbook.

## Preparación y ensayo aislado

1. Revisar `git status`, diff y commits completos con Claude. No publicar sus archivos pendientes accidentalmente. Un push a main puede desplegar automáticamente: la aprobación debe anteceder al push.
2. Desde `api/`: `npm run typecheck`, `npm test`; desde raíz: `node scripts/document-api.mjs --check`.
3. En movi_test, sin pruebas web simultáneas: `node --import tsx scripts/run-integration.ts migrate`, luego `consistency`, `otp`, `sessions` y `driver` con el mismo runner. Los guiones escriben/eliminan fixtures propias. Revisar el código de salida, no solo la última línea del log.
   R-019 agrega `migrations` (schema vacío temporal, concurrencia y rollback SQL), `schema` (contraste real) y `privacy` (dos clientes HTTP, sin ocupar los puertos de Claude). Ver [MIGRACIONES](MIGRACIONES.md) para el ledger con checksums futuros y los seis registros históricos sin baseline inventado.
4. Confirmar 001–009 ya aplicadas en producción según R-038; inspeccionar ledger antes de actuar. Ensayo local actual 001–019 en `schema_migrations`, columnas y relaciones esperadas. 006 agrega tablas/columna/índice, sin borrar datos. **Preflight del índice 006**: buscar grupos `rider_id,quote_id` no nulos con `count(*)>1`; si existen, detener y conciliar. No borrarlos automáticamente. La transacción del archivo revierte si el índice falla; no marcar la migración aplicada a mano.
5. En un destino nuevo, aplicar migraciones con conexión directa/unpooled al host revisado. El runner local fija movi_test; no cambiar `integration-target.json` ni apuntar `.env.test.local` a producción. Para otro destino, usar `db/migrate.ts` con entorno privado y `MIGRATION_DATABASE_HOST` exacto revisado; verificar antes host/DB y autorización.

## Publicación, únicamente tras aprobación

Producción ya tiene 001–009 según R-038; 010–019 solo están aplicadas en movi_test por Codex. No inferir aprobación de promoción. Aplicar primero migraciones aditivas compatibles tras aprobación específica. Revisar duplicados y recuperación disponible antes. Preparar build de producción sin asignarle dominio, comprobarlo y promover **ese mismo build**; promover un preview puede reconstruirlo con otras variables. Usar CLI autenticada del equipo/proyecto correctos o MCP; no imprimir secretos ni pasarlos en argumentos. Comandos orientativos de Vercel, solo en contexto previamente vinculado/verificado: `vercel deploy --prod --skip-domain`, `vercel inspect <deployment>`, `vercel promote <deployment>`.

Comprobar READY, commit, raíz y región de ejecución gru1 (región de build no basta); HTTPS/health; autenticación/roles; ausencia de códigos de desarrollo y conductores simulados en producción. Un health 200 no comprueba DB ni pagos: usar lectura autenticada inocua y escenarios completos únicamente en el demo/QA. Observar errores correlacionados antes de abrir tráfico. Verificar diferencias de variables Production/Preview, nunca copiar las de demo a Production.

## Reversa de código

Con aprobación de incidente, identificar el deployment anterior compatible por ID y usar `vercel rollback <deployment>`. No reconstruye variables ni revierte DB; revisar también las variables que llevaba esa versión. Las migraciones aditivas se conservan. Un deployment anterior a estas correcciones reintroduce riesgos de idempotencia/contadores: contener nuevas operaciones sensibles y preferir una corrección hacia adelante si ya hay transacciones de la versión nueva. No eliminar índices/tablas para hacer encajar el código antiguo.

Después: confirmar Current/gru1/health, lectura autenticada y ausencia de nuevos errores; registrar si Vercel suspendió la asignación automática de dominios y cómo se reanuda con la promoción aprobada. No hacer push como mecanismo improvisado de recuperación.

## Recuperación de datos y pagos

Ante pérdida/corrupción: detener escrituras mediante el mecanismo operativo acordado, conservar logs y hora UTC, identificar punto sano dentro de la retención real disponible en Neon. Primero crear una rama de recuperación desde ese instante y validar esquema, muestras y relaciones en ella. No restaurar/resetear la rama operativa ni redirigir DATABASE_URL sin aprobación explícita y plan de las escrituras posteriores al punto restaurado. Medir y registrar RPO/RTO durante el ensayo real; hoy no hay cifras demostradas.

`payment_checkouts.state=creating` tras caída del proceso o `uncertain` tras timeout exige consultar la preferencia/operación en el proveedor antes de reintentar. No borrar la reserva para «destrabar», ni marcar paid por un regreso al deep link. Conservar importe congelado; conciliar por referencia y pago externo. Una segunda aprobación externa de distinto ID para un viaje ya pagado es incidente para conciliar/devolver con reglas confirmadas, no otro crédito automático al conductor. El backend no demuestra todavía que Checkout Pro impida todos los pagos repetidos del lado del proveedor.

En efectivo, `paid_amount`/`paid_at` son la constancia del primer cobro. Una propina declarada después aumenta el total del viaje, sin alterar esa constancia ni afirmar que se recibió el dinero adicional. Importes históricos pagados con `paid_amount=NULL` requieren conciliación; no se inventa un importe recibido.

## Observabilidad y respuesta

Cada respuesta lleva X-Request-ID generado por el servidor. Logs JSON: evento http, ID, método, patrón de ruta, estado y duración; errores internos agregan tipo y SQLSTATE si es válido. No se registran tokens, cuerpos, teléfonos, consultas SQL, coordenadas ni errores crudos de proveedores. Los fallback de rutas/lugares registran solo proveedor. Consultar esos logs por ID; no compartir `.env` ni trazas privadas.

Propuesta de alertas para habilitar tras elegir canal/responsable: cualquier 500 en ingreso/despacho/cobro; 5xx >1% por cinco minutos con al menos 100 solicitudes; checkout incierto persistente >10 minutos; webhook payment_mismatch; salud fallida en dos verificaciones. Son umbrales iniciales, pendientes de línea base y configuración: no hay alertas remotas activadas por esta entrega. Evitar notificar por cada 401/409/429 esperado.

## Evidencia y límites

Ensayados: migración 006 transaccional en movi_test; reintentos/conciliación idempotente y timeout sin segundo intento externo mediante mocks; limpieza final de fixtures. Falta ensayo de promoción/rollback Vercel y restauración Neon en una rama dedicada, medición RPO/RTO y activación de alertas. No se declara completado REL-01 por tener el documento.

Referencias oficiales consultadas: [Vercel, promoción](https://vercel.com/docs/deployments/promoting-a-deployment), [Neon, restauración](https://neon.com/docs/postgres/backup-restore/branch-restore), [PostgreSQL, bloqueos](https://www.postgresql.org/docs/17/explicit-locking.html), [Mercado Pago, firma y procesamiento](https://github.com/mercadopago/sdk-nodejs/blob/master/docs/webhooks.md).

## Ensayo y alertas ampliados R-044

Ensayo del runner: 001–019 desde schema vacío de movi_test; se siembra identidad con celular en 008 y se prueba que 009 enlace los dos modos sin perderla. También conserva cierre 012→013, verifica checksums/concurrencia/fallo de DDL y elimina solo el schema propio. Esto no es prueba de restore de Neon ni reversa Vercel. Producción no fue inspeccionada ni modificada en B-028; los hechos vigentes provienen de R-038 y notas de Claude. Antes de cualquier publicación, comprobar Current, variables y ledger reales con aprobación.

010–013 operación/documentos/soporte/liquidación; 014 tarifas/cobertura/snapshot; 015–016 push/recibos; 017 pagos; 018 cuotas/proveedores; 019 retención/holds. El código nuevo depende de TODAS ellas; no desplegar una compilación que consulte tablas inexistentes. Revisar backfill de recibos de 017 (un registro verificado por viaje), duración de locks y espacio de índices con volumen real. No deshacer migraciones borrando datos. Tras autorizar publicación futura, habilitar servicios gradualmente: RETENTION_ENABLED=false, OPS_TEST_BOOTSTRAP=false, ningún scheduler de push/SMS implícito; revisar CORS_ORIGINS del panel. Reversa a versión previa solo si tolera estados rechazado/refunded/charged_back y esquema actual, o corrección hacia adelante con tráfico sensible contenido. No hacer UPDATE masivo para ocultar estados nuevos.

Telemetría interna `/v1/ops/telemetry` para reviewer/admin es por proceso desde arranque, agregada por método/patrón, sin IDs de personas ni cuerpos. Logs HTTP con X-Request-ID y errores sanitizados; métricas proveedor distribuidas en provider_usage. Umbrales iniciales propuestos: 5xx >1%/5 min y >=100 solicitudes; p95 aceptación >3 s/5 min; cualquier doble asignación; outbox pending más viejo >60 s u oferta antes de vencer sin procesar; failed push >5% con >=100 intentos; ocho consultas SMS sin terminal; SMS diario >80% del techo; checkout uncertain >10 min; cualquier payment_mismatch o closed_period_changed; migración con checksum divergente. Umbrales no son alertas remotas activadas: falta elegir canal/responsable y carga representativa. Ante alerta, correlacionar requestId, desactivar integración afectada mediante despliegue/variables aprobados, conservar evidencia sin secretos y conciliar antes de reintentar cobro.

Purga: admin POST maintenance/retention primero con dryRun:true, revisar conteos, holds e incidentes; ejecución requiere RETENTION_ENABLED explícito. Defaults técnicos propuestos: OTP 1 día tras vencimiento, sesiones 7 días tras revocación/vencimiento, quotes 1 día tras vencer si nunca usadas, chat cerrado 30 días sin hold ni incidente abierto. No se purgan viajes activos, cuentas, cierres, coordenadas históricas ni respaldos por esta tarea. Plazos legales no aprobados. No ejecutar en producción durante este encargo.
