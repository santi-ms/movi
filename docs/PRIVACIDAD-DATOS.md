# Inventario técnico de borrado y retención

Actualización 19/10/2026, Codex, R-045 (base histórica R-019). Describe el backend local y límites reales; no es un texto legal listo para publicar. El titular, finalidades/plazos de retención y tratamiento de respaldos requieren LEG-01. APPLE-REVIEW se actualiza en el alcance documental expresamente autorizado por B-028; no se modifican app/IOS/UX.

| Datos | Comportamiento actual |
| --- | --- |
| Perfil de pasajero y sesiones | DELETE pasajero elimina fila users y todas sus sessions por cascada; no solo el token actual |
| Lugares guardados | Cascada al borrar pasajero; se comprueba por HTTP/DB |
| Cotizaciones y espera de cobertura | Eliminadas al borrar pasajero por user_id; espera también por teléfono verificado asociado |
| Notas y mensajes de sus viajes | Al borrar pasajero se limpia note y el chat asociado; al borrar conductor también se elimina el chat asociado. El otro participante pierde ese chat; operación debe definir si necesita conservación con otra base y controles antes de operar |
| Perfil/vehículo/ubicación de conductor | DELETE conductor elimina drivers, driver_accounts y driver_sessions; no queda GPS accesible por ese token |
| Histórico e importes de viaje | Se conservan; FK de identidad queda NULL cuando se elimina su modo. Coordenadas, títulos, direcciones, ruta, horarios, calificación/comentarios y datos financieros siguen siendo datos potencialmente personales: no afirmar anonimización total |
| OTP | El flujo de borrado de cuenta no borra otp_codes. Vencimiento de código no equivale a eliminación de su registro/teléfono; R-044 prepara purga configurable, apagada por defecto: propuesta 1 día tras vencimiento; no ejecutada en producción |
| Auditoría operativa | Conserva actor/acción/motivo/fecha, sin API de borrado público; política/retención pendiente |
| Respaldo/restore de Neon, logs de hosting | Sin purga retroactiva ni borrado demostrado en respaldos por esta entrega. Revisar contrato, retención efectiva y proceso de restauración con LEG-01/REL-01 |

Los dos modos mantienen cuentas y sesiones separadas; pueden compartir identidad verificada de Google/Apple sin tener celular o un teléfono verificado: borrar uno no significa borrar el otro. Esta decisión preserva el contrato existente; la app y las notas de revisión deben decirlo y ofrecer el camino correcto para cada modo. Un borrado conjunto, una exportación y una política de seudonimización irreversible más amplia quedan pendientes de definición e implementación; no se simulan con una casilla ni con un documento.

## Acceso y seguimiento

Cada token conserva su rol y propiedad. Teléfono del pasajero: solo en el viaje activo del conductor asignado. GET de chat cerrado devuelve 409 igual que enviar; una identidad ajena obtiene 404. El DTO no devuelve ubicación en vivo al terminar/cancelar. Los mapas cercanos excluyen conductores offline, sin GPS/presencia recientes, suspendidos y de revisión fuera de demo; no equivalen a un historial público de GPS.

El servidor rechaza guardar ubicaciones con sesión eliminada/revocada. Que la tarea nativa deje de usar GPS requiere la integración de tracking de Claude y ensayo real en iPhone; este documento no lo certifica. En la única app no se solicita ubicación background al pasajero según la implementación documentada por Claude; el backend no acredita por sí solo la conducta de permisos del binario.

También se rechaza location con 409 tracking_inactive al estar offline y sin viaje activo, incluso con token válido. Conectar revalida sesión y guarda GPS/online de forma atómica frente a logout/revisión; los pings no toman el bloqueo global del despacho. El último GPS puede permanecer en la ficha propia hasta borrar conductor, pero no se actualiza offline ni lo publica el mapa de conductores disponibles.

Rutas y búsquedas pueden enviar coordenadas/consultas a proveedores de mapas (Google u OSRM/Photon, según configuración). Por tanto, una afirmación absoluta «ubicación no compartida con terceros» no describe este flujo técnico. Las fichas y notas deben distinguir el propósito operativo y esos proveedores; se avisa a Claude sin modificar sus documentos.

## Seguridad del borrado

No se elimina un modo durante un viaje en curso. El pasajero puede eliminarse antes del inicio, cancelando su pedido; un conductor con viaje asignado debe terminar/cancelar antes. Transacciones con bloqueo del despacho y de las filas involucradas evitan aceptar mientras se elimina la ficha o crear una ficha huérfana al editar perfil durante el borrado. Los ensayos usan HTTP real local con identidades sintéticas en movi_test; no ejecutan borrado contra producción.

## Inventario ampliado R-045: real desplegado frente a backend local

La primera beta usa Google/Apple y 001–009 según R-038 y las notas de Claude; SMS no activado, demo separado en pausa. 010–019 se ensayaron solo en movi_test: no describir push, custodia documental, liquidaciones ni purga como servicios públicos habilitados. Las respuestas App Privacy deben corresponder a la build y los servicios efectivamente accesibles en el envío.

