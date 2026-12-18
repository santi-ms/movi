# Backlog ejecutable

Fecha de base: 17/10/2026 (Argentina). Plan: `PLAN.md`.

Estados: pendiente, en curso, bloqueada, verificada. Una tarea verificada debe enlazar evidencia en REGISTRO. Registrar fecha/responsable y archivos al tomarla; una fila pendiente puede tener código parcial.

Autonomía: **A** = técnica, ejecutable con accesos disponibles; **M** = implementación autónoma, cierre depende de acceso/decisión/prueba física; **H** = decisión o acto humano. Una dependencia humana bloquea solo su cierre, no todo el proyecto.

## Cola priorizada

| ID | Entrega y criterio de cierre | Depende de | Autonomía | Estado / responsable |
| --- | --- | --- | --- | --- |
| DOC-01 | Documentación compartida, plan, estado, calidad y coordinación; enlaces y consistencia revisados | — | A | Verificada, Codex; REGISTRO R-002 |
| BASE-01 | Revisar diff heredado e inventariar rutas/contratos; guardar cambios tras verificarlos, sin mezclar trabajo ajeno | DOC-01 | A | Verificada, Codex 18/10/2026; REGISTRO R-003 |
| BASE-02 | Diagnosticar lint sin salida; comandos reproducibles para API y ambas apps con resultado y versión | BASE-01 | A | Verificada, Codex 18/10/2026; REGISTRO R-003 |
| BASE-03 | Documentar endpoints/errores/estados a partir del código; detectar divergencias entre clientes y servidor | BASE-01 | A | Verificada, Codex 18/10/2026; REGISTRO R-003 |
| ENT-01 | Separar demo/pruebas/operación; guardas contra OTP/simulación/autoaprobación accidentales y acceso al demo definido | BASE-01 | A | Verificada, Codex 18/10/2026; REGISTRO R-003 |
| ENT-02 | Base/rama de pruebas identificada; fixtures y limpieza acotada; scripts rechazan destinos operativos por defecto | ENT-01 | A | Verificada, Codex 18/10/2026; REGISTRO R-003 |
| ENT-03 | URL efectiva y configuración validada en ambas apps; build de tienda no cae a localhost; ejemplos sin secretos | ENT-01 | A | Verificada, Codex 18/10/2026; REGISTRO R-003 |
| CON-01 | Bienvenida e ingreso OTP de conductor con sesión, reenvío, errores, logout y navegación real | BASE-03, ENT-02 | A | En curso; implementación y recorrido web R-004; negativos/reenvío exhaustivos con API-02 |
| CON-02 | Registro de persona/vehículo, pendiente/suspendido y acceso según estado; borradores recuperables | CON-01 | A | En curso; registro/borrador/estados verificados web R-004; revisión documental en OPS-02 |
| CON-03 | Conexión, ofertas y retiro; permisos/GPS ausente, expiración/rechazo y cancelación con recuperación | CON-02 | A | En curso; smoke ampliado y recuperación de viaje web R-004; matriz GPS/permisos/concurrencia pendiente |
| CON-04 | PIN, chat/contacto y finalización; rutas existentes y restricciones de estado verificadas | CON-03 | A | En curso; PIN negativo/positivo, chat y fin verificados web R-004; llamada/navegación nativas pendientes |
| CON-05 | Cobro, ganancias e historial con detalle/recibo; totales consistentes y vacío/error/cargando | CON-04, API-04 | A | En curso; efectivo/historial/detalle web y paginación API R-004; cierre contable depende API-04 |
| CON-06 | Cuenta, ajustes, soporte, privacidad y eliminación; detener tracking/sesión cuando corresponde | CON-02, API-05 | A | En curso; implementación y QA parcial R-004; auditoría API-05, canales/legales y tracking nativo pendientes |
| CON-07 | Documentos del conductor: subir DNI, licencia, cédula del vehículo y seguro desde la app, almacenamiento cifrado y estado "rechazada" con repostulación | CON-02, OPS-02 | A | Verificada en web/API local, Claude Code 21/10/2026 ([R-065](REGISTRO.md), [DOCUMENTOS-CONDUCTOR](DOCUMENTOS-CONDUCTOR.md)); desplegada en producción el 21/10/2026 (migración 022, [R-067](REGISTRO.md)), sin prueba de cámara/PDF en iPhone ni una subida real en producción |
| QA-OPS-01 | Investigar fallo intermitente de operations si reaparece, conservar diagnóstico sanitizado y corregir causa con prueba | ENT-02 | A | Pendiente, R-048: una corrida compacta exit 1; individual y siguiente lote pasan. No hay causa establecida ni fallo reproducible. |
| API-01 | Transiciones y propiedad/rol probadas en cada acción de pasajero/conductor; errores útiles | BASE-03, ENT-02 | A | Backend verificado en movi_test, R-044/048: matriz vigente de 100 rutas, roles/modo/propiedad/estados y suites dedicadas; validación nativa integral sigue en QA-03. |
| API-02 | OTP de un uso, consumo/intentos atómicos, reenvíos y límites; pruebas concurrentes | API-01 | A | Backend verificado, R-008/011/043/044: OTP y puente atómicos, social concurrente en ambos modos; SMS real y antifraude proveedor sin activar. |
| API-03 | Despacho/aceptación atómicos, expiración/reasignación y pérdida de señal; evitar doble asignación | API-01 | A | Backend verificado, R-015/044: despacho/aceptación/soporte serializados, carga 24 pedidos y 72 aceptaciones sin dobles; capacidad productiva/piloto no certificada. |
| API-04 | Idempotencia de pedido, fin/cobro/calificación; precio/propina coherentes; sin duplicar estadísticas/importes | API-01 | A | Backend verificado con mocks, R-015/039/042/044: pedido/cobro/propina/cierre/ajustes idempotentes, reversas y conciliación; dinero real y reglas comerciales pendientes. |
| API-05 | Datos personales limitados, eliminación/retención documentadas, revocación y tracking verificados | API-01 | A | Backend de borrado/retención verificado local, R-019/044/045; purga apagada, holds/activos conservados, plazos legales y backups pendientes. |
| API-06 | Migraciones contrastadas con esquema aplicado; ensayo aislado, proceso reproducible y recuperación | ENT-02 | A | Verificado en movi_test, R-044: 001–019 desde vacío y datos 008→009, checksum/rollback/concurrencia; producción 001–009 según R-038, nuevas migraciones sin publicar por Codex. |
| QA-01 | Suite API de integración/concurrencia con casos negativos, fixtures aislados y evidencia | API-02, API-03, API-04, API-06 | A | Backend verificado en movi_test, R-044/048: 58 unitarias y 20 suites en lotes; negativos/concurrencia/carga y matriz de 100 rutas. Incidencia aislada no reproducida en QA-OPS-01. No sustituye QA nativo. |
| INT-01 | SMS: adaptador y fallos/timeouts; entrega real/reenvío en números autorizados con proveedor | API-02 | M | Servidor/mocks listos R-043, cuotas y entrega/callback/reintentos de consulta; SMS real pospuesto, requiere proveedor y números autorizados. |
| INT-02 | Mapas/rutas: restricciones de claves, cercanía/cobertura/fallos; precisión contrastada en ciudad elegida | ENT-03 | M | Servidor resiliente/mocks verificados R-043; cuotas/costo/deadline/caché/circuito y restricciones documentadas. Precisión real en ciudad y proveedor comercial pendientes. |
| INT-03 | Mercado Pago: sandbox, autenticidad, monto/moneda/referencia, idempotencia, estados y conciliación | API-04, NEG-02 | M | Servidor simulado verificado R-042: firma/monto/moneda/idempotencia/reversas/conciliación; sandbox real y activación comercial pendientes. |
| INT-04 | Push: tokens/rotación, avisos, enlaces al estado actual, privacidad/deduplicación; bloqueo/background | CON-04, API-03 | M | Servidor simulado verificado R-041: tokens cifrados por modo, outbox/TTL/lease/recibos; Claude 20/10/2026 ([R-053](REGISTRO.md), [PUSH](PUSH.md)): app (registro por modo, permiso al pedir un viaje o conectarse, apertura al tocar el aviso) y entrega del servidor después de responder (`PUSH_DELIVERY_ENABLED`), ambas **apagadas por defecto**; faltan la clave de APNs, el proyecto de Expo y "Push Notifications" en el App ID (pasos de Santino) y probarlo en un iPhone real. |
| OPS-01 | Roles y autenticación de operación; ninguna ruta administrativa pública; auditoría | API-01 | A | API roles/auditoría y prototipo de alta local verificados R-039/044. Panel local 898e37b por Claude; login productivo 4883d41 de Claude está apagado, no habilitado por Codex. |
| OPS-02 | Revisión de conductor/vehículo/documentos privados con motivos; aprobación/suspensión efectiva | OPS-01, NEG-03 | M | API verificada R-039: motivos/rechazo/repostulación/documentos privados mock; custodia productiva y requisitos humanos pendientes. |
| OPS-03 | Búsqueda de viajes/incidentes, acciones permitidas y soporte sin SQL manual, con trazabilidad | OPS-01, API-04 | A | API verificada R-039/044: viajes/timeline/incidentes/notas/acciones auditadas. Panel local por Claude, ver ops/README; publicación/acceso real no se certifican aquí. |
| OPS-04 | Cobertura/tarifas versionadas y conciliación/liquidaciones según reglas confirmadas | OPS-01, INT-03, NEG-01, NEG-02 | M | API configurada/verificada R-039/040/042: tarifas/cobertura versionadas, cálculos/CSV y conciliación. Sin comisión por defecto, sin transferencias ni nuevos precios actuales. |
| UX-01 | Inventario visual/sistema de diseño; lenguaje, jerarquía, espaciado, contraste, iconos y estados | BASE-01 | A | Verificada, Claude Code 18/10/2026; inventario, contraste medido y 16 hallazgos en UX.md; REGISTRO R-005 |
| UX-02 | Pulir pasajero en claro/oscuro: búsqueda, encuentro, espera, viaje, pago e historial; evidencia por estado | UX-01, API-01 | A | En curso, Claude Code 18/10/2026; pulido y evidencia web claro/oscuro/compacto en R-005; cierre con API-01 y capturas nativas (QA-03/UX-04) |
| UX-03 | Pulir el modo conductor con acciones claras y baja carga visual; componentes compartidos con el modo pasajero revisados | UX-01, CON-05, CON-06 | A | En curso, Claude Code 18/10/2026; recorrido web de 24 estados en claro/oscuro/chico y 7 hallazgos corregidos ([UX.md](UX.md), R-012); falta unificar componentes duplicados, textos de Ayuda (NEG-03/LEG-01) y la prueba nativa (UX-04/QA-03) |
| UX-04 | Accesibilidad/contenido: lector, texto grande, foco/teclado, movimiento reducido y errores accionables | UX-02, UX-03 | M | En curso, Claude Code 18/10/2026; texto grande ×1,4 verificado en web y 3 correcciones ([UX.md](UX.md), R-021); auditoría de lector y zonas táctiles en web con correcciones (R-025); faltan VoiceOver real, movimiento reducido en dispositivo, foco/teclado, decisión sobre ×2 y prueba en iPhone |
| QA-02 | Viaje entre dos clientes, reintentos, recuperación tras cierre/red caída; sin dobles asignaciones | CON-05, CON-06, QA-01, ENT-03 | A | API/HTTP y carga aislada verificados R-019/044; clientes web previos en R-017/B-009, panel por Claude. Red móvil/reapertura/GPS entre dos teléfonos pendientes. |
| QA-03 | Builds y dos teléfonos: GPS, bloqueo, navegación externa, push, PIN/chat/cobro; evidencia por escenario | QA-02, INT-04, IOS-01 | M | Pendiente |
| QA-04 | Medir arranque/interacción, memoria, batería, latencia y costo de polling; corregir cuellos medidos | QA-02 | M | Pendiente |
| REL-01 | Logs sin datos sensibles, correlación, alertas y runbook de despliegue/reversión/recuperación ensayado | API-06, QA-01 | A | Logs/telemetría/runbook y ensayo 001–019 listos R-044; alertas remotas, promoción/rollback y restore con RPO/RTO siguen sin ensayarse. |
| APP-01 | Una sola app: el modo conductor entra en `mobile/` (rutas `/driver`, sesiones separadas, ubicación en segundo plano solo al conectarse), se retira `driver/` y queda un único pipeline iOS | UX-01, IOS-01 | A | Verificada en web, Claude Code 18/10/2026; D-010 y [R-007](REGISTRO.md). Sin prueba nativa: ubicación en segundo plano, "Siempre" solo en modo conductor, Apple con dos modos (IOS-04) y ensayo con dos teléfonos (QA-03) |
| AUTH-01 | Ingreso con Google y Apple además del código por SMS (Apple lo exige para publicar, guía 4.8) | API-02, INT-01 | M | En curso, Claude Code 19/10/2026; API, app y pruebas listas en local ([R-036](REGISTRO.md), [LOGIN](LOGIN.md)); 008 aplicada en producción y API desplegada el 19/10/2026; por decisión de Santino la primera beta entra **sin SMS** (cuentas con Google o Apple sin celular, [R-038](REGISTRO.md), migración 009 aplicada y código subido a producción el 19/10/2026); Santino activó "Sign in with Apple" en el App ID y creó el cliente iOS de Google (cargado en la API y en `codemagic.yaml`, 19/10/2026); pantalla de consentimiento de Google en producción desde el 19/10/2026; faltan SMS real (pospuesto) y probar con cuentas reales en un iPhone |
| IOS-01 | Pipeline iOS de la app (un workflow, `ar.movi.app`); firma/IDs comprobados y builds instalables con entorno correcto | BASE-02, ENT-03, CON-06 | M | En curso, Claude Code 18/10/2026; pipeline y configuración verificados localmente (R-006 y R-007, [IOS](IOS.md)); falta la primera build en Codemagic, que requiere acciones de Santino (aceptar contrato de Apple, registrar `ar.movi.app`, crear la app en App Store Connect, conectar el repo) |
| IOS-02 | Beta TestFlight distribuida con instrucciones y registro de errores; smoke nativo completo | IOS-01, QA-02 | M | Pendiente |
| IOS-03 | Piloto reducido con soporte, conductores verificados, métricas y registro de incidentes | IOS-02, QA-03, OPS-02, OPS-03, OPS-04, NEG-01, NEG-03, LEG-01 | H | Pendiente |
| IOS-04 | Fichas/privacidad/capturas/acceso de revisión y requisitos vigentes contrastados con código/datos | IOS-02, UX-04, LEG-01 | M | En curso (preparación), Claude Code 18/10/2026; borrador de notas de revisión, permisos, inventario de datos y riesgos en [APPLE-REVIEW](APPLE-REVIEW.md); falta demo de revisión con pedido sintético (B-010), URLs legales (LEG-01), capturas y prueba nativa |
| WEB-01 | Sitio web con landing animada, botones a las tiendas y páginas de privacidad, términos y soporte con las URLs que piden Apple y Google | LEG-01, NEG-03, dominio (Santino) | M | En curso (prototipo local), Claude Code 18/10/2026 (interfaz) y Codex (contenido, Vercel y legales); [site/README.md](../site/README.md), R-029 y R-033 (ciudad 3D con three.js; vista previa protegida en Vercel, proyecto `movi-site`); dominio `moviapp.ar` registrado el 19/10/2026 en NIC.ar (vence 19/10/2027, delegado a Vercel con https, protegido con login); faltan textos legales aprobados y la aprobación de Santino para publicar |
| REL-03 | Errores de la app: reporte propio a la API sin datos personales, vista en el panel de operación y cuelgues nativos por App Store Connect | REL-01 | A | Verificada en API local y contrato, Claude Code 21/10/2026 ([R-066](REGISTRO.md), [ERRORES](ERRORES.md)); desplegada en producción el 21/10/2026 (migración 023, [R-067](REGISTRO.md)), sin un error real provocado en iPhone |
| REL-02 | Candidato de lanzamiento con puertas del PLAN cerradas, sin defectos críticos/altos y decisión registrada | IOS-03, IOS-04, REL-01, INT-01, INT-02, INT-03, QA-04 | M | Pendiente |
| AND-01 | Pipeline/build Android de la app, firma/IDs/permisos y entorno correcto | REL-02 | M | Pendiente |
| AND-02 | QA Android de GPS, batería, mapas, push, pagos, teclado y accesibilidad en dispositivos | AND-01 | M | Pendiente |
| AND-03 | Preparación/distribución Play Store según requisitos vigentes y decisión del titular | AND-02, LEG-01 | M | Pendiente |

