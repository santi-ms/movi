# Contratos y límites de la API

## Ampliación operativa R-039 / B-028, bloque 1

[Contrato completo de operación](API-OPERACION.md): colas y decisiones/repostulación, documentos privados simulados, viajes/eventos/soporte/incidentes, métricas, reglas y liquidaciones con centavos/checksum/ajustes/CSV, y acceso operativo solo de prueba. Incluye rutas/cuerpos/respuestas/errores/permisos reales. Migraciones locales 010–013, sin despliegue. Las secciones históricas de operación posteriores describen la entrega anterior; este contrato las amplía.

## Ajuste del contrato del panel — R-048

`GET /v1/ops/drivers` agrega `driver_id` nullable, separado del `id` de cuenta. Nuevo `GET /v1/ops/drivers/:id` devuelve `{account:{...}}` con los mismos permisos y máscara de contacto; `:id` sigue siendo la cuenta. Viajes y liquidaciones usan `driver_id` (no el id de cuenta). `POST /v1/ops/drivers/:id/decision` admite `reasonCode:"approved"` solo al aprobar; conserva `other` y los motivos anteriores. Cuerpos, ejemplo y errores en [API-OPERACION](API-OPERACION.md). Cambio aditivo local, sin migración adicional ni despliegue.

## Pedido privado de revisión (B-010, R-028, solo local)

Requiere migración **007**, aplicada únicamente en movi_test. Sin rutas nuevas: online/location/state/ofertas/viaje conservan sus esquemas JSON. [ACCESO-TESTERS](ACCESO-TESTERS.md) detalla activación y credenciales. DEMO_REVIEW_RIDES por defecto false; flag o REVIEW_RIDE_PIN se rechazan fuera de MOVI_ENV=demo. Host aislado validado, cuenta aprobada is_review, teléfono exacto REVIEW_DRIVER_PHONE en DEMO_PHONES y PIN de cuatro dígitos obligatorios al habilitar.

POST `/v1/driver/online` ofrece un pedido ficticio reservado a esa cuenta, sin crear identidad de pasajero; muestra “Pasajero demo” y nota de simulación, origen/destino Oberá, cash. Reconexión reutiliza pedido/viaje/cobro pendiente; tras cobrar/rechazar/cancelar, otra conexión crea uno nuevo. State renueva la oferta vencida del mismo pedido; otros conductores no reciben esos pedidos. No devuelve el PIN ni habilita pago externo.

Solo esa cuenta/flag sustituye coordenadas de online/location por puntos virtuales de partida/destino (destino durante in_progress). Llegué conserva comprobaciones y los demás usuarios conservan GPS real. Distancia, duración y línea del recorrido son sintéticas: el cliente debe indicar demo/GPS ficticio y no usarlo como navegación real. is_review se rechaza fuera de demo. No cambia from-passenger/from-driver.

Ganancias/actividad muestran importes simulados con fórmulas habituales; confirmar efectivo no dispara otro pedido automáticamente. Eliminar cuenta de revisión elimina sus pedidos marcados por cascada; histórico normal conserva contrato previo. Código no desplegado: no interpretar esto como acceso efectivo de Apple/TestFlight.

Revisión: 18/10/2026. El [inventario generado](API-ROUTES.md) cubre rutas existentes, incluidas las de Conductor. Actualizarlo con `node scripts/document-api.mjs` al cambiar rutas.

## Ingreso entre los dos modos de la app única (local, requiere migración 005)

Los endpoints OTP conservan sus solicitudes/respuestas. Una verificación correcta guarda phone_verified_at en la sesión original. Durante **diez minutos** se puede crear la sesión del otro modo sin otro SMS:

| Endpoint | Authorization | Cuerpo | Respuesta |
| --- | --- | --- | --- |
| POST /v1/driver/auth/from-passenger | Bearer de pasajero | `{device?:string}` o `{}` | `{token,isNew,account,driver}`, igual que verificar OTP conductor |
| POST /v1/auth/from-driver | Bearer de conductor | `{device?:string}` o `{}` | `{token,isNew,user}`, igual que verificar OTP pasajero |

El teléfono se deriva del servidor: no se acepta phone/role en el cuerpo. Los tokens son diferentes, conservan sus middleware/permisos y su cierre de sesión independiente. Una cuenta de conductor nueva sigue pending y sin ficha: verificar el teléfono no aprueba a la persona/vehículo. Al intercambiar se copia la fecha **original**; ir y volver no renueva la ventana. Sin sesión, revocada o vencida: 401. Verificación antigua/NULL o destino de revisión no permitido: 409 phone_verification_required. Cuerpo inesperado: 400 validation.

Claude integró el intercambio en R-013. Cada respuesta se guarda en su almacén SecureStore correspondiente; si la ventana expiró se solicita un OTP nuevo. No almacenar un token en ambos almacenes ni usarlo contra endpoints del otro modo. Sesiones anteriores a 005 tienen fecha NULL; requieren verificar una vez para intercambiar. Esta entrega de Codex no modifica mobile/.

El contrato está probado solo localmente contra movi_test y **no está desplegado**. Antes de publicar hay que aprobar push y aplicar 005 al destino revisado; las variables de producción no se cambiaron.

## Ingreso con Google y Apple (R-036 y R-038, requieren migraciones 008 y 009)

