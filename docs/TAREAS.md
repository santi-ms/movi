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
| API-01 | Transiciones y propiedad/rol probadas en cada acción de pasajero/conductor; errores útiles | BASE-03, ENT-02 | A | En curso, Codex 18/10/2026, R-019: roles/propiedad/estados/GPS por HTTP y borrados concurrentes; falta completar matriz de todas las rutas y ensayo nativo |
| API-02 | OTP de un uso, consumo/intentos atómicos, reenvíos y límites; pruebas concurrentes | API-01 | A | En curso, Codex; OTP R-008 y sesiones entre modos R-011 probados en movi_test; integración mobile a cargo de Claude |
| API-03 | Despacho/aceptación atómicos, expiración/reasignación y pérdida de señal; evitar doble asignación | API-01 | A | En curso, Codex 18/10/2026; implementación y concurrencia R-015: ofertas/empate/aceptación/reasignación/señal/cancelación/logout en movi_test; falta matriz ampliada/carga y QA entre clientes |
| API-04 | Idempotencia de pedido, fin/cobro/calificación; precio/propina coherentes; sin duplicar estadísticas/importes | API-01 | A | En curso, Codex 18/10/2026; R-015: pedido/fin/efectivo/calificación/propina tardía/checkout y webhook mock idempotentes; INT-03 real y actualización visual de earnings por Claude pendientes |
| API-05 | Datos personales limitados, eliminación/retención documentadas, revocación y tracking verificados | API-01 | A | En curso, Codex R-019: borrado seguro por modo, revocación, bloqueo GPS offline y chat cerrado probados por HTTP; PRIVACIDAD-DATOS.md distingue retención real/pendiente; política legal, borrado conjunto y tracking nativo pendientes |
| API-06 | Migraciones contrastadas con esquema aplicado; ensayo aislado, proceso reproducible y recuperación | ENT-02 | A | En curso, Codex R-019: esquema movi_test contrastado, creación vacía/reaplicación concurrente/checksum/rollback SQL probados; seis históricos sin checksum conservados, restauración Neon y baseline histórico pendientes |
| QA-01 | Suite API de integración/concurrencia con casos negativos, fixtures aislados y evidencia | API-02, API-03, API-04, API-06 | A | En curso, Codex 18/10/2026; R-015: 12 escenarios de consistencia concurrente, 24 unitarias y fixtures limpiadas; R-008/R-011 conservan evidencia OTP/sesiones |
| INT-01 | SMS: adaptador y fallos/timeouts; entrega real/reenvío en números autorizados con proveedor | API-02 | M | En curso, Codex; adaptador/mocks R-009 y revisión privada demo R-011 listos; decisión/activación de Santino y entrega real pendientes |
| INT-02 | Mapas/rutas: restricciones de claves, cercanía/cobertura/fallos; precisión contrastada en ciudad elegida | ENT-03 | M | Pendiente |
| INT-03 | Mercado Pago: sandbox, autenticidad, monto/moneda/referencia, idempotencia, estados y conciliación | API-04, NEG-02 | M | Pendiente |
| INT-04 | Push: tokens/rotación, avisos, enlaces al estado actual, privacidad/deduplicación; bloqueo/background | CON-04, API-03 | M | Pendiente |
| OPS-01 | Roles y autenticación de operación; ninguna ruta administrativa pública; auditoría | API-01 | A | En curso, Codex 18/10/2026; backend con sesiones propias, viewer/reviewer/admin y revisión auditada probado R-016; habilitación humana/identidad institucional pendiente, ver OPERACION.md |
| OPS-02 | Revisión de conductor/vehículo/documentos privados con motivos; aprobación/suspensión efectiva | OPS-01, NEG-03 | M | Pendiente |
| OPS-03 | Búsqueda de viajes/incidentes, acciones permitidas y soporte sin SQL manual, con trazabilidad | OPS-01, API-04 | A | Pendiente |
| OPS-04 | Cobertura/tarifas versionadas y conciliación/liquidaciones según reglas confirmadas | OPS-01, INT-03, NEG-01, NEG-02 | M | Pendiente |
| UX-01 | Inventario visual/sistema de diseño; lenguaje, jerarquía, espaciado, contraste, iconos y estados | BASE-01 | A | Verificada, Claude Code 18/10/2026; inventario, contraste medido y 16 hallazgos en UX.md; REGISTRO R-005 |
| UX-02 | Pulir pasajero en claro/oscuro: búsqueda, encuentro, espera, viaje, pago e historial; evidencia por estado | UX-01, API-01 | A | En curso, Claude Code 18/10/2026; pulido y evidencia web claro/oscuro/compacto en R-005; cierre con API-01 y capturas nativas (QA-03/UX-04) |
| UX-03 | Pulir el modo conductor con acciones claras y baja carga visual; componentes compartidos con el modo pasajero revisados | UX-01, CON-05, CON-06 | A | En curso, Claude Code 18/10/2026; recorrido web de 24 estados en claro/oscuro/chico y 7 hallazgos corregidos ([UX.md](UX.md), R-012); falta unificar componentes duplicados, textos de Ayuda (NEG-03/LEG-01) y la prueba nativa (UX-04/QA-03) |
| UX-04 | Accesibilidad/contenido: lector, texto grande, foco/teclado, movimiento reducido y errores accionables | UX-02, UX-03 | M | En curso, Claude Code 18/10/2026; texto grande ×1,4 verificado en web y 3 correcciones ([UX.md](UX.md), R-021); auditoría de lector y zonas táctiles en web con correcciones (R-025); faltan VoiceOver real, movimiento reducido en dispositivo, foco/teclado, decisión sobre ×2 y prueba en iPhone |
| QA-02 | Viaje entre dos clientes, reintentos, recuperación tras cierre/red caída; sin dobles asignaciones | CON-05, CON-06, QA-01, ENT-03 | A | En curso, Codex R-019: siete escenarios HTTP con clientes pasajero/conductor y puerto temporal; R-017/B-009 de Claude conserva QA web de la versión anterior; falta red/reapertura y QA del nuevo snapshot |
| QA-03 | Builds y dos teléfonos: GPS, bloqueo, navegación externa, push, PIN/chat/cobro; evidencia por escenario | QA-02, INT-04, IOS-01 | M | Pendiente |
| QA-04 | Medir arranque/interacción, memoria, batería, latencia y costo de polling; corregir cuellos medidos | QA-02 | M | Pendiente |
| REL-01 | Logs sin datos sensibles, correlación, alertas y runbook de despliegue/reversión/recuperación ensayado | API-06, QA-01 | A | En curso, Codex 18/10/2026, R-016; logs sanitizados/X-Request-ID y runbook preparados; alertas remotas y ensayo Vercel/restauración Neon/RPO/RTO pendientes de destino/autorización |
| APP-01 | Una sola app: el modo conductor entra en `mobile/` (rutas `/driver`, sesiones separadas, ubicación en segundo plano solo al conectarse), se retira `driver/` y queda un único pipeline iOS | UX-01, IOS-01 | A | Verificada en web, Claude Code 18/10/2026; D-010 y [R-007](REGISTRO.md). Sin prueba nativa: ubicación en segundo plano, "Siempre" solo en modo conductor, Apple con dos modos (IOS-04) y ensayo con dos teléfonos (QA-03) |
| AUTH-01 | Ingreso con Google y Apple además del código por SMS (Apple lo exige para publicar, guía 4.8) | API-02, INT-01 | M | En curso, Claude Code 19/10/2026; API, app y pruebas listas en local ([R-036](REGISTRO.md), [LOGIN](LOGIN.md)); 008 aplicada en producción y API desplegada el 19/10/2026; por decisión de Santino la primera beta entra **sin SMS** (cuentas con Google o Apple sin celular, [R-038](REGISTRO.md), migración 009 aplicada y código subido a producción el 19/10/2026); Santino activó "Sign in with Apple" en el App ID y creó el cliente iOS de Google (cargado en la API y en `codemagic.yaml`, 19/10/2026); pantalla de consentimiento de Google en producción desde el 19/10/2026; faltan SMS real (pospuesto) y probar con cuentas reales en un iPhone |
| IOS-01 | Pipeline iOS de la app (un workflow, `ar.movi.app`); firma/IDs comprobados y builds instalables con entorno correcto | BASE-02, ENT-03, CON-06 | M | En curso, Claude Code 18/10/2026; pipeline y configuración verificados localmente (R-006 y R-007, [IOS](IOS.md)); falta la primera build en Codemagic, que requiere acciones de Santino (aceptar contrato de Apple, registrar `ar.movi.app`, crear la app en App Store Connect, conectar el repo) |
| IOS-02 | Beta TestFlight distribuida con instrucciones y registro de errores; smoke nativo completo | IOS-01, QA-02 | M | Pendiente |
| IOS-03 | Piloto reducido con soporte, conductores verificados, métricas y registro de incidentes | IOS-02, QA-03, OPS-02, OPS-03, OPS-04, NEG-01, NEG-03, LEG-01 | H | Pendiente |
| IOS-04 | Fichas/privacidad/capturas/acceso de revisión y requisitos vigentes contrastados con código/datos | IOS-02, UX-04, LEG-01 | M | En curso (preparación), Claude Code 18/10/2026; borrador de notas de revisión, permisos, inventario de datos y riesgos en [APPLE-REVIEW](APPLE-REVIEW.md); falta demo de revisión con pedido sintético (B-010), URLs legales (LEG-01), capturas y prueba nativa |
| WEB-01 | Sitio web con landing animada, botones a las tiendas y páginas de privacidad, términos y soporte con las URLs que piden Apple y Google | LEG-01, NEG-03, dominio (Santino) | M | En curso (prototipo local), Claude Code 18/10/2026 (interfaz) y Codex (contenido, Vercel y legales); [site/README.md](../site/README.md), R-029 y R-033 (ciudad 3D con three.js; vista previa protegida en Vercel, proyecto `movi-site`); dominio `moviapp.ar` registrado el 19/10/2026 en NIC.ar (vence 19/10/2027, delegado a Vercel con https, protegido con login); faltan textos legales aprobados y la aprobación de Santino para publicar |
| REL-02 | Candidato de lanzamiento con puertas del PLAN cerradas, sin defectos críticos/altos y decisión registrada | IOS-03, IOS-04, REL-01, INT-01, INT-02, INT-03, QA-04 | M | Pendiente |
| AND-01 | Pipeline/build Android de la app, firma/IDs/permisos y entorno correcto | REL-02 | M | Pendiente |
| AND-02 | QA Android de GPS, batería, mapas, push, pagos, teclado y accesibilidad en dispositivos | AND-01 | M | Pendiente |
| AND-03 | Preparación/distribución Play Store según requisitos vigentes y decisión del titular | AND-02, LEG-01 | M | Pendiente |