## Decisiones y aportes humanos pendientes

Tabla única consolidada al cierre R-049. Las opciones elegidas son límites conservadores del trabajo técnico, no aprobaciones comerciales/legales. No bloquean más tareas independientes.

| ID | Decisión | Opción elegida para avanzar | Alternativas / aporte pendiente |
| --- | --- | --- | --- |
| NEG-01 | Lanzamiento, zonas/categorías y cancelación | Conservar precios/cobertura existentes; versiones futuras, cargo de cancelación cero | Activar otras ciudades/categorías o cargos solo tras decisión comercial; no declarar servicio lanzado por seeds |
| NEG-02 | Comisión, beneficiario, comprobantes y transferencias | Sin comisión por defecto ni dinero real; 100% propinas conductor; cálculo semanal configurable | Regla comercial expresa y tratamiento fiscal/devoluciones aprobados antes de operar |
| NEG-03 | Verificación conductor/vehículo y soporte | Registro sujeto a revisión, documentos solo mock, sin aprobar personas reales | Proceso profesional con requisitos/documentos y responsables confirmados |
| LEG-01 | Responsable/contacto/bases/plazos y textos legales | Borradores conservan PENDIENTE, no publicación ni aprobación | Validación legal del titular y política ajustada a build/proveedores reales |
| ACC-01 | Servicios externos, cuentas y publicación | Mocks en movi_test; sin nuevos recursos, secretos ni activación externa | Contratar/configurar solo destinos/identidades autorizados; demo sigue pausado |
| DEV-01 | Ensayo nativo/piloto | Solo evidencia parcial de ingreso TestFlight de Claude; no certificar viaje/GPS/push integral | Dos teléfonos, conductores reales verificados y guion completo documentado |
| C-OPS-01 | Identidad de operación | Codex dejó prototipo test con allowlist exacta y flag apagado; no habilita producción | Claude entregó 4883d41/R-046, apagado; pasos pendientes en OPERADORES-ALTA, sin token real ni habilitación |
| C-DOC-01 | Custodia documental | **Neon cifrado con clave derivada de `SECRET_KEY` (decidido por Santino el 21/10/2026, R-065)**; URL 60 s y roles, 10×5 MiB | Recomendado evaluar S3 privado São Paulo, análisis/retención/accesos antes de contratar |
| C-SOP-01 | Cancelar ya iniciado | OPS_ALLOW_IN_PROGRESS_CANCEL=false; nunca auto cobrar/completar para resolver soporte | Permitir cancelación administrativa solo con protocolo de seguridad/financiero confirmado |
| C-LIQ-01 | Base de comisión/saldo | Regla expresa en bps sobre tarifa confirmada, tip sin comisión; saldo MP menos comisión, sin deuda exigible | Comisión sobre declarado u otra base requiere decisión y nuevas pruebas |
| C-TAR-01 | Cancelación y nuevos precios | Cargo cero y precios iniciales exactos, copia inmutable por pedido | Cargo fijo/proporcional y variaciones futuras solo con política comercial aprobada |
| C-PUSH-01 | Ejecución y entrega | Sin scheduler/proveedor seleccionado automáticamente; interfaz y mocks | Elegir scheduler/cola autenticados, credenciales nativas y QA antes de activar |
| C-PUSH-02 | Garantía de notificación | Al menos una vez; deliveryId estable para deduplicación cliente, expiración y revalidación | No prometer entrega exacta o recepción en teléfono; omitir reintentos perdería avisos |
| C-PAY-01 | Reversas y cierres | Reversa entera excluye cobrado/comisión nuevos; cierre histórico intacto y ajuste revisado | Automatización de ajuste solo con política validada, sin mover dinero por este cálculo |
| C-PAY-02 | Reembolso parcial | partial_refund_review, no contabilizarlo como pago completo | Definir prorrateo tarifa/propina/comisión con conciliación y pruebas |
| C-MAP-01 | Proveedor y términos de mapas | **Google decidido por Santino el 21/10/2026 ([MAPAS-GOOGLE](MAPAS-GOOGLE.md))**: Google sin caché adicional; públicos OSRM/Photon apagados en producción salvo opt-in | Proveedor contratado compatible con mapa del cliente y persistencia/atribución; precisión real pendiente |
| C-MAP-02 | Costo por consulta | NULL si desconocido, GOOGLE_QUERY_MICROUSD opcional de presupuesto | Ingresar costo por SKU contratado y contrastar factura/tiers, no inventar costo cero |
| C-SMS-01 | Antifraude y reintento | 8/h 12/día teléfono, 20/h 50/día IP, 100/día global; no repetir POST ambiguo, polling sí reintenta | Proveedor Verify/antifraude y cuotas ajustadas a uso autorizado, SMS real pospuesto |
| C-RET-01 | Retención/purga | Apagada; propuesta configurable 1/7/1/30 días, activos/holds/incidentes/quotes usadas preservados | Validar plazos/base legal y backups antes de habilitarla |
| C-CORS-01 | Origen del panel | Lista exacta CORS_ORIGINS, ningún origen web productivo por defecto | Agregar solo dominio autorizado tras definir publicación del panel |
| C-CAP-01 | Escala/alertas | Conservar locks seguros, carga pequeña medida; alertas solo propuesta | Carga representativa, locks por zona/cola, canal/responsable y restore aprobado antes de prometer SLA |
| C-LEG-01 | Publicación de datos/legales | PENDIENTE visibles, sin inventar identidad/contacto ni ausencia de datos | Revisión legal y App Privacy sobre servicios y build realmente habilitados |
| C-STORE-01 | Categoría/edad y ficha | Viajes propuesta, edad sin asignar hasta cuestionario de Apple | Confirmar edad comercial y respuestas reales; no inventar clasificación ni habilitación de menores |
| C-ROAD-01 | Posición del auto/proveedor de calles | Ajuste solo visual ≤60 m, fallback crudo; provider none productivo, OSRM mock/local con cupo y deadline | Evaluar OSRM propio/contratado con clave o Google Roads específico y QA real; no garantizar calle si proveedor no devuelve resultado confiable |

