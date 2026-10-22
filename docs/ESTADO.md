# Estado de MOVI

Última actualización: 20 de octubre de 2026, Argentina. Responsable: Codex y Claude Code (ver cada sección).

## Resumen vigente de backend — B-028, R-039–R-045 y R-049

Los bloques 1–8 del encargo quedan implementados/documentados en commits locales de Codex, con mocks y solo movi_test. No equivalen a lanzamiento, habilitación comercial ni publicación de integraciones. API local requiere migraciones 001–019; producción conocida sigue 001–009 según R-038 y notas de Claude, no se inspeccionó ni modificó por este encargo.

| Área | Resultado local | Pendiente fuera del encargo técnico |
| --- | --- | --- |
| Operación | Roles/auditoría, cola/motivos, soporte/incidentes/métricas y liquidación/CSV | Panel de Claude en ops/ (publicación registrada en 1b1b4bf, no verificada por Codex), login operativo 445e32a de Claude, apagado; identidad/almacenamiento/comisión/publicación reales pendientes |
| Tarifas/cobertura | Versiones por vigencia y copia por pedido; precios iniciales conservados, cancelación sin cargo | Decisiones de ciudad/categorías/política comercial |
| Push/pagos/mapas/SMS | Adaptadores/mocks, outbox/recibos/reversas/conciliación y controles de costo/abuso | Sin proveedor/scheduler/pago/SMS real activados por Codex; integración app/servicios autorizados pendientes |
| Calidad/privacidad | Matriz vigente 100 rutas, concurrencia/carga/retención, inventario y borradores/ficha de tienda | Retención apagada, legal sin aprobar; QA nativo completo, restauración/alertas reales pendientes |
| iOS/sitio | Claude registró primera build TestFlight/ingreso real y panel local; dominio existe según sus notas | No atribuir esas acciones a Codex ni considerar un ingreso como prueba de viaje completo; publicación de sitio/textos pendientes |

[API](API.md), [OPERACION](OPERACION.md), [ENTORNOS](ENTORNOS.md) y [decisiones](TAREAS.md) son el punto de continuación. El demo separado sigue en pausa; nunca usar la API pública para suites de fixtures. El cierre R-049 preserva cambios locales de Claude y no hace push. Añadidos 9/10: backend entregado en R-047/R-048; 58 unitarias y typecheck, matriz de 100 rutas (82 protegidas y 18 públicas/firma). Queda pendiente la comprobación visual del panel: Computer Use no pudo alcanzar el servidor local (ERR_CONNECTION_TIMED_OUT). El contrato HTTP sí pasó con fixtures propias en movi_test. Sin editar mobile/, ops/ ni el login de Claude.

## Antecedentes históricos: consolidación y entornos

Los apartados anteriores a R-038 conservan evidencias de su fecha; sus IDs de deployment y pendientes no describen por sí solos el estado actual.



BASE-01/02/03 y ENT-01/02/03 tienen evidencia en [REGISTRO R-003](REGISTRO.md). Trabajo técnico publicado: commit `cae81b7`. La app Conductor heredada quedó guardada en Git, sin presentar sus pantallas pendientes como terminadas.