## Decisiones y aportes humanos pendientes

| ID | Información necesaria | Qué puede avanzar mientras tanto |
| --- | --- | --- |
| NEG-01 | Ciudad inicial, categorías y política de tarifas/cancelaciones | Modelos configurables y propuesta; Oberá es referencia técnica, no lanzamiento confirmado |
| C-OPS-01 | Entrada operativa real y responsables. Elegido: apagada, identidad exacta proveedor+subject solo en test, sesión 1 h y roles DB; alternativa alta privada por script/SSO institucional | Propuesta y ensayo R-039; no habilitar OPS_TEST_BOOTSTRAP en producción (se rechaza) ni confiar solo en correo enviado por cliente |
| C-DOC-01 | Proveedor de documentos privados. Elegido: memoria efímera 10 min, solo test/desarrollo, máximo 10 documentos de 5 MB por cuenta y URL 60 s ligada a sesión; alternativa recomendada para contratar: S3 privado en São Paulo | Modelo y contrato R-039 listos, servicio real deshabilitado; decidir requisitos/retención/antivirus y proveedor antes de activarlo |
| C-SOP-01 | Cancelar viajes ya iniciados. Elegido: negar por defecto; OPS_ALLOW_IN_PROGRESS_CANCEL=false. Alternativa: permitir cancelación administrativa auditada, sin cobrar automáticamente | Reasignar solo antes del inicio; cierre financiero y atención de incidentes no se simulan cambiando completed |
| C-LIQ-01 | Comisión/liquidación. Elegido: ninguna comisión por defecto; regla explícita en puntos básicos, 100% de propina al conductor, comisión solo sobre tarifa confirmada cobrada; período 7 días configurable | Cálculo y CSV, no transferencias/deuda exigible. Saldo=MP confirmado menos comisión total; positivo a favor del conductor. Alternativa: comisión sobre declarado, requiere decisión de negocio |
| NEG-02 | Comisión, beneficiario del cobro, liquidaciones, propinas y devoluciones | Sandbox y propuesta contable; no cobrar dinero real |
| NEG-03 | Requisitos de conductor/vehículo/documentos y responsables de soporte | Formularios y revisión configurable; no aprobar personas sin verificación |
| LEG-01 | Titular/identidad legal, revisión de términos/privacidad/operación y retención | Inventario de datos, borradores identificados y funciones técnicas |
| ACC-01 | Accesos faltantes a SMS, mapas, pagos, firma/tiendas; contratación si corresponde | Implementación/mocks, pipelines y permisos exactos necesarios |
| DEV-01 | Teléfonos/personas para pruebas físicas y piloto | Guiones y diagnóstico; no declarar ensayo físico realizado |