## Próxima sesión

Codex, 20/10/2026: cierre R-049 de bloques 1–8; se reservan R-047 para bloque 9 (ajuste visual a calle, api/ y contrato) y R-048 para bloque 10 (driver_id/motivo approved del panel). Se preserva la implementación de Claude para login operativo: no mezclar sus archivos de auth/config/tests/env. Sin producción ni push.

Codex, 19/10/2026, B-028: R-039–R-046 reservados inicialmente (cierre luego reasignado R-049 por colisión con el nuevo R-046 de Claude), uno por bloque 1–8 de ENCARGO-CODEX. Únicamente api/ y documentación propia; movi_test con proveedores simulados. Demo B-026 pausado por Santino; sin producción, recursos nuevos, push, archivos de app/sitio/pipeline ni secretos nuevos en disco. Se ejecuta en orden; decisiones conservadoras configurables en la tabla de aportes pendientes.

Codex, 19/10/2026: R-037 reservado para B-026 (primera beta aislada y después revisión social/inventario). Alcance api/, despliegue demo aprobado y documentación; sin mobile/, pipeline, SMS real, Mercado Pago ni legales. BETA-DESTINO.md concreta nombres/regiones/DB y preflight. Solicitadas aprobaciones separadas de Vercel y Neon, todavía sin respuesta; no crear recursos hasta recibirlas. Puntos 2–4 pendientes después del demo, siguiendo el orden solicitado. Sin push a main ni cambios productivos.