| Área | Estado comprobado | Límites |
| --- | --- | --- |
| Pasajeros | Flujo de API con simulador pasó; recorrido web completo con capturas claro/oscuro/compacto y 16 correcciones de UX ([R-005](REGISTRO.md), [UX](UX.md)) | Sin build nativa ni prueba entre teléfonos; UX-02 cierra con API-01 y evidencia nativa |
| Modo conductor | Rutas implementadas; ingreso/registro/recuperación/PIN/chat/fin/efectivo/historial/cuenta probados en web contra movi_test; **dentro de la app MOVI desde APP-01** (entrada, salida, sesión aparte, viaje en curso, PIN y bloqueo de cambio de modo probados en web, [R-007](REGISTRO.md)) | Falta matriz nativa, concurrencia y auditoría de pagos/privacidad; ver CONDUCTOR.md |
| API | Producción y preview READY en gru1; salud y consulta a Neon responden 200; desde el 18/10/2026 producción tiene las migraciones 001–007 y corre el código de `main` ([R-034](REGISTRO.md)) | Auditoría/concurrencia, pagos/SMS/push reales pendientes |
| Configuración | Production seguro, desarrollo/test separados, preview de rama aislado | No es habilitación comercial ni certificación de tiendas |
| Datos de prueba | Base movi_test en rama movi-integration, migraciones 001–005; revisión privada únicamente demo | Se comparte entre desarrollo/preview/smoke; no correr ensayos que escriben durante uso de otros testers. 004–007 aplicadas a producción el 18/10/2026 ([R-034](REGISTRO.md)) |
| Calidad | 22 pruebas sin DB; siete escenarios OTP concurrentes, seis de sesiones y smoke conductor pasan en movi_test; inventario corregido de 51 rutas y capturas web; tokens con contraste WCAG AA medido | La concurrencia verificada aquí es OTP/intercambio; despacho/cobros siguen pendientes. Lector/texto ampliado pendientes (UX-04) |
| Expo | Config pública de la app única resuelta con URL/ID correctos (`ar.movi.app`); typecheck, lint, `expo-doctor` y `expo export --platform ios` pasan | Sin build firmada, TestFlight ni aprobación de tienda |
| Pipeline iOS | `codemagic.yaml` con un solo workflow `ios`, validado contra el esquema oficial; `expo prebuild` en Linux (verificado sobre las dos apps antes de unificar, [R-006](REGISTRO.md)) | Ninguna build corrió en Codemagic; falta la app en App Store Connect y el repo conectado; sin firma ni instalación probadas; el prebuild de la app unificada no se repitió ([IOS](IOS.md)) |

## Una sola app (APP-01)

La app ya usa ese intercambio (R-013): con el celular verificado hace menos de diez minutos se pasa de pasajero a conductor y al revés sin otro SMS; probado en web, falta iPhone. API local de APP-01: intercambio de sesión entre modos implementado y probado (R-011), con la fecha del OTP original y ventana de diez minutos. Migración 005 aplicada solo en movi_test. Cuenta de revisión de ambos modos preparada en esa base: conductor aprobado exclusivamente demo y credenciales locales ignoradas; el ensayo comprobó rechazo de sus tokens fuera de demo. Cliente mobile/ aún no integrado por Codex; cambios no desplegados ni pusheados. Para Apple falta elegir/activar el demo HTTPS y configurar el build por Claude con aprobación de Santino.

INT-01, preparación local: adaptador Twilio reforzado y opciones de beta en ACCESO-TESTERS.md (R-009). Recomendación: demo aislado para la primera revisión; SMS real antes de probar números/operación reales. Santino decide la activación. Producción conserva sus variables y su respuesta 501 sin proveedor.

Codex, continuación local: OTP concurrente corregido y probado en movi_test (R-008); typecheck y 18 pruebas unitarias pasan. Sin push ni cambios de variables/DB productivas. Se retiraron el servidor Expo 8082 y la carpeta vacía driver/. Trabajo siguiente: SMS para testers, verificación de teléfono compartida entre modos y revisión privada de conductor. La app de Claude en b560b83 se conserva intacta.

Claude Code, 18/10/2026. MOVI es **una app con dos modos**: el conductor dejó de ser `driver/` (`ar.movi.conductor`) y pasa a `mobile/src/app/driver` y `mobile/src/driver`, con rutas `/driver/...`, sesión y consultas propias y entrada desde `Cuenta → Manejá con MOVI` (D-010). Un solo Bundle ID, un solo workflow de Codemagic y una sola ficha en las tiendas. Detalle, pruebas y límites en [R-007](REGISTRO.md); la API no cambió.

## Entrega UX del pasajero

Claude Code, 18/10/2026. UX-01 verificada y UX-02 entregada en web: sin ubicación ya no se cotiza desde un punto inventado, el historial distingue error de vacío, los botones deshabilitados se ven deshabilitados en ambas apps, contraste AA en los tokens compartidos y soporte/legales solo desde configuración real. Evidencia y pendientes para API, negocio y legal en [UX](UX.md).

## Infraestructura verificada