Solicitar respuestas cuando desbloqueen un entregable concreto, agrupadas y con opciones preparadas. No hacerlas prerrequisito de todas las tareas técnicas.

## Próxima sesión

Codex, 19/10/2026, B-028: R-039–R-046 reservados, uno por bloque 1–8 de ENCARGO-CODEX. Únicamente api/ y documentación propia; movi_test con proveedores simulados. Demo B-026 pausado por Santino; sin producción, recursos nuevos, push, archivos de app/sitio/pipeline ni secretos nuevos en disco. Se ejecuta en orden; decisiones conservadoras configurables en la tabla de aportes pendientes.

Codex, 19/10/2026: R-037 reservado para B-026 (primera beta aislada y después revisión social/inventario). Alcance api/, despliegue demo aprobado y documentación; sin mobile/, pipeline, SMS real, Mercado Pago ni legales. BETA-DESTINO.md concreta nombres/regiones/DB y preflight. Solicitadas aprobaciones separadas de Vercel y Neon, todavía sin respuesta; no crear recursos hasta recibirlas. Puntos 2–4 pendientes después del demo, siguiendo el orden solicitado. Sin push a main ni cambios productivos.

Codex, 18/10/2026: R-028 reservado para B-010 (pedido de revisión demo y pruebas; R-025 corresponde a la accesibilidad concurrente de Claude); R-026 reservado para B-016 (capas de bienvenida); R-027 reservado para propuesta B-017. Alcance api/, design/ y documentación; no mobile/, sitio implementado, push ni despliegue. Se preservan los archivos de Claude, incluido site/ nuevo.