Codex, 18/10/2026: R-028 reservado para B-010 (pedido de revisión demo y pruebas; R-025 corresponde a la accesibilidad concurrente de Claude); R-026 reservado para B-016 (capas de bienvenida); R-027 reservado para propuesta B-017. Alcance api/, design/ y documentación; no mobile/, sitio implementado, push ni despliegue. Se preservan los archivos de Claude, incluido site/ nuevo.

Codex, cierre backend R-028: B-010 verificado en API/movi_test (cuatro grupos), commit 8b7a462; entrega a cliente/nativo/destino demo pendientes. API-01/03/04/05/06 y QA-01/02: regresión consistency 12 + privacy HTTP 7 pasa; auditoría 007 con 8 columnas/5 índices/4 cascadas y esquema vacío pasa. OPS-01 amplía deshabilitación/expiración/cambio de rol sin habilitar operadores reales. REL-01 conserva pendientes restore/alertas remotos; no se cierra por una prueba de migración. Sin push ni despliegue. R-026 entrega B-016 verificada como arte: once capas/alpha/preview claro-oscuro y catálogo, falta integración/movimiento por Claude. R-027 continúa propuesta, sin implementar sitio.

Continuar la etapa de consistencia/seguridad: API-01 a API-06 y QA-01. La entrega de implementación de Conductor está documentada en R-004 y CONDUCTOR.md; sus criterios pendientes se cierran con esas dependencias y la matriz nativa, sin volver a crear las pantallas. No hay archivos reservados/en edición al cerrar la entrega.

