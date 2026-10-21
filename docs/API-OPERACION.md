# Contrato de operación, B-028 / bloque 1

R-039, 19/10/2026. Solo implementación local, migraciones 010–013 aplicadas en movi_test. No desplegado. Panel y app corresponden a Claude. Importes de liquidación en centavos enteros ARS; no se mueve dinero. Rutas existentes de la app conservan sus respuestas, con ampliación opcional de `account.reviewDecision`.

## Acceso y paginación

Bearer de operation_sessions, separado de pasajero/conductor. Viewer lee colas/métricas/viajes/incidentes; reviewer administra conductores/documentos/incidentes/soporte; admin además ve auditoría, revela teléfonos con motivo y calcula liquidaciones. Cambios revalidan y bloquean cuenta/sesión dentro de la misma transacción que auditoría y dato; expiración/deshabilitación/revocación producen 401, rol insuficiente 403. Ningún token ni identificador social aparece en las listas. Sin alta pública operativa habilitada.

Listas principales aceptan `limit` 1–100 (30), `cursor` opaco; respuestas `nextCursor:null` al terminar. Un cursor debe usarse con los mismos filtros. Se conserva precisión de microsegundos y desempate UUID. Cursor inválido 400 invalid_cursor, UUID inválido 400 validation. El límite de 10 documentos por cuenta hace finito su listado sin cursor.

## Conductores

`GET /v1/ops/drivers?status=pending&q=Prueba&from=2026-10-01&to=2026-10-19&limit=30`. Estado opcional pending/approved/rejected/suspended; sin filtro devuelve todos, orden ascendente por alta. Texto busca nombre/apellido/patente, fechas inclusivas de Argentina. Respuesta `{accounts:[...],nextCursor}`: id, driver_id, status, created_at, first_name, last_name, ride_type, vehicle_make/model/color, plate, contact_phone, contact_phone_verified, providers (solo google/apple), sms_login, last_active_at y datos de decisión. Viewer recibe contacto enmascarado `••••0035`; reviewer/admin completo. contact_phone_verified indica si existe teléfono de cuenta verificado, no una validación documental de la persona. providers no incluye subject ni correo. last_active_at es el máximo last_seen_at de sesiones de conductor.

R-048, 20/10/2026: `id` es el UUID de `driver_accounts`, usado para decisiones y documentos. `driver_id` es el UUID de `drivers`, usado en viajes, `POST /v1/ops/settlements {driverId}` y `GET /v1/ops/settlements?driverId=...`; puede ser `null` mientras falte completar el perfil. El panel debe conservar ambos y no ofrecer cálculo por conductor si `driver_id` es null.

`GET /v1/ops/drivers/:id` admite viewer/reviewer/admin y devuelve `{account:{...}}`, con los mismos campos y protección de contacto que el listado. Ejemplo parcial (UUID ficticios):

```json
{"account":{"id":"11111111-1111-4111-8111-111111111111","driver_id":"22222222-2222-4222-8222-222222222222","status":"pending","contact_phone":"••••0035"}}
```

UUID inválido: 400 validation; cuenta ausente o privada de revisión: 404 not_found; sesión ausente/vencida: 401. No devuelve identificadores sociales privados. Listado y detalle excluyen las cuentas is_review.

`POST /v1/ops/drivers/:id/decision` reviewer/admin:

```json
{"status":"rejected","reasonCode":"identity_unverified","text":"Falta confirmar la identidad mediante el procedimiento acordado"}
```

Estados destino approved/rejected/suspended. Códigos cerrados approved, documents_incomplete, identity_unverified, vehicle_ineligible, conduct, other. `approved` solo es válido con `status:"approved"`; combinación con rejected/suspended produce 400 validation. Aprobación recomendada: `{"status":"approved","reasonCode":"approved"}`. Los códigos anteriores, incluido `other` con texto de al menos diez caracteres al aprobar, siguen aceptados para compatibilidad con el panel existente. text opcional hasta 300; other exige al menos 10 caracteres. Falta perfil: 409 profile_required; viaje activo al rechazar/suspender: 409 driver_has_active_ride; revisión privada/ausente: 404. Deshabilitar desconecta/libera ofertas sin cancelar un viaje iniciado. Legacy `PATCH /drivers/:id/status {status,reason}` conserva approved/suspended y convierte el texto al código other.

`GET /v1/driver/me` devuelve `account.status:"rejected"` y, si hubo decisión, `reviewDecision:{code,text,at}`. Conductor rechazado recibe 403 driver_rejected al operar. Puede corregir perfil y llamar `POST /v1/driver/reapply {}`: 200 `{ok:true,status:"pending"}`, audita repostulación sin aprobar. Repetición/no perfil/no rechazo: 409 reapply_unavailable. La decisión anterior permanece como antecedente hasta la próxima decisión; el historial operativo queda en auditoría.

## Documentos privados