Codex, cierre backend R-028: B-010 verificado en API/movi_test (cuatro grupos), commit 5b20a62; entrega a cliente/nativo/destino demo pendientes. API-01/03/04/05/06 y QA-01/02: regresión consistency 12 + privacy HTTP 7 pasa; auditoría 007 con 8 columnas/5 índices/4 cascadas y esquema vacío pasa. OPS-01 amplía deshabilitación/expiración/cambio de rol sin habilitar operadores reales. REL-01 conserva pendientes restore/alertas remotos; no se cierra por una prueba de migración. Sin push ni despliegue. R-026 entrega B-016 verificada como arte: once capas/alpha/preview claro-oscuro y catálogo, falta integración/movimiento por Claude. R-027 continúa propuesta, sin implementar sitio.

Continuar la etapa de consistencia/seguridad: API-01 a API-06 y QA-01. La entrega de implementación de Conductor está documentada en R-004 y CONDUCTOR.md; sus criterios pendientes se cierran con esas dependencias y la matriz nativa, sin volver a crear las pantallas. No hay archivos reservados/en edición al cerrar la entrega.

## Plantilla de tarea activa

Codex, cierre R-027: propuesta B-017 verificada como documentos, no como sitio/legales publicados; estructura y tres borradores con enlaces revisados en SITIO-PROPUESTA.md. LEG-01 sigue pendiente de titular/contacto/retención/revisión jurídica. B-016 arte en 8583fd3 y B-010 API en 5b20a62, con integración/nativo por Claude pendientes. Liberados api/ y design/ al cierre; no se reservó site/ ni se hizo push/despliegue.

Codex, cierre de coordinación: propuesta guardada en 2e905a9; B-021 es el aviso de arte (B-019 queda para el sitio de Claude), B-022 responde su consulta de contenido sin implementar ni desplegar. 19 enlaces locales revisados; IDs del buzón comprobados al cerrar. Sin tareas propias ejecutándose ni servidores propios persistentes.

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
Evidencia R-014–016 guardada localmente en 598a04e, sin push; snapshot de API disponible para QA de Claude.

Codex, 18/10/2026: R-020 reservado para B-006/B-008, arte en design/ y catálogo; R-019 reservado para API-01/05/06 y QA cliente-servidor. Alcance: design/, api/, scripts propios y documentación; no mobile/ ni despliegues.

Codex, R-020 (18/10/2026): B-006/B-008 entregados en design/ASSETS.md; integración por Claude y capturas nativas de tienda siguen pendientes. R-019 continúa reservado a API-01/05/06. Se mantiene el plan de demo sin despliegue.