Hay dos formas de tener cuenta: con **celular verificado por SMS** (una cuenta de pasajero y una de conductor por número) y con **Google o Apple sin celular** ([R-038](REGISTRO.md)). Qué pasa la primera vez con Google o Apple lo decide `REQUIRE_VERIFIED_PHONE` (variable de la API; por defecto `false`, y el entorno demo la fuerza a `true`):

- **`false` (primera beta):** `POST /v1/auth/social` (o el del conductor) crea la cuenta **sin celular** (`phone` en NULL) y abre la sesión. No hace falta SMS.
- **`true`:** la primera vez responde `phone_required` y hay que verificar el celular por SMS, que vincula la identidad (el flujo de R-036).

Las identidades (`auth_identities`: proveedor + `sub`) cuelgan de la **cuenta de cada modo** (`user_id` / `driver_account_id`), una por proveedor y por cuenta; la tabla ya no guarda el celular.

| Endpoint | Authorization | Cuerpo | Respuesta |
| --- | --- | --- | --- |
| GET /v1/auth/providers | — | — | `{google,apple,phone,phoneRequired}`: formas configuradas (`phone`: la API puede mandar el código, por SMS o en modo desarrollo/demo) y si la primera vez se exige celular |
| POST /v1/auth/social | — | `{provider:'google'\|'apple',idToken,nonce?,firstName?,lastName?,device?}` | `{status:'signed_in',token,isNew,user}` si la identidad ya existe o se puede crear la cuenta (`REQUIRE_VERIFIED_PHONE=false`); si no, `{status:'phone_required',linkToken,profile:{firstName,lastName,email}}` |
| POST /v1/driver/auth/social | — | igual | igual, con `account` y `driver` en lugar de `user` |
| POST /v1/auth/otp/verify y /v1/driver/auth/otp/verify | — | los de siempre + `linkToken?` | igual que antes; con `linkToken` vincula la identidad al celular recién verificado |

- **Verificación:** la API comprueba la firma RS256 del `idToken` con las claves públicas del proveedor (con caché y rotación), el emisor, que la audiencia sea uno de los IDs de cliente configurados (`GOOGLE_CLIENT_IDS`; para Apple, `APPLE_CLIENT_IDS`, por defecto el Bundle ID `ar.movi.app`), el vencimiento y, si se envía `nonce`, que coincida (en claro o con SHA-256). El correo solo se usa si el proveedor lo marca verificado. Apple entrega el nombre solo la primera vez y fuera del token: `firstName`/`lastName` del cuerpo solo prellenan datos que la persona puede cambiar.
- **`linkToken`:** lo firma la API (HMAC con `SECRET_KEY`), dura 15 minutos y lleva proveedor, identidad, correo y nombre. Con él, `otp/verify` primero comprueba que el vínculo se pueda hacer (antes de gastar el código) y después lo guarda. Completa nombre y correo solo donde están vacíos.
- **Cuentas sin celular:** la creación es atómica por identidad (bloqueo por proveedor y `sub`), así que dos pedidos a la vez no duplican la cuenta. `GET /v1/me` devuelve `phone: null`. Una identidad ya vinculada a una cuenta sin celular **no se puede vincular a otro celular** por `otp/verify` (409 `identity_in_use`): todavía no hay un paso para sumar un celular verificado a una cuenta que nació sin él (se hace cuando se active el SMS).
- **Conductor sin celular:** la cuenta nace pendiente de aprobación. `PUT /v1/driver/profile` acepta `phone` (celular de contacto, formato argentino) y lo exige (400 `phone_required`) si la cuenta no tiene celular ni hay uno guardado; se guarda en `drivers.phone` y la API lo devuelve como `contactPhone`. Sirve para llamarlo y confirmar su identidad antes de aprobar la cuenta.
- **Sesiones:** entrar con Google o Apple NO verifica ningún celular (`phone_verified_at` queda vacío): esa sesión no puede abrir el otro modo por el atajo `session-bridge` (responde 409 y la app muestra las formas de ingreso). Entrar por `otp/verify` (también con `linkToken`) sí lo verifica.
- **Errores:** 401 `social_token_invalid` / `social_token_expired`; 501 `social_not_configured`; 503 `social_unavailable` (no se pudo pedir las claves al proveedor); 400 `link_token_invalid`; 409 `identity_in_use` (esa cuenta ya está vinculada a otro celular) y `identity_conflict` (el celular ya tiene otra cuenta de ese proveedor).
- **Borrado de cuenta:** la identidad se elimina cuando no queda ninguna cuenta (pasajero ni conductor) vinculada a ella; la del otro modo puede seguir existiendo. En la base ya no hay `NOT NULL` en `users.phone` ni `driver_accounts.phone`.
- **Pruebas:** `SOCIAL_TEST_KEY_B64` (clave pública de prueba en base64) solo se admite en desarrollo y pruebas; el entorno la rechaza en producción, demo y Vercel. Cobertura: `tests/social.test.ts` y `tests/environment.test.ts` (sin base) y `npx tsx scripts/run-integration.ts social` (once escenarios contra movi_test, con y sin `REQUIRE_VERIFIED_PHONE`).