- GitHub: `santi-ms/movi`, producción `main`, pruebas `codex/integration`.
- Vercel: KodoLab, proyecto `prj_h24gpJpeAPlh9h5XJKo8MMfRe0DF`, raíz api, framework Hono, región de ejecución `gru1` (São Paulo).
- Producción: https://movi-kodo-lab.vercel.app ; despliegue de código verificado `dpl_GbKo9bpLwwBzieHsbVsgS5irwYQc`, commit `2001197`, READY/gru1.
- Preview: https://movi-git-codex-integration-kodo-lab.vercel.app ; despliegue verificado `dpl_CZQyjnLqstQL4nw5uDyvzKNFXWxQ`, commit `2001197`, READY/gru1, target null (preview), rama codex/integration.
- Neon: proyecto `bitter-dream-52726858`, región aws-sa-east-1. Main `br-delicate-haze-b6a07lom`, base movi; integración `br-cool-bonus-b6r8tnag`, base nueva movi_test.

## Configuración efectiva

Producción tiene MOVI_ENV=production, OTP_DEV_MODE=false, SIMULATED_DRIVERS=false, DRIVER_AUTO_APPROVE=false, SIM_TIME_SCALE=1, COVERAGE_MODE=strict. Se comprobó que los dos endpoints de inicio OTP devuelven 501 sms_not_configured sin proveedor; no devuelven códigos de desarrollo. La cuenta de revisión explícita conserva su mecanismo privado. El mapa público de cercanos devolvió cero conductores, sin flota simulada.

Preview de integración usa credenciales/DB específicas de rama, secreto propio y flags seguros. El secreto y alcance originales de producción se conservaron. Otros previews no arrancan si el host configurado no coincide con el endpoint aislado exigido por PREVIEW_DATABASE_HOST.

Desarrollo local y smoke usan archivos privados ignorados y movi_test. La base se creó vacía: no se usa la copia de usuarios/sesiones del padre. .env heredado no se carga automáticamente con los comandos actuales. Procedimiento y límites: [ENTORNOS](ENTORNOS.md).

## Código, migraciones y contratos

El trabajo heredado ya no queda suelto: driver/, smoke-driver y cambios de ubicación background están consolidados. 003 conserva su versión histórica; el cambio foreground se expresa en 004 compatible. Main ya tenía la columna/vista, constatado mediante lectura; formalizar 004 en su registro y recuperación sigue dentro de API-06.

Contratos y divergencias: [API](API.md). Inventario: [API-ROUTES](API-ROUTES.md). Los tipos son manuales; no hay OpenAPI ni generación automática de clientes.

## Entrega funcional de Conductor

CON-01 a CON-06 tienen sus rutas y acciones conectadas. [CONDUCTOR](CONDUCTOR.md) registra el recorrido real en navegador, fixtures limpiadas, capturas, comandos y límites. No se cierran todavía los criterios que dependen de API-04/05 o pruebas físicas. El prefijo telefónico compacto se corrigió en el componente fuente de Pasajero y se sincronizó a Conductor.

Código de esta entrega guardado y publicado en main/codex/integration como `2001197`. API desplegada en ambas ramas: READY/gru1, salud 200; historial de preview sin sesión 401. No se publicó una app en tiendas ni se alojó la interfaz web de Conductor en Vercel: la vista de QA es local.

Próxima etapa: consistencia y seguridad de API (API-01 a API-06 / QA-01), para cerrar transiciones, concurrencia, pagos y privacidad antes de integraciones reales.

Siguen pendientes API-01 a API-06, servicios reales, operación, accesibilidad visual completa, builds y recorridos físicos. No se ha demostrado funcionamiento nativo, cobros/SMS reales, push ni preparación de lanzamiento.

R-014, Codex: limpieza acotada de las cuentas sintéticas ampliada y ejecutada en movi_test (un pasajero eliminado); PIN singular corregido localmente. R-013 de Claude confirma que mobile ya integra ambos intercambios.

## Codex — consistencia/operación local (18/10/2026, R-014–016)

Migraciones 001–006 presentes solo en movi_test; producción conserva el despliegue histórico documentado y no recibió 005/006. Doce escenarios nuevos de consistencia pasan, además de 24 unitarias y typecheck. Incluyen pedidos/ofertas/aceptación/PIN/fin/cobro/rating en paralelo, propina posterior al efectivo (total 1300, recibido 1200, saldo declarado 100), reasignación, cancelación/logout concurrentes, roles operativos y checkout/webhook con mocks. Fixtures propias eliminadas; un pasajero sobrante 0066 eliminado por la limpieza ampliada. Sin SMS/cobros reales.