**R-065, 21/10/2026:** los archivos se guardan **cifrados en Neon** (`private_objects`, migración 022; clave derivada de `SECRET_KEY`, sin variable nueva; [DOCUMENTOS-CONDUCTOR](DOCUMENTOS-CONDUCTOR.md)) y se borran con la cuenta; un archivo alterado o cambiado por otro responde 500 `document_corrupt`. La memoria de prueba que describe lo que sigue se retiró; en el entorno demo la subida responde 503. Las rutas no cambiaron.

`POST /v1/driver/documents {kind,mime,dataBase64}`: identity/license/vehicle/insurance, application/pdf/image/png/image/jpeg; valida firma de archivo, hasta 5 MB y diez documentos concurrentemente. 201 `{id,kind,mime,size_bytes,created_at}`. `GET /v1/driver/documents` lista los propios; `DELETE /v1/driver/documents/:id` elimina el propio (404 ajeno). No aceptar nombre público ni URL arbitraria de proveedor.

`GET /v1/ops/drivers/:id/documents` reviewer/admin lista metadata. `POST /v1/ops/documents/:id/url {reason:"Revisión documental de la postulación"}` audita y devuelve `{url,expiresAt}`. URL de `/v1/private-documents/:id` firmada por 60 s, vinculada a sesión operativa; consulta exige firma/vencimiento y rol/sesión vigentes. No requiere otro Bearer para abrirla, no compartirla ni registrarla. Respuesta attachment, no-store/nosniff. Adulteración/vencimiento 401; inexistente/ajeno 404; MIME inválido 400; tamaño 413; límite 409 document_unavailable. En producción/demo/Vercel: 503 document_storage_unconfigured. La memoria expira a diez minutos, no es custodia real ni antivirus ni evidencia de revisión aprobada. Borrar cuenta elimina metadata y memoria propia.

## Viajes, incidentes y soporte

`GET /v1/ops/rides` filtros id,status,driverId,riderId,from,to,limit,cursor, orden descendente de pedido. `{items,nextCursor}` con IDs/estado/importes/medio/fechas y teléfonos enmascarados para todos. `POST /rides/:id/contacts {reason}` solo admin, auditado, devuelve rider_phone/driver_phone y no-store. `GET /rides/:id/events` orden ascendente, `{items,nextCursor}` con id,kind,data,actor_id,created_at. Eventos de estado/asignación/pago/propina/calificación, ofertas, mensajes (sin texto), soporte y un baseline para viajes anteriores a 010; no inventa historia previa completa.

`POST /rides/:id/actions {action:"cancel"|"reassign"|"resolve",reason}` reviewer/admin. Cancelar/reasignar solo searching/accepted/arrived; cancelar in_progress requiere OPS_ALLOW_IN_PROGRESS_CANCEL explícito (false por defecto), nunca completa/cobra automáticamente. Reasignar libera conductor/oferta y reinicia búsqueda con dispatch_requested_at, conserva requested_at histórico. Resolve deja constancia sin cambiar estado financiero; reintentar resolve devuelve ok/alreadyResolved sin repetir evento. 409 support_action_unavailable si el estado cambió, 404 ausente. Reasignar otro viaje requiere una nueva decisión; no reintentar ciegamente una acción de soporte.

`GET /v1/ops/incidents?status=open&severity=high&limit=30&cursor=...`: cola ascendente. `POST /incidents {rideId?,type,severity,note,reporterMode?,reporterReference?}` reviewer/admin: type safety/payment/service/technical/other; severity low/medium/high/critical; nota 10–2000. 201 `{id}`. ReporterMode operator (por defecto), rider o driver registra la declaración del operador, no simula un reporte autenticado de esa persona. `PATCH /incidents/:id {status,assigneeId?,reason}`: open/investigating/resolved, operador asignado activo o null; 200 ok. `GET/POST /incidents/:id/notes` lista paginada ascendente o agrega `{body}` con auditoría. Datos internos, no van al cliente pasajero/conductor. Motivos de soporte y decisiones: 10–300 cuando son texto obligatorio. 404 recurso/asignado inexistente.

`GET /v1/ops/audit?limit=30&cursor=...` solo admin: `{events,nextCursor}`, orden descendente; incluye revelaciones de contacto/documentos, decisiones, incidentes y movimientos de cálculo.

## Métricas

`GET /v1/ops/metrics?from=2026-10-01&to=2026-10-19&grain=week`: viewer/reviewer/admin, grain day/week/month, máximo 366 días. `{timezone,grain,period,rides,financials,people}` sin nombres/teléfonos/correos. Definiciones exactas y límites en OPERACION.md; números monetarios agregados en cents, tiempos en segundos. Fechas inválidas/ventana invertida o extensa: 400 validation. No es un reporte de disponibilidad garantizada ni liquidación.

## Liquidación: cálculo, no transferencia