Probado contra movi_test. El 19/10/2026 se aplicó la migración 008 en producción y se desplegó la API con las rutas de R-036: `GET /v1/auth/providers` respondía `{google:true,apple:true}` (Google con su ID de cliente de iOS) y los endpoints sociales rechazan tokens inválidos; no se probó un ingreso real. **Cuentas sin celular (R-038) en producción:** El 19/10/2026, a pedido de Santino, se aplicó la migración 009 en producción (rama de respaldo de Neon `respaldo-antes-migracion-009`; la base no tenía usuarios ni identidades) y después se subió `main` (`f66b3bd`): producción responde `/v1/auth/providers` con `{google:true,apple:true,phone:false,phoneRequired:false}` (sin SMS configurado), los endpoints sociales rechazan tokens inválidos (401 `social_token_invalid`) y `otp/start` responde 501 `sms_not_configured`; no se probó un ingreso real.

## Convenciones

- HTTP JSON bajo `/v1`. Sesiones opacas mediante `Authorization: Bearer <token>`, separadas para pasajero y conductor; almacenamiento nativo mediante SecureStore.
- Errores: `{error:{code,message}}`. Validación 400, sin sesión 401, acceso no permitido 403, recurso ajeno/inexistente 404, transición incompatible 409, cotización vencida 422, límites 429 y proveedor no configurado 501. No usar el texto como identificador de comportamiento.
- Fechas de transporte ISO; ganancias agrupan según fecha argentina. Coordenadas `{lat,lng}`; importes actuales ARS en unidades monetarias, no centavos. Revisar reglas contables antes de cobrar.
- Cliente pasajero: `mobile/src/lib/api.ts` y `types.ts`. Modo conductor: `mobile/src/driver/lib/api.ts` y `types.ts` (reutiliza el `ApiError` del pasajero). Hoy son tipos manuales; no afirmar que hay generación o validación automática de respuestas.

## Solicitudes y respuestas principales

| Flujo | Entrada | Salida / regla |
| --- | --- | --- |
| Iniciar OTP | `phone` | `phone, channel, resendAfterS, expiresInS`; `devCode` solo en desarrollo/demo permitido |
| Verificar OTP | `phone, code`, `device` opcional | `token, isNew` y `user` o `account, driver` según app |
| Perfil conductor | `firstName,lastName,rideType,vehicle`, ubicación opcional | `account,driver`; patente normalizada; no editar en línea. `account.demo: true` solo con `MOVI_ENV=demo` y la cuenta de revisión (la app muestra el aviso "DEMO · pedido y ubicación simulados") |
| Cotización | `origin,destination` con coordenadas/título | ID, vencimiento, ruta/opciones por categoría; ver `routes/quotes.ts` |
| Pedir viaje | `quoteId,rideType,paymentMethod,note?` | `{ride}`; sesión de pasajero; un viaje activo por pasajero |
| Estado conductor | GET state o POST location con `lat,lng,heading?,speed?,accuracy?` | `{state}`: online, ride, offer, toCollect, serverTime |
| Ubicación background | Mismo cuerpo + `background:true` | `{ok:true}`; no renueva presencia para recibir ofertas |
| Oferta | ID en ruta de accept/reject | `{ride}` al aceptar; `{state}` al rechazar; el servidor decide vigencia |
| Inicio | `pin` de cuatro dígitos | `{ride}`; debe estar arrived; intentos limitados |
| Chat | `body` al enviar | `{message}` o `{messages}`; acceso limitado por propiedad y etapa |
| Fin/cobro | ID de viaje; endpoint complete/cash | `{ride}`; fin y confirmación de efectivo son acciones diferentes |
| Calificación | `rating,tags?,comment?,tip?` | `{ride}`; completado; un envío lógico, repetición idéntica 200, modificación 409 rating_conflict |
| Mercado Pago | ID del viaje finalizado | `{url}` de Checkout; webhook consulta proveedor; validaciones completas pendientes INT-03 |
| Ganancias | `date?` en formato de calendario | Fecha, totales y lista de viajes; no sustituye un sistema de liquidación/conciliación |
| Historial conductor | `GET /v1/driver/history`, `limit?` 1–50 (20 por defecto), `cursor?` opaco | `{rides,nextCursor}`; propios completados/cancelados, orden requested_at/id descendente, sin datos del pasajero. Cursor inválido: 400 invalid_cursor; requiere conductor aprobado |
| Salir de Conductor | `POST /v1/driver/auth/logout` | Desconecta, libera ofertas y revoca la sesión actual atómicamente respecto de aceptación; 409 ride_in_progress con viaje activo |

Estados de viaje: searching → accepted → arrived → in_progress → completed; salidas canceled/no_drivers según reglas. Esta es la secuencia esperada, no prueba de atomicidad: API-01/API-03 deben cubrir transiciones concurrentes y negativas. Cuentas de conductor: pending/approved/suspended.

## Divergencias y límites detectados

- Las rutas faltantes de Conductor y el historial propio paginado ya están implementados. Recorrido web, alcance y límites: [CONDUCTOR](CONDUCTOR.md). No equivalen a ensayo nativo ni habilitación operativa.
- Las respuestas de location en primer/segundo plano son distintas intencionalmente; el cliente usa ping/pingBackground separados.
- Tipos no detectan por sí solos rutas inexistentes ni divergencias de JSON. El inventario y los smoke son una base; la suite de contratos/concurrencia sigue pendiente QA-01.
- Pagos, contador de viajes/calificación, consumo OTP y despacho concurrente requieren revisión adicional; dos recorridos exitosos no los certifican.
- Cotización: el cliente de pasajero ya acepta `pickupEtaMin: null` (UX-H13), pero el servidor siempre devuelve un tiempo estimado aunque no haya conductores reales cerca. Ajustarlo en API/INT-02.