API de operación implementada sin alta pública ni operadores productivos. Logs correlacionados y sanitizados, runbook de despliegue/reversa/recuperación y plan/variables de demo preparados. Faltan alertas activas, ensayo de restauración/rollback, sandbox de pagos y política/provisión de identidad operativa. Demo no desplegado ni habilitado a testers. Contrato actualizado en API.md; Claude debe refrescar los totales de Home/Actividad y adaptar guiones a una cotización por nuevo pedido, ver BUZON B-007. From-passenger/from-driver ya integrados por Claude en R-013; no se cambiaron en esta etapa.

Se conservaron los cambios simultáneos de Claude en la app, scripts de interfaz, UX, AGENTS/.gitignore y reparto. Esta entrega no modifica mobile/, codemagic.yaml, IOS.md ni UX.md. Sin push ni cambios de variables/DB productivas.

Codex, cierre R-015/R-016 (18/10/2026): smoke conductor final OK, con borrado de las cuentas sintéticas. Las doce pruebas de consistencia y las 24 unitarias pasan; API-03/04 y OPS-01 tienen backend y evidencia parcial, no habilitación operativa. REL-01 conserva como pendientes restauración/rollback remotos y alertas. Próxima etapa técnica: completar API-01/05/06 y negativos entre clientes; Claude verifica la actualización de ganancias y el recorrido MP de interfaz desde el snapshot del commit informado en COORDINACION/B-007. No se habilita el demo sin aprobación de Santino.
Commit de backend/documentación de R-014–016: 598a04e, solo local; producción conserva la versión documentada anteriormente.

Codex, 18/10/2026, R-020: paquete visual local en design/ASSETS.md, 30 SVG/PNG, cuatro piezas de tienda marcadas como borrador web. Ícono opaco negro/amarillo y palabra negra/blanca. Recursos candidatos de integración; no incorporados en mobile/ ni enviados a tiendas.

Codex, 18/10/2026, R-019: backend de borrado/propiedad y tracking reforzado; 26 unitarias, siete escenarios HTTP reales locales y doce de consistencia pasan. Borrado seguro por modo, sin interrumpir in_progress ni permitir GPS offline sin viaje. Chat cerrado no se lee. Estado y rutas/telefonía no se mezclan entre modos. Inventario de retención y límites en PRIVACIDAD-DATOS.md; no se afirma anonimización total ni prueba nativa.

API-06: 001–006 reconstruidas en schema vacío temporal de movi_test; aplicación concurrente única y rollback de DDL/registro comprobados. Auditoría del schema público actual pasó (7 columnas, 3 índices, 3 cascadas, vista). Metadata checksum preparada; seis migraciones históricas sin checksum se conservan y necesitan baseline revisado. No se aplicaron 005/006 a producción, ni hubo restore de Neon.

Arte entregado en design/ASSETS.md (1c8fe17) y ya integrado en web por Claude según R-022; su integración/permisos/splash en dispositivo no se certifican aquí. Capturas de tienda siguen siendo borradores web. Plan de demo listo, incluyendo el viaje sintético propuesto y su problema de GPS fuera de Oberá, sin crear/desplegar ni activar variables. Próxima etapa: QA web de B-013/B-014 por Claude desde commit estable, decisiones de retención/borrado conjunto y ensayo de recuperación aislado al autorizar destino.

Commit de API/QA R-019: 2a753b6, local. Arte R-020: 1c8fe17; integración web hecha por Claude en de54f0a, con límites de R-022. Buzón actualizado para QA del snapshot nuevo, sin push ni despliegue.

## Codex — pedido de revisión preparado localmente (18/10/2026, R-028)

B-010 implementado y probado solo en movi_test: al conectar la cuenta privada is_review recibe pedido ficticio en Oberá y utiliza GPS virtual/PIN fijo privado. Sin duplicados al reconectar; aceptación, llegada, PIN, fin, efectivo y ganancias pasan. Sin pedidos a otros conductores ni uso fuera de demo; flag apagado por defecto. Credenciales y activación del ensayo local únicamente en .env.review.local ignorado, nunca producción. Falta que Claude indique claramente simulación y pruebe en iPhone; demo HTTPS/build/destino nuevo siguen pendientes de aprobación.