## Plantilla de tarea activa

Codex, cierre R-027: propuesta B-017 verificada como documentos, no como sitio/legales publicados; estructura y tres borradores con enlaces revisados en SITIO-PROPUESTA.md. LEG-01 sigue pendiente de titular/contacto/retención/revisión jurídica. B-016 arte en e612dfa y B-010 API en 8b7a462, con integración/nativo por Claude pendientes. Liberados api/ y design/ al cierre; no se reservó site/ ni se hizo push/despliegue.

Codex, cierre de coordinación: propuesta guardada en c94ff98; B-021 es el aviso de arte (B-019 queda para el sitio de Claude), B-022 responde su consulta de contenido sin implementar ni desplegar. 19 enlaces locales revisados; IDs del buzón comprobados al cerrar. Sin tareas propias ejecutándose ni servidores propios persistentes.

```text
ID / título / responsable / fecha / entorno:
Estado / archivos o contratos en edición:
Criterio de cierre:
Evidencia / comandos / resultado:
Bloqueo puntual / próximo paso:
```

## Etapa cerrada — consolidación y entornos

Codex, 18/10/2026. Código y configuración guardados, pruebas documentadas, producción y preview verificados en São Paulo. Próxima etapa: completar MOVI Conductor (CON-01 a CON-06). No hay tareas en edición al cerrar esta entrega.