Solo admin. `GET /commission-rules` paginado ascendente por effective_at. `POST /commission-rules {effectiveAt,commissionBps,reason}`: entero 0–10000, sin valor predeterminado; tips_to_driver_bps=10000 invariable. 201 id. Versiones append-only; no crear vigencia que altere un período cerrado (409 rule_locked_history). Sin aprobación de negocio no crear regla productiva por inferencia.

`POST /settlements {driverId,startsAt,endsAt?}` devuelve 201 id del borrador, idempotente para mismo intervalo/conductor. Omitir endsAt agrega SETTLEMENT_PERIOD_DAYS (7 por defecto), máximo 32 días, sin superposición con otro período (409 period_overlap). Usar medianoche Argentina y `[inicio,fin)` en el panel. `GET /settlements` paginado descendente con filtro driverId. `GET /settlements/:id` agrega adjustments, adjustmentCents y balanceCents final.

`POST /settlements/:id/close {}`: fin debe haber pasado (409 period_not_finished). Se niega sin regla vigente al inicio o en algún viaje (409 commission_rule_required). Devuelve período closed con snapshot/checksum. Se vuelve a leer la fuente bajo bloqueo del despacho; cambio concurrente detectado: 409 settlement_conflict, reintentar. Dos cierres no duplican período/auditoría y devuelven el mismo checksum; el snapshot cerrado es inmutable, incluso si llegan propinas o cobros después. Esas diferencias requieren conciliación/ajuste, no reabrir el pasado.

Snapshot `{version:1,currency:"ARS",items:[{rideId,fareCents,tipCents,paidCents,paymentMethod,paymentStatus,ruleId,commissionBps,commissionCents}],totals:{trips,fareCents,tipCents,cashCents,mercadopagoCents,commissionCents,balanceCents}}`. Los items también conservan completedAt del origen. Cada viaje toma regla de su completed_at. Comisión sobre min(tarifa, dinero confirmado), solo paymentStatus paid, redondeo medio hacia arriba por viaje con enteros. Propina sin comisión. Saldo base = MP confirmado menos todas las comisiones; cash ya está en manos del conductor, no se acredita dos veces. Histórico paid_amount NULL cuenta como cero confirmado, no se inventa ingreso.

`POST /settlements/:id/adjustments {amountCents,reason,idempotencyKey}`: cerrado/ajustado solamente; clave UUID, máximo absoluto 100000000 centavos, signo positivo aumenta saldo a favor del conductor. Idempotencia 200/201; misma clave con otro cuerpo 409. Marca adjusted, conserva snapshot/checksum y agrega auditoría. `GET /settlements/:id/export` CSV con columnas ride_id,fare_cents,tip_cents,paid_cents,commission_cents,method,adjustment_cents, no-store. Borrador 409 period_draft. No hay endpoint de pago o transferencia.

## Ingreso real con Google (implementado, apagado)

`POST /v1/ops/auth/social {provider:"google",idToken,nonce}` también funciona con `OPS_LOGIN_ENABLED=true` (ver [OPERADORES-ALTA](OPERADORES-ALTA.md)): audiencia propia (`OPS_GOOGLE_CLIENT_IDS`), `nonce` obligatorio de al menos 16 caracteres, token de menos de cinco minutos y lista exacta `OPS_LOGIN_IDENTITIES` (proveedor, `sub` numérico y rol). Respuestas: 200 `{token,expiresIn,account:{id,role}}`; 400 `validation` (falta el `nonce`) o `ops_provider_unsupported` (Apple); 401 `social_token_invalid` o `social_token_expired`; 403 `forbidden` (identidad fuera de la lista u operador deshabilitado); 503 `ops_login_disabled` (apagado). La sesión dura `OPS_SESSION_MINUTES` y se audita como `operator.login`. El mecanismo de ensayo de abajo no cambió.

## Propuesta de acceso real (histórico)

`POST /v1/ops/auth/social {provider,idToken,nonce?}` está apagado (503 ops_login_disabled). Solo MOVI_ENV=test local y OPS_TEST_BOOTSTRAP=true, OPS_TEST_IDENTITIES con lista exacta provider/subject/role; usa verificación de firma/audiencia/emisor de R-038. Provisión/sesión 1 h y auditoría; denegado 403. La bandera se rechaza en producción/Vercel: no habilitar quitando una guarda. No inferir rol desde correo o token del cliente. Propuesta y puertas de habilitación real en OPERACION.md.

## Errores de la app (R-066)

`GET /v1/ops/client-errors?days=1..30` (7 por defecto), Bearer operativo de **cualquier rol**, incluido solo lectura. `{days, items:[{fingerprint, kind, mode, platform, message, stack, appVersion, route, count, fatal, firstAt, lastAt}]}`, agrupado por error, del más reciente al más viejo, hasta 50. `days` fuera de rango 400; sin sesión operativa 401. Respuesta `Cache-Control: no-store`. Detalle y privacidad en [ERRORES](ERRORES.md).