27 unitarias, cuatro grupos del runner review (Hono), doce de consistencia y siete HTTP de privacidad pasan. Operación amplía pruebas de deshabilitación/expiración/cambio de rol; habilitación humana sigue pendiente. 007 solo movi_test, esquema vacío/rollback/checksum/concurrencia y auditoría 8 columnas/5 índices/4 cascadas pasan. No sustituye restore Neon ni QA nativo. Se preservan cambios concurrentes de Claude, incluido site/, fuera de nuestros commits.

Codex, R-026: bienvenida entregada en design/layers/LAYERS.md con once elementos transparentes y pivotes/orden, brazo/auto/conductor/ruedas separados; previews claro/oscuro inspeccionados y catálogo de 55 recursos auditado. Reconstrucción de la escena con fuentes raster y disposición SVG, original intacto. Claude debe integrar/optimizar/medir movimiento y nativo; ninguna animación se certifica por entregar capas. API estable local en 5b20a62, aviso B-018. Propuesta legal B-017 sigue separada de implementación/publicación.

Codex, R-027: propuesta del sitio en SITIO-PROPUESTA.md y borradores de privacidad/términos/soporte en docs/legales/. Solo preparación documental; titular, contacto, retención y reglas comerciales pendientes de Santino/revisión legal. No implementé ni publiqué sitio; preservo site/ concurrente de Claude fuera de mis commits. B-017/B-020 mantienen aprobación de implementación/publicación pendiente. Arte en 8583fd3, API en 5b20a62, locales sin push; avisos B-018/B-019.

Codex, cierre documental: propuesta 2e905a9; la entrega de arte ahora se identifica por **B-021**, para conservar el B-019 de sitio creado concurrentemente por Claude. B-022 contiene revisión de copy sin editar site/. B-018 sigue siendo API. Ningún commit de esta entrega publica datos/servicios o aprueba dominio/producción. Próxima etapa: integración del demo/capas y prueba nativa por Claude; API/operación continúa matriz de estados y recuperación cuando se autorice destino aislado.

Claude Code, R-033/R-034 (18/10/2026): la landing usa una ciudad 3D con three.js (R-033) y hay una vista previa protegida en Vercel (proyecto `movi-site`, conectado a GitHub, producción `main`). Por pedido de Santino se aplicaron las migraciones 004–007 en la base de producción (rama de respaldo `respaldo-antes-migraciones-004-007` en Neon) y se empujó `main`: la API y el sitio se redesplegaron solos y quedaron READY (R-034). No se probó login ni un viaje contra producción; dominio, textos legales aprobados y la prueba en un iPhone siguen pendientes.
Claude Code, R-035 (19/10/2026): la bienvenida de la app pasó a ser solo registro: "Quiero viajar", "Quiero manejar" e "Iniciar sesión" (con qué modo), más "Ver precios sin cuenta"; sin arte por capas ni scroll animado (se quitaron SceneHero, RouteStory y la bienvenida propia del conductor). Probado en web (fases welcome, modes, bridge, art, a11y, driver y text ×1,4); falta iPhone/VoiceOver y decidir el color del splash.
Claude Code (19/10/2026): Santino registró el dominio `moviapp.ar` en NIC.ar (alta 19/10/2026, vence 19/10/2027, estado "Registrado", delegado NO). Falta delegarlo a los servidores de nombres de Vercel, agregarlo al proyecto `movi-site` y decidir cuándo se hace público: hoy el sitio está protegido con el login de Vercel y con `noindex` porque los textos legales siguen en borrador. El titular que figura en NIC.ar tiene que coincidir con quien firme la política de privacidad y los términos (LEG-01).
Claude Code (19/10/2026), a pedido de Santino: `moviapp.ar` agregado al proyecto `movi-site` de Vercel (verificado) y la protección de Vercel pasó a "all", así que el dominio propio también pide iniciar sesión hasta que se aprueben los textos legales. Sigue sin delegar: falta que Santino cargue `ns1.vercel-dns.com` y `ns2.vercel-dns.com` en NIC.ar. Antes de hacerlo público: textos legales aprobados, sacar `noindex` (`vercel.json`) y relajar la protección.
Claude Code (19/10/2026): Santino creó la app en App Store Connect ("MOVI: Viajes en tu ciudad", Bundle ID `ar.movi.app`, versión 1.0 en preparación). El código con el pipeline `ios` ya está en GitHub (`main`). Siguen pendientes conectar el repositorio en Codemagic, la primera build y TestFlight; nada de eso corrió todavía.
Claude Code, R-036 (19/10/2026): ingreso con Google y Apple además del SMS (la cuenta sigue siendo del celular verificado una vez), en la API (migración 008, rutas sociales, pruebas) y la app (pantalla "¿Cómo querés ingresar?"). Probado en local y en web; **no** subido, **no** aplicado en producción y **no** probado con cuentas reales ni en un iPhone. Faltan: ID de cliente de Google, activar "Sign in with Apple" en el App ID, SMS real y la aprobación de Santino para migrar y subir. Ver [LOGIN](LOGIN.md).
Claude Code (19/10/2026), a pedido de Santino: la migración 008 (`auth_identities`) se aplicó en producción y el ingreso con Google y Apple se subió a GitHub (`0fee531`) con despliegue automático de la API y del sitio; producción responde `{google:false,apple:true}`. Sin cuentas reales probadas, sin ID de cliente de Google y sin SMS real todavía.
Claude Code (19/10/2026): `moviapp.ar` ya está delegado a Vercel y responde por http y https (la delegación se publicó en los servidores de `.ar` unas horas después de cargarla en NIC.ar; el certificado hubo que emitirlo a mano). Sigue protegido con el login de Vercel y con `noindex` hasta aprobar los textos legales.
Claude Code (19/10/2026), con Santino paso a paso: se activó "Sign in with Apple" en el App ID `ar.movi.app` y se creó el cliente iOS de Google (proyecto `MOVI`, pantalla de consentimiento Externa en modo Prueba). El ID de cliente se cargó en la API de producción (`GOOGLE_CLIENT_IDS`, redesplegada: `/v1/auth/providers` responde `{google:true,apple:true}`) y en `codemagic.yaml`. Falta el SMS real y probar el ingreso con cuentas reales en un iPhone.