## Consistencia e idempotencia (local, migración 006)

`POST /v1/rides` usa `(pasajero,quoteId)` como clave natural persistente. Ocho reintentos devuelven el mismo ride y 201, incluso tras finalizar/cancelar y vencer la cotización. Cambiar rideType/paymentMethod/note para esa clave responde 409 idempotency_conflict; pedir un viaje nuevo requiere cotizar de nuevo. Una cotización privada ajena devuelve 404; las públicas sin usuario siguen utilizables. El índice de un viaje activo por pasajero se conserva.

Despacho, aceptación, rechazo, desconexión, logout y revisión operativa se coordinan mediante un bloqueo transaccional compartido y un snapshot posterior al bloqueo. No hay llamadas a proveedores mientras se mantiene. Es una solución inicial que serializa estas escrituras; falta medir carga antes de particionarla. Empate geográfico: UUID como desempate estable. Un conductor recibe a lo sumo una oferta activa; el vencimiento permite reasignar sin repetir al que ya la recibió. GPS de más de 45 s o presencia de más de 30 s impiden recibir/aceptar. La aceptación confirma viaje e historial de oferta en una transacción y vuelve a comprobar sesión/aprobación/online/GPS/vencimiento después de calcular la ruta. **Ya no hay tres segundos de gracia**. Reintentos del mismo conductor ya asignado devuelven su viaje; otro conductor recibe 409 offer_gone/driver_busy.

PIN: incrementos condicionados al estado arrived y a intentos disponibles, sin superar seis aun con concurrencia. El correcto no saltea el bloqueo. Un intento restante usa singular. Fin de viaje repetido devuelve el mismo viaje y fecha; trips_count se incrementa una vez al finalizar, no por calificar. Confirmación de efectivo repetida conserva paid_at y **paid_amount del primer cobro**.

La primera calificación se guarda una vez; tip admite centavos (0–100000). La propina puede declararse después del cobro en efectivo: se actualiza rides.tip y se recalculan ganancias e historial, sin cambiar la constancia previa ni asumir que se recibió dinero adicional. Earnings.total, fares y tips son importes brutos declarados del día de finalización en Argentina, también si la propina llega otro día. `collected` suma paid_amount conocidos; `outstanding` muestra el saldo declarado no confirmado. Pagos antiguos con paid_amount NULL no se inventan ni se cuentan como deuda: `unreconciledPaidTrips` los identifica. DriverRide añade paidAmount nullable. Home/Actividad deben refrescar earnings al volver o recibir la propina; esto requiere invalidación/polling del cliente de Claude, no se modificó mobile/.

Mercado Pago: un checkout por viaje con importe congelado; múltiples consultas reutilizan URL. Durante creación o ante respuesta incierta: 409 payment_in_progress; primer fallo externo: 502 payment_uncertain. No se vuelve a llamar a ciegas al proveedor. Cambiar la propina después de reservar checkout responde 409 rating_conflict; primero se define propina, luego se pide el link. Viaje en efectivo o ya pagado no genera otro checkout. La respuesta sigue `{url}`. Las aprobaciones del proveedor requieren firma HMAC con MP_WEBHOOK_SECRET, data.id consistente, reloj dentro de cinco minutos, recurso consultado, ID, ARS, referencia e importe exactos. Constancias por provider_id; duplicados no duplican crédito ni una notificación vieja revierte paid. Falta sandbox real y conciliación/reembolsos (INT-03): esto no certifica cobro externo único en todos los casos.

Nuevo acceso de operación `/v1/ops`: ver [OPERACION](OPERACION.md). Correlación X-Request-ID y despliegue/recuperación: [runbook](DESPLIEGUE-RECUPERACION.md). Migración 006 aplicada solo en movi_test. Contrato no desplegado; 005/006 y variables nuevas requieren revisión/aprobación del destino antes de publicar.

## Propiedad, GPS y eliminación (R-019, local)

Se mantiene el JSON exitoso de DELETE `/v1/me` y `/v1/driver/me`: `{ok:true}`. Cada endpoint elimina **solo su modo**; la cuenta/sesión del otro modo sigue independiente. El cliente debe explicarlo con claridad; borrar ambos requiere un flujo conjunto aún pendiente. Pasajero: se bloquea con 409 `ride_in_progress` durante in_progress; en searching/accepted/arrived se cancela/libera antes de eliminar. Conductor: 409 durante accepted/arrived/in_progress. Borrado, ofertas y aceptación comparten bloqueo; además se bloquean usuario/cuenta y sus viajes para que un inicio concurrente no atraviese el borrado.

Pasajero: se eliminan perfil, sesiones, lugares, cotizaciones, lista de espera asociada, notas y chat de sus viajes. Conductor: perfil/vehículo/ubicación y sesiones se eliminan, además del chat asociado. El registro de viaje/importe conserva referencias personales nulas, pero origen/destino/ruta y otros datos históricos pueden seguir permitiendo inferencias; **no es anonimización total**. OTP y respaldos tampoco quedan borrados por estos endpoints. El inventario técnico y decisiones pendientes están en [PRIVACIDAD-DATOS](PRIVACIDAD-DATOS.md); no se promete una retención legal aún no definida.

