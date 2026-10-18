# Contratos y límites de la API

Revisión: 18/10/2026. El [inventario generado](API-ROUTES.md) cubre rutas existentes, incluidas las de Conductor. Actualizarlo con `node scripts/document-api.mjs` al cambiar rutas.

## Ingreso entre los dos modos de la app única (local, requiere migración 005)

Los endpoints OTP conservan sus solicitudes/respuestas. Una verificación correcta guarda phone_verified_at en la sesión original. Durante **diez minutos** se puede crear la sesión del otro modo sin otro SMS:

| Endpoint | Authorization | Cuerpo | Respuesta |
| --- | --- | --- | --- |
| POST /v1/driver/auth/from-passenger | Bearer de pasajero | `{device?:string}` o `{}` | `{token,isNew,account,driver}`, igual que verificar OTP conductor |
| POST /v1/auth/from-driver | Bearer de conductor | `{device?:string}` o `{}` | `{token,isNew,user}`, igual que verificar OTP pasajero |

El teléfono se deriva del servidor: no se acepta phone/role en el cuerpo. Los tokens son diferentes, conservan sus middleware/permisos y su cierre de sesión independiente. Una cuenta de conductor nueva sigue pending y sin ficha: verificar el teléfono no aprueba a la persona/vehículo. Al intercambiar se copia la fecha **original**; ir y volver no renueva la ventana. Sin sesión, revocada o vencida: 401. Verificación antigua/NULL o destino de revisión no permitido: 409 phone_verification_required. Cuerpo inesperado: 400 validation.

Para Claude: después de un OTP, intercambiar inmediatamente y guardar cada respuesta en su almacén SecureStore correspondiente. Si el segundo paso falla, conservar la sesión ya obtenida y permitir reintentar; si la ventana expiró, pedir un OTP nuevo. No almacenar un token en ambos almacenes ni usarlo contra endpoints del otro modo. Sesiones anteriores a 005 tienen fecha NULL; requieren verificar una vez para intercambiar. No se cambiaron aún los clientes mobile/.

El contrato está probado solo localmente contra movi_test y **no está desplegado**. Antes de publicar hay que aprobar push y aplicar 005 al destino revisado; las variables de producción no se cambiaron.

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
| Perfil conductor | `firstName,lastName,rideType,vehicle`, ubicación opcional | `account,driver`; patente normalizada; no editar en línea |
| Cotización | `origin,destination` con coordenadas/título | ID, vencimiento, ruta/opciones por categoría; ver `routes/quotes.ts` |
| Pedir viaje | `quoteId,rideType,paymentMethod,note?` | `{ride}`; sesión de pasajero; un viaje activo por pasajero |
| Estado conductor | GET state o POST location con `lat,lng,heading?,speed?,accuracy?` | `{state}`: online, ride, offer, toCollect, serverTime |
| Ubicación background | Mismo cuerpo + `background:true` | `{ok:true}`; no renueva presencia para recibir ofertas |
| Oferta | ID en ruta de accept/reject | `{ride}` al aceptar; `{state}` al rechazar; el servidor decide vigencia |
| Inicio | `pin` de cuatro dígitos | `{ride}`; debe estar arrived; intentos limitados |
| Chat | `body` al enviar | `{message}` o `{messages}`; acceso limitado por propiedad y etapa |
| Fin/cobro | ID de viaje; endpoint complete/cash | `{ride}`; fin y confirmación de efectivo son acciones diferentes |
| Calificación | `rating,tags?,comment?,tip?` | `{ride}`; completado; idempotencia/contabilidad aún en API-04 |
| Mercado Pago | ID del viaje finalizado | `{url}` de Checkout; webhook consulta proveedor; validaciones completas pendientes INT-03 |
| Ganancias | `date?` en formato de calendario | Fecha, totales y lista de viajes; no sustituye un sistema de liquidación/conciliación |
| Historial conductor | `GET /v1/driver/history`, `limit?` 1–50 (20 por defecto), `cursor?` opaco | `{rides,nextCursor}`; propios completados/cancelados, orden requested_at/id descendente, sin datos del pasajero. Cursor inválido: 400 invalid_cursor; requiere conductor aprobado |
| Salir de Conductor | `POST /v1/driver/auth/logout` | Desconecta pedidos y revoca la sesión actual; 409 ride_in_progress con viaje activo. Atomicidad con aceptación concurrente sigue pendiente API-03/05 |

Estados de viaje: searching → accepted → arrived → in_progress → completed; salidas canceled/no_drivers según reglas. Esta es la secuencia esperada, no prueba de atomicidad: API-01/API-03 deben cubrir transiciones concurrentes y negativas. Cuentas de conductor: pending/approved/suspended.

## Divergencias y límites detectados

- Las rutas faltantes de Conductor y el historial propio paginado ya están implementados. Recorrido web, alcance y límites: [CONDUCTOR](CONDUCTOR.md). No equivalen a ensayo nativo ni habilitación operativa.
- Las respuestas de location en primer/segundo plano son distintas intencionalmente; el cliente usa ping/pingBackground separados.
- Tipos no detectan por sí solos rutas inexistentes ni divergencias de JSON. El inventario y los smoke son una base; la suite de contratos/concurrencia sigue pendiente QA-01.
- Pagos, contador de viajes/calificación, consumo OTP y despacho concurrente requieren revisión adicional; dos recorridos exitosos no los certifican.
- Cotización: el cliente de pasajero ya acepta `pickupEtaMin: null` (UX-H13), pero el servidor siempre devuelve un tiempo estimado aunque no haya conductores reales cerca. Ajustarlo en API/INT-02.