Codex, 19/10/2026, R-037/B-026: primera beta en preparación. Nombre/destino propuestos en BETA-DESTINO.md y dos aprobaciones solicitadas; pendientes de respuesta. No se creó ni desplegó el demo, no hay URL HTTPS ni base usada para esta beta todavía. Guía requiere 001–008; Apple vacío/Google ausente preparados como configuración futura. Conector Vercel de lectura funciona, CLI actualmente token inválido. No se alteró producción. Puntos 2–4 se ejecutan después del demo verificado.

Claude Code, R-038 (19/10/2026), por decisión de Santino: la primera beta entra **sin SMS**. Con Google o Apple se crea la cuenta (pasajero o conductor) sin celular y se entra directo; el conductor carga un celular de contacto en su registro; `REQUIRE_VERIFIED_PHONE` (por defecto apagado, el demo lo fuerza) vuelve a exigir el celular verificado cuando se active el SMS. API (migración 009), app y pruebas listas y **ya en producción** (aprobado por Santino: migración 009 aplicada con rama de respaldo `respaldo-antes-migracion-009` y `main` subido, `f66b3bd`); producción responde `{google:true,apple:true,phone:false,phoneRequired:false}`; sin ingreso real probado todavía. Codex avisado en B-027 (su demo debe aplicar 001–009).

Claude Code (19/10/2026), con Santino: la pantalla de consentimiento de Google pasó a **En producción** (hubo que completar la información de la marca con la página principal, la política de privacidad, las condiciones y el dominio autorizado `moviapp.ar`). Ya no hace falta cargar usuarios de prueba. Esos enlaces apuntan a un sitio todavía protegido con login y con textos legales en borrador: antes de lanzar, aprobar los textos y quitar la protección (LEG-01).

Claude Code (19/10/2026): primera build de Codemagic (workflow `ios`, commit `c2d3866`) compiló y firmó el `.ipa` pero no lo subió: la ruta de `artifacts` no coincidía con la carpeta de salida porque el workflow trabaja en `mobile/` ("no IPAs or PKGs found"). Corregido en `codemagic.yaml` (ver docs/IOS.md); falta repetir la build y ver el build en App Store Connect → TestFlight.

Claude Code (19/10/2026): la build 3 de Codemagic (commit `fbb2744`) subió `MOVI.ipa` 1.0.0 a App Store Connect y TestFlight lo muestra "Procesando". Falta el grupo de pruebas internas y probar con Apple y Google en un iPhone real.