## Entrega de implementación — Conductor

Codex, 18/10/2026. Pantallas faltantes implementadas y circuito web con cuentas sintéticas comprobado; 20 pruebas automáticas, smoke ampliado y lint/typecheck. R-004 y CONDUCTOR.md distinguen evidencia de pendientes. Los estados CON permanecen en curso cuando su criterio completo requiere auditoría o dispositivos. La próxima entrega autónoma es seguridad y consistencia de API.

18/10/2026, Codex (R-014): QA-01 recupera fixtures abortadas por 429, limpieza 0066/0067 ejecutada; CON-04 corrige singular de PIN. Se continúa API-03/04, OPS-01 y REL-01 en api/ y documentación; sin tocar archivos reservados de Claude. R-015/R-016 reservados para esta entrega.

Codex, cierre de tareas R-015/R-016 (18/10/2026): smoke conductor e inventario 56 rutas verificados. API-03/04 y QA-01 mantienen pendientes matriz ampliada/cliente real; OPS-01 espera identidad operativa/habilitación; REL-01 espera ensayo remoto y alertas. Demo: plan/variables listos, despliegue y cambios de producción expresamente pendientes de aprobación. No hay tarea reservada fuera de api/ al cierre.
Evidencia R-014–016 guardada localmente en 47f3db7, sin push; snapshot de API disponible para QA de Claude.