Lectura y envío de chat exigen viaje accepted/arrived/in_progress y propiedad. Viaje cerrado: 409 `chat_closed`; ajeno: 404. Insertar mensajes vuelve a validar propietario/estado bajo bloqueo. La ubicación en vivo y teléfono del pasajero dejan de enviarse al cerrar el viaje (comprobado por HTTP). Un token del modo eliminado no puede guardar GPS; detener la tarea nativa sigue a cargo del cliente y requiere prueba física.

Llegué requiere ubicación presente y registrada por el servidor hace menos de 45 segundos: 409 `gps_required` si falta o está vieja. Se mantiene 409 `too_far` fuera de 500 m. El UPDATE vuelve a comprobar estado, distancia y frescura; si cambian, 409 `arrival_unavailable`. Perfil de conductor se guarda con exclusión mutua respecto de borrado/aceptación: reintentos paralelos no crean fichas huérfanas; no se permite editar con conexión o viaje activo (`driver_online`). ID de viaje malformado: 404; ID malformado de lugar al borrar: 400 validation, nunca una conversión UUID que termine en 500.

Aviso de integración para Claude: B-013, anterior al commit. No se cambiaron rutas, contratos de OTP ni ventanas del intercambio de sesión.

Tracking (B-014): POST location guarda GPS solo mientras online o con viaje accepted/arrived/in_progress, y revalida la sesión/aprobación al escribir. Offline sin viaje: 409 `tracking_inactive`, sin persistir coordenadas. POST online guarda el primer GPS y la conexión juntos bajo el bloqueo del despacho, revalidando sesión para no reconectar una sesión que acaba de salir. Esto no detiene por sí solo el sensor nativo: Claude debe verificar la tarea background en iPhone.

## Tarifas y cobertura versionadas (R-040)

Admin: GET `/v1/ops/tariffs?cityId=obera&limit=50&cursor=…` → `{versions,nextCursor}` por vigencia/UUID; POST mismo recurso con `{cityId,rideType,effectiveAt,baseFare,perKm,perMin,minFare,bookingFee,cancellation:{feeCents:0,graceSeconds:0},reason}` → 201 `{id}`. Vigencia futura, ARS no negativos de dos decimales, motivo 10–300; duplicado 409, rol ajeno 403. GET `/v1/ops/coverage?cityId=obera&limit=50&cursor=…` devuelve `{versions,nextCursor}` por vigencia/UUID descendente; POST `{cityId,effectiveAt,lat,lng,radiusKm,enabled,reason}` → 201 `{id}`, auditado. Ejemplo de tarifa inicial auto Oberá: 1800/950/120/3500/250, sin modificarlos.

POST quotes conserva respuesta y agrega `tariffVersions:{auto:UUID,…}`. Se elige última vigencia `<=` instante de cotización y se guardan coeficientes, redondeo ARS50 y política en quotes; trigger copia a rides al pedir y prohíbe reemplazar esa copia. Viajes anteriores permanecen sin snapshot, no se inventa uno. Cobertura usa versión por ciudad; fuera de radio strict → 422 out_of_coverage, open → ar-general con covered:false como antes. Tarifa ausente → 422 tariff_unavailable. No cargos por cancelar: feeCents solo admite cero hasta decisión comercial e implementación del cobro.

## Push servidor (R-041)

POST `/v1/push/devices` (pasajero) o `/v1/driver/push/devices` (conductor), Bearer del modo, `{deviceId:UUID,token:"ExpoPushToken[valor-del-dispositivo]"}` → 200 `{id}`. UUID estable por instalación; permisos del sistema los pide el cliente. Repetir actualiza/rota, token duplicado en otro dispositivo del mismo modo → 409 push_token_conflict; cuerpo inválido 400; sesión ajena/vencida 401. DELETE las mismas rutas `/:deviceId` → `{ok:true}`, idempotente y solo propiedad. Tokens cifrados AES-GCM, clave derivada de SECRET_KEY; no incluir en logs/backups sin protección. Logout y borrado eliminan registros del modo por trigger/FK. Cada modo se registra aparte.

Outbox en la misma transacción que ride_events: oferta, cambio de estado, mensaje (texto genérico, nunca contenido de chat ni coordenadas). Datos de aviso `{rideId,kind,deliveryId}`; cliente deduplica deliveryId y consulta viaje autenticado, que sigue siendo fuente de verdad. También puede llegar aviso de mensaje propio en otro dispositivo del mismo modo. Ofertas vencen con la oferta y se revalida que siga vigente antes de enviar; resto 10 minutos. Dos workers toman leases SKIP LOCKED de 30 s; seis intentos con espera 10/20/40/80/160/320 s; ticket Expo se consulta a los 15 min, hasta ocho recibos, sin reenviar el ticket. DeviceNotRegistered inhabilita token. Un crash tras enviar y antes de guardar puede repetir: entrega externa al menos una vez, no promesa de exactamente una vez ni de llegada al teléfono.