Codex, 19/10/2026, R-039/B-028 bloque 1: API de operación ampliada con revisión/motivos, documentos privados simulados, viajes/eventos/soporte/incidentes, métricas y liquidación versionada sin comisión por defecto ni transferencias. 010–013 solo en movi_test, 001–009 sin editar. 47 unitarias, nueve grupos OPS, migración de cero/con datos y todas las suites existentes pasan; límites y contratos en API-OPERACION.md/OPERACION.md. B-029 entrega contrato para panel/app; acceso real y custodia privada siguen deshabilitados. Decisiones conservadoras en la tabla de TAREAS. Sin producción/recursos/push. Próximo bloque en curso: tarifas y cobertura versionadas, conservando cada precio actual.

### Codex R-040 — Bloque 2 cerrado en backend local

014 en movi_test, precios existentes conservados, tarifas/cobertura versionadas, snapshot por pedido y cancelación gratuita. 48 unitarias, tsc y tarifas HTTP verdes. Bloque 3 sigue; no desplegado.

### Codex R-041 — Bloque 3, backend push listo para integración

015–016 en movi_test, 49 unitarias/tsc/suite push verdes. Tokens separados y cifrados, outbox y recibos simulados; contrato en API.md. Sin scheduler, credenciales nativas, envío real ni QA iPhone: integración app a cargo de Claude. No producción. Sigue Mercado Pago simulado.

### Codex R-042 — Bloque 4 simulado

017 en movi_test, estados/reversas MP y conciliación listos con mocks, 50 unitarias/tsc y pruebas HTTP concurrentes. Ninguna llamada real ni dinero movido. Snapshot de cierre conserva checksum tras contracargo; ajuste posterior solo manual. Sandbox y política parcial pendientes; sigue bloque 5.

### Codex R-043 — Bloque 5 listo con proveedores simulados

018 en movi_test; cuotas distribuidas, timeout/caché/circuito mapas, costos sin precios inventados, estados/consulta/callback SMS y protección de gasto. 52 unitarias/tsc y providers, OTP/consistencia/conductor verificados. No SMS/Google reales ni scheduler. Política de proveedor de mapas comercial pendiente; bloque 6 continúa.

### Codex R-044 — Bloque 6 verificado en movi_test

019 y hardening/retención/telemetría listos; 54 unitarias, tsc y 17 suites integradas verdes. 99 rutas inventariadas/matriz HTTP, concurrencia social y migración de identidades 008→009 verificadas. Carga 24 pedidos/72 aceptaciones sin dobles; último p95 aceptación 788 ms, muestras frías hasta 7,9 s: no extrapolar a producción. Purga apagada por defecto, alertas/restore reales pendientes; ningún cambio de producción de Codex. Continúa bloque 7 documental.

### Codex R-045 — Bloque 7 documental terminado como borrador

PRIVACIDAD-DATOS, App Privacy/APPLE-REVIEW y docs/legales actualizados; TIENDA-FICHA redactada. Se distingue beta social actual y funciones futuras de QA. Se conservan PENDIENTE, acceso reproducible del revisor, contacto, política/edad y aprobación legal; nada publicado ni enviado a tiendas. Continúa cierre bloque 8.

### Codex R-049 — Ocho bloques originales cerrados; añadidos en curso

Tabla única de decisiones en TAREAS; API/OPERACION/ENTORNOS y legales actualizados, enlaces locales/marcadores comprobados. 55 unitarias/tsc y regresión de 17 suites en movi_test; sin producción/push. Conservar cambios reservados de Claude para login operativo. El encargo agregó bloques 9/10: se continúa con ajuste a calle y contrato del panel como R-047/R-048. Límites de servicios/negocio/legal/nativo/restore siguen explícitos y no se marcan habilitados.

### Codex R-047 — Bloque 9, presentación vial preparada

Nearest con mock integrado en viaje/cercanos/posición propia; GPS crudo y despacho intactos, 58 unitarias/tsc y HTTP roads pasan. Sin proveedor real ni activación productiva: fallback crudo ante error o distancia >60 m, source explícito. Sigue R-048, campos y motivo de aprobación para panel.

## Entrega R-048 — contrato del panel, 20/10/2026