Codex, 18/10/2026: R-020 reservado para B-006/B-008, arte en design/ y catálogo; R-019 reservado para API-01/05/06 y QA cliente-servidor. Alcance: design/, api/, scripts propios y documentación; no mobile/ ni despliegues.

Codex, R-020 (18/10/2026): B-006/B-008 entregados en design/ASSETS.md; integración por Claude y capturas nativas de tienda siguen pendientes. R-019 continúa reservado a API-01/05/06. Se mantiene el plan de demo sin despliegue.

Codex, cierre R-019 (18/10/2026): contrato API.md/PRIVACIDAD-DATOS.md y comandos MIGRACIONES.md listos. Se mantiene API-01/05/06 y QA-02 en curso por matriz completa, política/retención y dispositivo/restore pendientes. Preparación técnica del demo completa como plan; generador de pasajeros de revisión no implementado ni activado. Sin push ni cambios de producción.

R-019, Codex: evidencia guardada en e8d7e59 y hash entregado en B-013/B-014/B-015. Liberados archivos propios al cierre; Claude continúa adaptación y QA del snapshot. Demo solo plan, pendiente de aprobación; no ejecutar despliegue.

Codex, R-039 verificada como backend local (bloque 1): operación con auditoría/roles/cursor, documentos simulados, soporte/incidentes/métricas y cálculos cerrados/ajustes/CSV; 47 unitarias y suites existentes verdes. API-OPERACION.md y B-029 para Claude. OPS-01/02/03/04 no se consideran operación productiva habilitada: identidad humana/custodia/negocio/panel/nativo siguen pendientes. R-040 inicia tarifas/cobertura, sin cambiar precios actuales.