| Categoría | Datos/finalidad | Vínculo, acceso y borrado |
| --- | --- | --- |
| Identidad social (009) | Proveedor Google/Apple, subject estable, correo solo si el proveedor acredita verificación, fecha; verificar identidad y enlazar cada modo | Personal y vinculado a cuenta, no identificador publicitario. IdP verifica firma/audiencia/emisor/expiración; no guardar idToken bruto. Correo Apple puede ser relay. Borrar un modo conserva identidad para el otro; al borrar último modo se elimina identidad. No unir cuentas solo por coincidencia de email |
| Correo de perfil | Nombre/correo recibido social y campos editables por pasajero | Email de perfil editable no equivale a nuevo email verificado; no usarlo por sí solo como privilegio operativo |
| Teléfono opcional/contacto | users.phone/driver_accounts.phone son opcionales; drivers.phone puede ser contacto no verificado para revisión del conductor | Contacto no prueba identidad, titularidad ni SMS completado. Reviewer/admin ven contacto para revisar, viewer enmascarado. Viaje solo expone datos necesarios a participantes autorizados. El puente entre modos sigue requiriendo teléfono verificado reciente |
| Tokens push/dispositivo (015–016 local) | UUID de instalación, token Expo cifrado, hash, modo/sesión; notificaciones de servicio | Datos personales vinculados al dispositivo/cuenta; no tracking ni marketing implementados. Dos registros si usa ambos modos. Logout/borrado elimina tokens/outbox por FK; token inválido se inhabilita. Outbox solo kind/rideId/eventId, texto sin nombre/teléfono/chat. Expo/APNs/FCM recibirían token y payload al activarse |
| Documentación privada (010–013 local) | Archivo de identidad/licencia/vehículo/seguro, MIME/tamaño/digest/clave, motivo de acceso | Contenido potencialmente delicado, no inventario de biometría procesada. Mock en RAM 10 min, 50 MiB global, hasta 10×5 MiB por cuenta, no archivo público ni almacenamiento externo. URL 60 s ligada a sesión reviewer/admin y auditoría; al borrar conductor desaparece metadato y se limpia RAM. No custodia productiva ni análisis antivirus/rostro implementados |
| Liquidación (010–013 local) | Viajes/importes, regla/coeficiente de comisión, período, snapshot/checksum, ajustes/motivos y CSV | Información económica vinculada a conductor; solo admin. No CBU/tarjeta/cuenta bancaria guardada por esta función, no transferencias. Borrado conductor deja driver_id NULL y conserva snapshot; rideId/horarios/importes pueden permitir vínculo indirecto, no anonimización total. Política de conservación financiera pendiente |
| Pagos (017 local) | ID del proveedor, referencia del viaje, importe/moneda/estado/fecha y evento deduplicado; conciliación | No PAN/CVV ni datos completos de tarjeta. Constancia histórica conservada al revertir, paid_amount pasa cero; cierre no se reescribe. MP real/sandbox pendiente; web checkout/SDKs propios del proveedor deberán declararse si se habilitan |
| Cuenta de Mercado Pago del conductor (021) | Identificador de la cuenta y los tokens de acceso y renovación, **cifrados** (AES-GCM) | Solo para cobrar los viajes pagados con Mercado Pago; se borran al desconectar o al eliminar la cuenta; la app nunca los recibe. Mercado Pago recibe el importe y el viaje de referencia |
| Bloqueos entre usuarios (020) | Par pasajero–conductor, quién bloqueó, viaje de origen y fecha; sin texto libre | Dato vinculado a las dos cuentas, visible solo para quien bloqueó (nombre de pila y vehículo del conductor; solo el nombre de pila del pasajero). La otra persona no ve el bloqueo. Se borra en cascada al eliminar la cuenta de cualquiera de los dos; el viaje de origen pasa a nulo si se borra. Operación hoy no tiene pantalla para verlos |
| Operación/incidentes | Identidad y rol de operador, sesiones, auditoría, eventos, reportes/notas/asignaciones | Acceso por roles, revelación de contacto auditada con motivo; notas libres podrían contener datos personales, limitar a lo necesario. Alta operativa social es prototipo test apagado. No incluir números/códigos personales en razones ni archivos de evidencia |
| Cuotas/proveedores (018 local) | HMAC de IP/cuenta/teléfono/token según control, ventana y contador; agregado proveedor/día/intentos/fallos/costo presupuestado | Seudonimización, no anonimización garantizada; HMAC secreto no se comparte. IP cruda no va al contador, infraestructura puede registrar IP según contrato. Ventana vencida +1 día se puede purgar; costo NULL no es costo cero. Sin tracking publicitario |
| Entrega SMS (018 local) | SID/estado/consultas, vinculado a OTP | No código en claro en delivery. Proveedor recibiría número/plantilla. Estados se eliminan por cascada al purgar OTP; mensajes/códigos no se agregan a logs de aplicación |

## Retención propuesta, sin activación productiva

RETENTION_ENABLED=false. Vista previa y job idempotente se ensayaron exclusivamente en movi_test. Propuesta configurable: OTP vencido +1 día; sesiones vencidas/revocadas +7 días si no intervienen en viaje activo; cotización vencida +1 día solo si jamás fue usada; chat cerrado +30 días sin hold ni incidente sin resolver; cuotas tras ventana +1 día. Quotes ya usadas se conservan para idempotencia; purga no reescribe su snapshot ni viajes. No hay plazo legal aprobado para auditoría, documentación productiva futura, cierres, pagos, histórico de recorridos, consultas de soporte ni backups. No afirmar purga en producción ni borrado de copias de Vercel/Neon o de proveedores externos.

Los plazos técnicos son propuesta, no reemplazan obligaciones o derechos. La revisión legal debe decidir base/finalidad, necesidad, responsable, encargados, acceso/exportación, conservación/reclamos y cómo atender solicitudes sobre registros con vínculo indirecto. Ver borradores en legales/ y decisiones centralizadas en TAREAS. Fuentes para revisión: [AAIP, derechos](https://www.argentina.gob.ar/aaip/datospersonales/derechos), [Apple, App Privacy](https://developer.apple.com/app-store/app-privacy-details/). No se aprueba ninguna política con esta entrega.