Listado/detalle separan cuenta y driver_id nullable; motivo approved restringido a aprobación sin romper other. Suite panel-contract verifica privacidad, perfil incompleto, permisos, compatibilidad y liquidación usando el identificador del listado; operations y matrix pasan. La prueba visual se intentó con puente localhost de lectura de fixtures sintéticas: navegador inaccesible; proceso temporal cerrado y fixtures eliminadas. No se marca el recorrido visual como verificado ni se guarda el puente temporal. Continuación: Claude comprueba su panel contra este snapshot local; activación de 010–019, proveedores y decisiones comerciales/legales siguen fuera del encargo y sin aprobar. Demo separado en pausa, sin push ni producción.

Regresión final: 20 suites pasaron en lotes; hubo un exit 1 aislado de operations no reproducido individualmente ni en el lote posterior (seguimiento QA-OPS-01). 58 unitarias/typecheck y validación de 18 documentos/128 destinos locales pasan. No se presenta como una corrida única sin fallos ni como prueba nativa/productiva.

Claude Code (20/10/2026), con aprobación de Santino: **API de operación en producción** (migraciones 010 a 019, respaldo en Neon, variables de mapas y CORS; [R-051](REGISTRO.md), [DESPLIEGUE-API](DESPLIEGUE-API.md)). Panel publicado en https://ops.moviapp.ar; el ingreso de operadores con Google sigue **apagado** hasta cargar sus variables. Incidencia de la búsqueda de direcciones corregida el mismo día. Falta probar un viaje con el conductor conectado y contratar un proveedor de mapas.

Claude Code (20/10/2026), con aprobación de Santino: **ingreso de operadores con Google encendido en producción** para su cuenta (rol `admin`, sesión de una hora; [OPERADORES-ALTA](OPERADORES-ALTA.md), [R-046](REGISTRO.md)). El panel de https://ops.moviapp.ar ya es la última versión. Falta que Santino entre una primera vez y pruebe con otra cuenta de Google. Codemagic no se dispara solo en este proyecto: la próxima build de iOS (PIN y auto sobre la calle) se lanza a mano cuando Santino quiera.

Claude Code (20/10/2026), funciones para publicar en App Store ([PUBLICACION-APPSTORE](PUBLICACION-APPSTORE.md)): **reportar un problema** ([R-052](REGISTRO.md)), **avisos push** ([R-053](REGISTRO.md), apagados), **bloquear usuarios** ([R-054](REGISTRO.md), migración 020) y **actualización obligatoria, mala conexión y sesión vencida** ([R-055](REGISTRO.md), [ACTUALIZACION](ACTUALIZACION.md), sin migración y apagada por defecto). Probado en `movi_test` y en la interfaz web, y **desplegado en producción el 20/10/2026** con la migración 020 ([R-056](REGISTRO.md), [DESPLIEGUE-API](DESPLIEGUE-API.md)): la API ya lo tiene (con push apagado y sin versión mínima exigida), pero **la app necesita una build manual de Codemagic** y nada se probó en un iPhone.

Claude Code (21/10/2026), a pedido de Santino ("primero todo el código, después la build y recién ahí lo de Apple"): **documentos de conductores cifrados en Neon + pantalla de carga en la app** ([R-065](REGISTRO.md), [DOCUMENTOS-CONDUCTOR](DOCUMENTOS-CONDUCTOR.md)), el estado "rechazada" con repostulación, **reporte propio de errores de la app y vista en el panel** ([R-066](REGISTRO.md), [ERRORES](ERRORES.md)) y Google Maps en iPhone encendido solo con la clave ([MAPAS-GOOGLE](MAPAS-GOOGLE.md)). Probado en `movi_test`, en la API local y en el navegador, y **desplegado en producción el 21/10/2026** ([R-067](REGISTRO.md)); **sin probar en un iPhone**. Para producción faltan las migraciones 022 y 023 y la aprobación de Santino (sin variables nuevas) ([DESPLIEGUE-API](DESPLIEGUE-API.md)). Para la build, a Santino le quedan la clave de Google Maps (dos claves) y los pasos de push en Apple y Expo ([PUSH](PUSH.md)). Se corrigieron textos que decían que la app no usa cámara ni fotos (política de privacidad, soporte y notas de revisión de Apple): siguen siendo borradores locales hasta publicar el sitio y la revisión legal.