`drainPush(provider)` / `drainPushReceipts(provider)` son funciones internas, sin ruta pública ni scheduler activado; mock probado, adaptador Expo con transporte inyectado. Activación futura requiere credenciales nativas, decisión de worker/scheduler y pruebas de dispositivo por Claude. No se envió push real. Ver documentación oficial de [Expo](https://docs.expo.dev/push-notifications/sending-notifications/).

## Pagos y conciliación simulada (R-042)

Checkout conserva POST `/v1/rides/:id/pay/mercadopago` → `{url}`, una preferencia por viaje, idempotency-key=rideId; vencimiento/timeout incierto nunca se recobra a ciegas. Webhook conserva `/v1/webhooks/mercadopago?data.id=ID`, cuerpo `{type:"payment",data:{id:"ID"}}`, headers x-request-id y x-signature ts/v1 HMAC con tolerancia 5 min; la verdad se consulta al adaptador y no al cuerpo. Firma errónea 401; ID, referencia, moneda ARS, monto checkout y viaje deben coincidir o 422 payment_mismatch. Timestamp requerido para reversas. Reembolso parcial → 409 partial_refund_review, sin aplicarlo como pago completo.

Estados provider pending/in_process/authorized → ride pending; rejected/cancelled → failed; approved → paid; refunded/charged_back → mismo nombre y paid_amount=0, conserva constancia histórica. Estados terminales no vuelven a paid por evento atrasado; eventos deduplicados y transacción con bloqueo común a liquidación. Un cierre ya guardado nunca se recalcula solo. Estos dos estados de paymentStatus son nuevos para el cliente: mostrar revisión de pago, no abrir un nuevo cobro.

Admin POST `/v1/ops/payments/reconcile` `{day:"2026-10-19",reason:"Conciliación diaria autorizada"}` → `{day,newIssues,source:"local_verified_webhooks",transferPerformed:false}`. Repetir mismo día agrega cero incidencias ya vistas; cada ejecución tiene auditoría. Reviewer/admin GET `/v1/ops/payments/reconciliation?day=2026-10-19&limit=50` → `{issues,nextCursor}` (limit hasta 100; cursor opcional por fecha/UUID ascendente). Señala amount_mismatch, state_mismatch, unobserved_payment, closed_period_changed; no confirma que un cobro falte en el proveedor, porque compara solo observaciones verificadas locales. No reembolsa ni mueve dinero. Viewer 403, día futuro/cuerpo inválido 400.

## Controles de mapas y SMS (R-043)

Quotes y places reservan cuota distribuida antes de consultar proveedores: MAP_REQUESTS_PER_MINUTE=120 por IP, 60 por cuenta autenticada (derivado de la mitad), ventanas fijas de 60 s; 429 usage_limit. IP solo del proxy Vercel cuando hosted, local se agrupa unknown; token/cuenta/teléfono en contadores mediante HMAC, no valores crudos. Proveedores mapas detrás de JsonTransport, 2 s por intento incluyendo lectura de JSON, máximo dos intentos con backoff 50 ms; circuito abre tras cuatro fallos por instancia por 30 s. OSRM/Photon caché RAM 30 s, máximo 200 entradas, Google sin caché adicional. Cada intento se agrega por día/proveedor/operación, costo microUSD opcional GOOGLE_QUERY_MICROUSD; NULL significa costo desconocido, no gratis. No es factura oficial.

Producción usa Google si configurado, con caída a estimate (routing), lista vacía (autocomplete), coordenada elegida (reverse). Servidores públicos OSRM/Photon solo desarrollo/test por defecto; ALLOW_PUBLIC_MAP_FALLBACK permite excepcionar tras decidir proveedor/capacidad. Cliente ya recibe routeSource, covered y fallbacks; no presentar estimate como trayecto vial verificado. Details osm valida números/rangos/escape, devuelve 404 si inválido.

SMS conserva OTP 5 min, cinco intentos, 30 s para reenviar y cuatro códigos/10 min. Si hay proveedor: cuotas atómicas entre modos 8/h y 12/día por número, 20/h y 50/día por IP, techo global 100/día, configurables SMS_*; 429 usage_limit, sin crear envío. Intentos rechazados/cooldown también consumen presupuesto antiabuso. Solo números argentinos normalizados. Plantilla única OTP, sin enlaces ni texto enviado por usuario. Estados accepted/queued/sending/sent/delivered/undelivered/failed/uncertain en sms_deliveries sin código en claro. Consulta de estado reintenta exponencial 60 s hasta 1 h, ocho veces, sin repetir POST de envío. Un fallo invalida OTP como antes; reenvío manual crea otro OTP tras límites. Worker pollSmsDeliveries interno sin scheduler activo.

POST `/v1/webhooks/twilio/status` es form-urlencoded de proveedor, firma X-Twilio-Signature HMAC-SHA1 sobre PUBLIC_BASE_URL canónico + campos ordenados; sin callback/credencial configurados 503, firma inválida 401, válido `{ok:true}`. SID y estado validados, terminal no retrocede y callback repetido es idempotente. No es ruta para el cliente.

## Seguridad, retención y observabilidad (R-044)

[API-MATRIZ](API-MATRIZ.md) enumera las 100 rutas con rol, propiedad, estado y suite; [API-ROUTES](API-ROUTES.md) es el inventario. `matrix` prueba 82 protegidas sin sesión y con modo ajeno, 18 públicas/firma con cuerpo vacío/hostil, 14 acciones sobre viaje ajeno y cuatro estados inválidos; suites dedicadas amplían estados/roles/firma. No significa todas las combinaciones ni prueba de interfaz nativa.

Todas las respuestas API no-store, nosniff, DENY, no-referrer y CSP sin contenido activo; HSTS solo hosted. Header total máximo 16 KiB, Authorization 4 KiB → 413 headers_too_large. Body máximo 32 KiB, subida de documento 8 MiB (archivo real 5 MiB) → 413 body_too_large. CORS_ORIGINS lista exacta separada por comas; producción vacía por defecto deniega navegadores con Origin, clientes nativos sin Origin mantienen acceso. Localhost solo fuera de producción. Origen no admitido → 403 origin_not_allowed.

Cuotas compartidas Postgres por ventana fija de 60 s: HTTP_IP_PER_MINUTE 600, HTTP_TOKEN_PER_MINUTE 300, HTTP_OTP_PER_MINUTE 60, HTTP_OPS_PER_MINUTE 180; maps usa su propio límite, además de cuota de proveedor. Identidades de contador HMAC, nunca token/IP crudos. Webhooks también consumen límite IP global; health/OPTIONS no consultan cuota. 429 usage_limit + Retry-After:60; si control no disponible, 503 limits_unavailable y no se ejecuta acción. Los 429 propios de OTP/PIN pueden necesitar espera distinta indicada por su contrato.

Admin POST `/v1/ops/maintenance/retention` `{dryRun:true,reason:"Revisión de retención propuesta"}` → `{dryRun,counts,retentionDays}`. dryRun por defecto true; ejecutar exige RETENTION_ENABLED=true o 503 retention_disabled. Cuenta/rol se revalidan dentro de transacción. Defaults configurables RETENTION_OTP_DAYS=1 tras vencer, SESSION=7 tras vencer/revocar, QUOTE=1 tras vencer si jamás usada, CHAT=30 cerrado sin hold/incidente abierto. Cuentas, viajes activos, cierres y backups no se purgan. Repetir no vuelve a borrar filas. Vista previa registra conteos, no contenido.

Reviewer/admin GET `/v1/ops/telemetry` → `{scope:"process_since_boot",routes:{"GET /v1/rides/:id":{requests,errors,totalMs,maxMs,averageMs}}}`. No es agregado global de Vercel. GET settlement agrega `source_changed`: false si coincide fuente con cierre; true si propina/cobro/regla fuente cambió después, null si perfil fue eliminado. No recalcula checksum ni ajustes. Efectivo y propina ahora comparten bloqueo con cierre; login concurrente con borrado devuelve éxito o 401 limpio, sin error SQL.

## Ajustes de cierre R-049 (20/10/2026)

Cobertura y conciliación admiten paginación completa por cursor (conservan `versions` / `issues`). Earnings conserva total declarado/collected y agrega `totals.reversed` en ARS; refunded/charged_back se excluyen de outstanding para no sugerir recobro. Retención agrega conteo operationSessions al mismo plazo de sesiones. Worker push renueva y comprueba lease antes de cada envío: no procesa una fila de lote cuyo lease perdió; reintento conserva deliveryId. Todo este contrato sigue local/movi_test, sin aprobación de publicación.

## Posición visual sobre calle — R-047, 20/10/2026

`ride.driverLocation` (pasajero), los elementos de GET `/v1/drivers/nearby` y `driver.location` en GET `/v1/driver/me` conservan/agregan `{lat,lng,heading,source,adjusted}`. `source` es raw/osrm (mock solo pruebas), adjusted indica desplazamiento >0,1 m. Driver/me agrega locationAt del GPS original y location:null si no hay GPS. Los viajes cerrados siguen sin driverLocation. No cambiar filtros/dispatch/arrive/antigüedad con esta posición de dibujo: DB y cálculos conservan GPS crudo.

NearestRoadProvider detrás de interfaz; adaptador OSRM nearest con dos sondas de 12 m para inferir tangente únicamente si coinciden los nodos del tramo. Rumbo GPS válido se conserva al moverse (>0,5 m/s); quieto o sin rumbo se usa tangente si existe, orientada al rumbo previo cuando sea posible. No demuestra sentido de circulación/yaw del vehículo detenido. Posición propuesta >60 m, datos inválidos, proveedor caído, timeout o cuota agotada → crudo sin colgar respuesta. Por eso la regla visual no puede garantizarse cuando no existe un resultado vial confiable; source permite distinguirlo al cliente.

Deadline total de ajuste 800 ms, caché de promesas por celdas ~10 m durante 30 s (máximo 1.000), cuota global ROAD_SNAP_PER_MINUTE=300 consultas lógicas; cada consulta OSRM usa hasta tres requests cortos. IP del endpoint nearby tiene además cuota de maps/roads y HTTP; máximo 20 autos reales. Cambiar rumbo/speed no reusa rumbo GPS de otra persona: se decide al formar cada respuesta. No se escriben puntos ajustados en drivers ni logs.

ROAD_SNAP_PROVIDER=none/osrm; default none en producción, osrm solo desarrollo/test. ROAD_SNAP_BASE_URL HTTPS canónico sin query/credenciales; osrm público de demostración se rechaza en producción. ROAD_SNAP_API_KEY opcional via X-API-Key para endpoint contratado/propio; no reusar una clave cliente ni habilitar Roads API por tener clave de Routes. No se contrató ni activó proveedor nuevo. Referencia: [OSRM nearest](https://project-osrm.org/docs/v5.24.0/api/#nearest-service).

## Reportes desde la app (R-052)

`POST /v1/rides/:id/report` (pasajero) y `POST /v1/driver/rides/:id/report` (conductor), Bearer del modo, cuerpo `{type:"safety"|"payment"|"service"|"technical"|"other", note?:string}` (`note` de 10 a 1000 caracteres si se manda; cuerpo estricto, sin campos de más). **201 `{id}`** del incidente. Solo el pasajero o el conductor **de ese viaje** (otro: 404), en cualquier estado del viaje, también terminado, y el conductor aunque su cuenta esté suspendida. Crea un `operation_incidents` con `reporter_mode` `rider` o `driver`, `reporter_reference` (id de la cuenta, sin clave foránea), `status` abierto y gravedad según el tipo (seguridad alta; cobro y servicio media; técnico y otro baja), y el texto (o una frase automática) como primera nota interna; aparece en la cola de incidentes de operación. Límites: 5 por persona y viaje y 20 por persona y día (**429 `report_limit`**). Al eliminar la cuenta, `reporter_reference` pasa a `null` y el incidente se conserva. Sin sesión 401. Prueba: `npx tsx scripts/run-integration.ts reports` (7 grupos).

## Bloquear usuarios (R-054, migración 020)

Bloquear es entre dos personas que **compartieron un viaje**: `POST /v1/rides/:id/block` (el pasajero bloquea al conductor del viaje) y `POST /v1/driver/rides/:id/block` (el conductor bloquea al pasajero), Bearer del modo y sin cuerpo. **200 `{blocked:true,id}`**. Solo el pasajero o el conductor **de ese viaje** (otro, id inválido o viaje inexistente: 404); viaje sin conductor o sin pasajero: 409 `no_counterpart`; conductor simulado: 409 `not_blockable`; el conductor puede bloquear aunque su cuenta esté suspendida. **Idempotente** (repetir devuelve el mismo `id`) y con un tope de **50 personas por lado** (409 `block_limit`; repetir una que ya estaba no cuenta). `GET /v1/blocks` y `GET /v1/driver/blocks` listan lo que bloqueó cada persona: `{blocks:[{id,createdAt,driver:{firstName,vehicle:{make,model,plate}}}]}` para el pasajero y `{id,createdAt,rider:{firstName}}` para el conductor, sin identificadores de la otra persona ni teléfonos; `DELETE /v1/blocks/:id` y `DELETE /v1/driver/blocks/:id` desbloquean y **solo puede quien bloqueó** (otro, un id de la otra parte o uno inválido: 404 sin dar pistas). **Efecto en el despacho** (tabla `user_blocks`, una fila por par y por lado; la regla vale en los dos sentidos sin importar quién bloqueó): el bloqueado no recibe ofertas del bloqueador (`currentOrNewOffer` lo ignora al elegir y al calcular el conductor más cercano), no cuenta como disponible (`hasAvailableDriver` con `riderId`), no aparece en `GET /v1/drivers/nearby` del pasajero (la ruta ahora acepta sesión opcional) y no puede aceptar el pedido (la sentencia de aceptación lo excluye: 409 `offer_gone`). Al bloquear, bajo el mismo candado del despacho se **rechaza la oferta en curso** de ese par y el pedido pasa al siguiente conductor; un viaje ya aceptado o en curso **no se toca**. La otra persona nunca se entera. Al eliminar la cuenta de cualquiera de los dos se borran sus bloqueos (`on delete cascade`). Prueba: `npx tsx scripts/run-integration.ts blocks` (13 grupos, incluida la carrera aceptar/bloquear con 6 repeticiones).

## Versión mínima de la app (R-055, sin migración)

La app manda su versión visible en la cabecera `X-MOVI-App-Version` (`x.y.z`) y la plataforma en `X-MOVI-Platform`. Con `APP_MIN_VERSION` definida (vacía por defecto: no se exige nada), toda ruta de las apps con una versión **menor** responde **426 `upgrade_required`** `{error:{code,message}}` antes de mirar la sesión o el cuerpo, sin efectos; la comparación es número por número (`1.10.0` > `1.9.0`). **No se bloquea** una cabecera ausente o ilegible (las builds anteriores no la mandan), ni `/v1/app/*`, `/health`, `/`, `/v1/webhooks/*`, `/v1/ops/*` ni `/v1/private-documents/*`. `GET /v1/app/config` (público, sin sesión) devuelve **200 `{minVersion, latestVersion, storeUrl}`** (cada uno `string` o `null`) a partir de `APP_MIN_VERSION`, `APP_LATEST_VERSION` y `APP_STORE_URL` (enlace https); `APP_*_VERSION` debe ser `x.y.z` o la configuración no arranca. CORS acepta las dos cabeceras nuevas. Se lee al iniciar la función: cambiar el valor requiere redesplegar. Guía de uso y precauciones en [ACTUALIZACION](ACTUALIZACION.md). Pruebas: `npx tsx scripts/run-integration.ts appversion` (7 grupos) y `tests/app-version.test.ts` (4).