### Codex R-040 — NEG-01 / bloque 2 verificado

Tarifas/cobertura, auditoría y copia inmutable implementadas. Conservadora C-TAR-01: cancelación configurable en gracia pero cargo cero; alternativas futuras cobro fijo o proporcional requieren decisión comercial, contrato y pruebas adicionales. R-039 está en 10e2e86; siguiente R-041 push.

### Codex R-041 — INT-04 servidor

Backend/mocks verificados; integración móvil y activación externa pendientes. Decisión conservadora C-PUSH-01: workers sin scheduler ni proveedor seleccionado automáticamente; opción futura scheduler autenticado o cola gestionada, tras QA y aprobación. C-PUSH-02: al menos una vez con deliveryId, porque Expo no garantiza exactamente una vez; alternativa omitir reintentos perdería avisos. R-040 guardado 3f9fcb5.

### Codex R-042 — INT-03 simulado

C-PAY-01 conservadora: reversas totales excluyen cobrado/comisión en cálculos nuevos; no reescribir cierres, exigir ajuste revisado. Alternativas automáticas esperan validación comercial/legal. C-PAY-02: reembolso parcial bloqueado con partial_refund_review; falta decidir reparto de tarifa/propina/comisión. Sandbox real y conciliación contra extracto externo pendientes de credenciales/recurso autorizado. R-041 en ef886c2.

### Codex R-043 — INT-01/02 backend simulado

C-MAP-01 conservadora: Google sin caché nueva, servidores públicos apagados en producción salvo ALLOW_PUBLIC_MAP_FALLBACK; alternativa proveedor contratado compatible con mapa nativo, revisar políticas de persistencia de rutas. C-MAP-02 costo no configurado NULL, alternativa precio contratado por SKU; no inventar cero. C-SMS-01 límites conservadores configurables y ningún reintento automático de envío ambiguo; alternativas Verify/proveedor anti fraude requieren decisión y sandbox real. Polling sí reintenta. R-042 en 3c1fd37.

### Codex R-044 — QA-01/02, API-01–06 y REL-01

Hardening, matriz, migraciones pobladas/vacías, retención conservadora y carga pequeña verificados. C-RET-01 elegida: purga apagada, vista previa disponible, plazos técnicos 1/7/1/30 días configurables, conservación si activo/hold/incidente abierto; alternativas tras validación legal. C-CORS-01 elegida: orígenes explícitos y ninguno en producción por defecto; agregar solo dominio de panel autorizado cuando exista. C-CAP-01 mantener locks seguros; optimización por zona/cola requiere carga representativa y comparación de invariantes, no prometer escala Uber por este ensayo. Alertas son propuesta con umbrales, falta canal/responsable y restore aprobado. R-043 en bf11c5c.

### Codex R-045 — LEG-01 / IOS-04 redacción

Borradores y ficha entregados, sin aprobación/publicación. C-LEG-01 conservadora: mantener todos los PENDIENTE, no inventar responsable/correo/plazos legales ni prometer ausencia de datos; alternativa revisión legal que confirme alcance/categorías/proveedores y habilite publicación. C-STORE-01: categoría propuesta Viajes, edad sin asignar hasta cuestionario; no confundir clasificación automática de Apple con edad comercial permitida. R-044 en de9bb67.

Codex R-047: bloque 9 implementado con 58 unitarias/tsc y HTTP roads en movi_test; sin tocar GPS crudo/producción. Sigue bloque 10, R-048. Cierre original 1–8 en fe50912/R-049.

### Codex R-048 — bloque 10, contrato del panel

Implementación y HTTP verificados en movi_test: driver_id nullable en listado/detalle, approved compatible y separación de IDs en liquidación. 58 unitarias y typecheck; operations/panel-contract/matrix verdes (100 rutas, 82 protegidas). Prueba visual pendiente: Computer Use devuelve ERR_CONNECTION_TIMED_OUT al servidor local; no confundir HTTP con UI. Servidores propios cerrados y fixtures del intento eliminadas. No hay tarea de código reservada; Claude puede verificar su panel con el snapshot del commit R-048, sin pedir identificadores a mano cuando hay perfil. Ocho bloques originales cerrados; añadidos 9 y 10 implementados, con límite visual registrado. No producción ni push.
