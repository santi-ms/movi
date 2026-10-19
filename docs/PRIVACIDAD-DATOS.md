# Inventario técnico de borrado y retención

18/10/2026, Codex, R-019. Describe el backend local y límites reales; no es un texto legal listo para publicar. El titular, finalidades/plazos de retención y tratamiento de respaldos requieren LEG-01. No modifica los textos de la app ni APPLE-REVIEW/IOS de Claude.

| Datos | Comportamiento actual |
| --- | --- |
| Perfil de pasajero y sesiones | DELETE pasajero elimina fila users y todas sus sessions por cascada; no solo el token actual |
| Lugares guardados | Cascada al borrar pasajero; se comprueba por HTTP/DB |
| Cotizaciones y espera de cobertura | Eliminadas al borrar pasajero por user_id; espera también por teléfono verificado asociado |
| Notas y mensajes de sus viajes | Al borrar pasajero se limpia note y el chat asociado; al borrar conductor también se elimina el chat asociado. El otro participante pierde ese chat; operación debe definir si necesita conservación con otra base y controles antes de operar |
| Perfil/vehículo/ubicación de conductor | DELETE conductor elimina drivers, driver_accounts y driver_sessions; no queda GPS accesible por ese token |
| Histórico e importes de viaje | Se conservan; FK de identidad queda NULL cuando se elimina su modo. Coordenadas, títulos, direcciones, ruta, horarios, calificación/comentarios y datos financieros siguen siendo datos potencialmente personales: no afirmar anonimización total |
| OTP | El flujo de borrado de cuenta no borra otp_codes. Vencimiento de código no equivale a eliminación de su registro/teléfono; falta tarea/política de purga definida |
| Auditoría operativa | Conserva actor/acción/motivo/fecha, sin API de borrado público; política/retención pendiente |
| Respaldo/restore de Neon, logs de hosting | Sin purga retroactiva ni borrado demostrado en respaldos por esta entrega. Revisar contrato, retención efectiva y proceso de restauración con LEG-01/REL-01 |

Los dos modos son cuentas separadas unidas por teléfono verificado: borrar uno no significa borrar el otro. Esta decisión preserva el contrato existente; la app y las notas de revisión deben decirlo y ofrecer el camino correcto para cada modo. Un borrado conjunto, una exportación y una política de seudonimización irreversible más amplia quedan pendientes de definición e implementación; no se simulan con una casilla ni con un documento.

## Acceso y seguimiento

Cada token conserva su rol y propiedad. Teléfono del pasajero: solo en el viaje activo del conductor asignado. GET de chat cerrado devuelve 409 igual que enviar; una identidad ajena obtiene 404. El DTO no devuelve ubicación en vivo al terminar/cancelar. Los mapas cercanos excluyen conductores offline, sin GPS/presencia recientes, suspendidos y de revisión fuera de demo; no equivalen a un historial público de GPS.

El servidor rechaza guardar ubicaciones con sesión eliminada/revocada. Que la tarea nativa deje de usar GPS requiere la integración de tracking de Claude y ensayo real en iPhone; este documento no lo certifica. En la única app no se solicita ubicación background al pasajero según la implementación documentada por Claude; el backend no acredita por sí solo la conducta de permisos del binario.

También se rechaza location con 409 tracking_inactive al estar offline y sin viaje activo, incluso con token válido. Conectar revalida sesión y guarda GPS/online de forma atómica frente a logout/revisión; los pings no toman el bloqueo global del despacho. El último GPS puede permanecer en la ficha propia hasta borrar conductor, pero no se actualiza offline ni lo publica el mapa de conductores disponibles.

Rutas y búsquedas pueden enviar coordenadas/consultas a proveedores de mapas (Google u OSRM/Photon, según configuración). Por tanto, una afirmación absoluta «ubicación no compartida con terceros» no describe este flujo técnico. Las fichas y notas deben distinguir el propósito operativo y esos proveedores; se avisa a Claude sin modificar sus documentos.

## Seguridad del borrado

No se elimina un modo durante un viaje en curso. El pasajero puede eliminarse antes del inicio, cancelando su pedido; un conductor con viaje asignado debe terminar/cancelar antes. Transacciones con bloqueo del despacho y de las filas involucradas evitan aceptar mientras se elimina la ficha o crear una ficha huérfana al editar perfil durante el borrado. Los ensayos usan HTTP real local con identidades sintéticas en movi_test; no ejecutan borrado contra producción.