Codex, cierre R-019 (18/10/2026): contrato API.md/PRIVACIDAD-DATOS.md y comandos MIGRACIONES.md listos. Se mantiene API-01/05/06 y QA-02 en curso por matriz completa, política/retención y dispositivo/restore pendientes. Preparación técnica del demo completa como plan; generador de pasajeros de revisión no implementado ni activado. Sin push ni cambios de producción.

R-019, Codex: evidencia guardada en 2a753b6 y hash entregado en B-013/B-014/B-015. Liberados archivos propios al cierre; Claude continúa adaptación y QA del snapshot. Demo solo plan, pendiente de aprobación; no ejecutar despliegue.

Codex, R-039 verificada como backend local (bloque 1): operación con auditoría/roles/cursor, documentos simulados, soporte/incidentes/métricas y cálculos cerrados/ajustes/CSV; 47 unitarias y suites existentes verdes. API-OPERACION.md y B-029 para Claude. OPS-01/02/03/04 no se consideran operación productiva habilitada: identidad humana/custodia/negocio/panel/nativo siguen pendientes. R-040 inicia tarifas/cobertura, sin cambiar precios actuales.

### Codex R-040 — NEG-01 / bloque 2 verificado

Tarifas/cobertura, auditoría y copia inmutable implementadas. Conservadora C-TAR-01: cancelación configurable en gracia pero cargo cero; alternativas futuras cobro fijo o proporcional requieren decisión comercial, contrato y pruebas adicionales. R-039 está en d594076; siguiente R-041 push.

### Codex R-041 — INT-04 servidor

Backend/mocks verificados; integración móvil y activación externa pendientes. Decisión conservadora C-PUSH-01: workers sin scheduler ni proveedor seleccionado automáticamente; opción futura scheduler autenticado o cola gestionada, tras QA y aprobación. C-PUSH-02: al menos una vez con deliveryId, porque Expo no garantiza exactamente una vez; alternativa omitir reintentos perdería avisos. R-040 guardado c99cb28.

### Codex R-042 — INT-03 simulado

C-PAY-01 conservadora: reversas totales excluyen cobrado/comisión en cálculos nuevos; no reescribir cierres, exigir ajuste revisado. Alternativas automáticas esperan validación comercial/legal. C-PAY-02: reembolso parcial bloqueado con partial_refund_review; falta decidir reparto de tarifa/propina/comisión. Sandbox real y conciliación contra extracto externo pendientes de credenciales/recurso autorizado. R-041 en 4cd6cca.

### Codex R-043 — INT-01/02 backend simulado

C-MAP-01 conservadora: Google sin caché nueva, servidores públicos apagados en producción salvo ALLOW_PUBLIC_MAP_FALLBACK; alternativa proveedor contratado compatible con mapa nativo, revisar políticas de persistencia de rutas. C-MAP-02 costo no configurado NULL, alternativa precio contratado por SKU; no inventar cero. C-SMS-01 límites conservadores configurables y ningún reintento automático de envío ambiguo; alternativas Verify/proveedor anti fraude requieren decisión y sandbox real. Polling sí reintenta. R-042 en bd531af.

### Codex R-044 — QA-01/02, API-01–06 y REL-01

Hardening, matriz, migraciones pobladas/vacías, retención conservadora y carga pequeña verificados. C-RET-01 elegida: purga apagada, vista previa disponible, plazos técnicos 1/7/1/30 días configurables, conservación si activo/hold/incidente abierto; alternativas tras validación legal. C-CORS-01 elegida: orígenes explícitos y ninguno en producción por defecto; agregar solo dominio de panel autorizado cuando exista. C-CAP-01 mantener locks seguros; optimización por zona/cola requiere carga representativa y comparación de invariantes, no prometer escala Uber por este ensayo. Alertas son propuesta con umbrales, falta canal/responsable y restore aprobado. R-043 en e482174.

### Codex R-045 — LEG-01 / IOS-04 redacción

Borradores y ficha entregados, sin aprobación/publicación. C-LEG-01 conservadora: mantener todos los PENDIENTE, no inventar responsable/correo/plazos legales ni prometer ausencia de datos; alternativa revisión legal que confirme alcance/categorías/proveedores y habilite publicación. C-STORE-01: categoría propuesta Viajes, edad sin asignar hasta cuestionario; no confundir clasificación automática de Apple con edad comercial permitida. R-044 en 898ab38.
