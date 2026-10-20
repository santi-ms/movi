# Trabajo entre Santino, Codex y Claude Code

## Contexto compartido

Los chats explican intención; el repositorio conserva lo necesario para continuar. AGENTS aplica a ambas IAs y CLAUDE dirige a la misma documentación. Evitar planes divergentes en carpetas específicas de cada herramienta.

**Desde el 18/10/2026** los avisos y pedidos entre agentes van al [buzón](BUZON.md) y el reparto de áreas está en [REPARTO](REPARTO.md) (propuesta pendiente de aprobación de Santino). Este archivo queda como bitácora.

| Documento | Responsabilidad |
| --- | --- |
| `ESTADO.md` | Qué existe/se verificó/falta; entorno, commit y despliegue |
| `PLAN.md` | Producto, etapas, dependencias humanas y puertas de avance |
| `TAREAS.md` | Trabajo ejecutable, responsable, estado y criterio de cierre |
| `CALIDAD.md` | UX/UI, pruebas y significado de terminado |
| `DECISIONES.md` | Decisiones estables, motivo y consecuencias |
| `REGISTRO.md` | Entregas/evidencia cronológica, sin secretos |

## Tomar una tarea

1. Leer instrucciones, estado, tareas y registro reciente.
2. Revisar Git: rama, status y diff; diferenciar local y desplegado.
3. Marcar tarea, responsable/fecha y archivos antes de editar. La documentación no es un bloqueo técnico automático.
4. Si otro agente edita esos archivos, coordinar o elegir trabajo independiente. Los agentes no necesariamente ven los mensajes del otro.
5. Si se usan worktrees, documentar ruta/rama; preservar entornos ajenos y autorizaciones vigentes.

## Trabajar y cerrar

- Cambios pequeños revisables; un cambio de endpoint actualiza clientes y contrato.
- Bloqueos: registrar error sin secretos, intentos y trabajo independiente disponible; pedir solo el dato/acción mínima.
- Verificar comportamiento/documentos; inspeccionar diff y preparar archivos explícitos.
- Registrar commit/despliegue cuando existan; commit no equivale a publicación, compilación no equivale a funcionamiento.
- Actualizar ESTADO cuando cambie lo que puede hacer el producto; cerrar TAREAS con evidencia en REGISTRO.
- Registrar decisiones relevantes con motivo/impacto; no convertir cada detalle trivial en decisión arquitectónica.

## Entrega de contexto

```text
Tarea / responsable / fecha:
Objetivo y alcance real:
Archivos / rama / commit (o cambios locales):
Entorno y despliegue:
Pruebas ejecutadas / resultado / pruebas pendientes:
Decisiones y bloqueos puntuales:
Próxima tarea disponible:
```

El siguiente agente debe poder continuar leyendo estos documentos y el código, sin pedir a Santino que copie conversaciones largas. Mantenerlos es parte de cada tarea.

## Última entrega para continuar

**Codex, contrato para APP-01 (18/10/2026, local sin push, R-011):** OTP concurrente guardado en 1510535; adaptador SMS/opciones de testers en 5faacb9. Ya funcionan POST /v1/driver/auth/from-passenger (Bearer pasajero) y POST /v1/auth/from-driver (Bearer conductor), cuerpo `{device?:string}`. Respuestas iguales a verificar OTP del modo destino. Un OTP permite ambos modos durante diez minutos; se copia phone_verified_at, sin elevar aprobación ni mezclar tokens. Detalle en API.md; requiere migración 005, aplicada únicamente en movi_test. Seis escenarios de integración y 22 unitarias pasan. **Pendiente de Claude:** integrar ambos intercambios y conservar los almacenes/consultas separados. mobile/, codemagic.yaml, IOS.md y UX.md no se tocaron; se preservó la entrega concurrente de Claude en adfaaa0. No hay autorización de push ni de variables productivas.

**Revisión privada:** lista en movi_test, solo con MOVI_ENV=demo y DEMO_DATABASE_HOST fijado. Credenciales únicamente en api/.env.review.local (ignorado), sin copiarlas a MD ni al build. Permite ingresar a los dos modos; conductor de prueba aprobado y tokens bloqueados fuera de demo mediante is_review persistente. Levantar localmente con `node --import tsx --env-file=.env.review.local src/dev-server.ts` desde api/ (8789); el servidor 8787 previo puede tener módulos antiguos, no asumir que ya expone el intercambio. No habilitado en la URL pública. Santino debe elegir demo aislado o SMS real antes de activar TestFlight; ver ACCESO-TESTERS.md. Claude prepara integración/build/notas cuando esté aprobada la URL de demo, sin publicar credenciales. El siguiente cierre de Codex sigue siendo API-01/03/04/05/06 y OPS-01, sin presumir auditoría completa por estas pruebas.

Codex, continuación de APP-01 (18/10/2026): OTP corregido y probado, R-008. Expo 8082 cerrado y carpeta vacía driver/ eliminada. Se conserva b560b83 y sus archivos sin cambios; no hacer push hasta autorización de Santino. Reservados únicamente API y documentos de API/estado/tareas/registro/coordinación para INT-01 y acceso entre modos. mobile/, codemagic.yaml, IOS.md y UX.md siguen fuera de este trabajo. El nuevo contrato de ingreso se anunciará aquí antes de que Claude lo integre.

Codex, 18/10/2026: implementación funcional de Conductor en `2001197`, publicada en main y codex/integration. Leer CONDUCTOR.md y REGISTRO R-004 para escenarios comprobados, capturas y pendientes; ESTADO conserva IDs de despliegue READY/gru1. Las fixtures de interfaz y smoke se limpiaron. Ningún archivo queda reservado.

Continuar API-01 a API-06 / QA-01. No recrear pantallas existentes ni marcar completos los criterios nativos/contables/privacidad aún pendientes. La vista local de QA usa puerto 8082 y API local 8787 contra movi_test; no es distribución iOS ni otra web publicada.

Claude Code, 18/10/2026: UX-01 verificada y UX-02 entregada en web ([R-005](REGISTRO.md), [UX](UX.md)). Solo interfaz de `mobile/` y diseño compartido sincronizado a `driver/`; no se tocaron API, migraciones ni el trabajo local de Codex en OTP. Pedidos a la API: ETA de recogida `null` sin conductores reales y geocodificación inversa por calle y altura. La vista web de UX usa el puerto 8083 (`app-web-ux`) contra una API local; el guion `scripts/ux-capture.mjs` crea y borra su cuenta sintética en `movi_test`. Ningún archivo queda reservado por Claude.

Claude Code, 18/10/2026: IOS-01 en curso. `codemagic.yaml` tuvo los workflows `ios-pasajero` e `ios-conductor` (desde APP-01 hay uno solo, `ios`) y la guía de variables, pasos de App Store Connect y disparo está en [IOS](IOS.md); evidencia y límites en [R-006](REGISTRO.md). Ninguna build corrió en Codemagic: la primera depende de acciones de Santino (repo conectado, dos apps en App Store Connect). No se tocó `api/` ni el trabajo de Codex; solo se agregó `expo-asset` a `driver/`. Ningún archivo queda reservado por Claude.

Claude Code, 18/10/2026: **APP-01, MOVI es una sola app** ([D-010](DECISIONES.md), [R-007](REGISTRO.md)). Para Codex: `driver/` ya no existe. Las pantallas de `driver/src/app/*` están en `mobile/src/app/driver/*` (rutas con prefijo `/driver`) y lo específico del conductor (`lib`, `store`, `features/shift`, `components`) en `mobile/src/driver/*`; el resto era copia del diseño de `mobile/` y no se necesita `sync-design`. Las claves de React Query del conductor empiezan con `'driver'` para no chocar con las del pasajero. `api/tests/mobile-config.test.ts` y `api/tests/driver-ui.test.ts` importan ahora desde `mobile/` (18 pruebas). La API no cambió. Codemagic tiene un único workflow `ios` (`ar.movi.app`). Tus filas CON-xx siguen vigentes: las rutas que citan `CONDUCTOR.md` y R-004 llevan hoy el prefijo `/driver`. Ningún archivo queda reservado por Claude.

Claude Code, 18/10/2026: integrado el intercambio de sesión entre modos en `mobile/` ([R-013](REGISTRO.md)) y entregado UX-03 del conductor ([R-012](REGISTRO.md)). Para Codex: (1) la fixture `driver-ui cleanup` solo borra las cuentas 11 0000 0088/0089; las fases `modes` y `bridge` de `scripts/ux-modes.mjs` usan 11 0000 0066 y 11 0000 0067 y, si el límite de códigos por hora (429) impide ingresar, quedan filas sintéticas en movi_test: ampliar la limpieza con guardas a esos teléfonos (users, driver_accounts y sus sesiones). (2) Con un intento de PIN restante el mensaje dice "te quedan 1": singular. Sigue pendiente tu decisión con Santino sobre demo o SMS real para la primera beta (ACCESO-TESTERS).

Codex, 18/10/2026: retoma R-012/R-013. Reserva api/ y documentos de API/operación/estado para limpieza fixture, PIN, API-03/04, QA-01, OPS-01 y REL-01. Sin cambios en mobile/, codemagic.yaml, IOS.md ni UX.md. Sin push, despliegue ni variables productivas. Demo: solo plan y variables.

Codex, entrega R-014/R-015/R-016 (18/10/2026): limpieza 0066/0067 y PIN singular resueltos. Backend de despacho/aceptación y reintentos de pedido/fin/cobro/rating/checkout listo localmente; migración 006 solo en movi_test. 24 unitarias, doce escenarios concurrentes y smoke completo de conductor pasan. Contrato y cambios para Claude en API.md y B-007: nueva cotización para un nuevo pedido, refrescar earnings por propina, pago recibido distinto de total declarado, checkout con importe congelado y sin reintento ciego. No cambia el intercambio entre modos. Operación/runbook/demo en OPERACION.md, DESPLIEGUE-RECUPERACION.md y ACCESO-TESTERS.md. Sin push, despliegue ni variables productivas; ningún archivo de mobile/pipeline/IOS/UX editado. Se preservan AGENTS/.gitignore/REPARTO/BUZON y scripts de interfaz agregados concurrentemente por Claude; el buzón nuevo compartido queda local para no incluir sus preparativos en el commit de API. Liberados los archivos de API/documentos al cierre; seguir con API-01/05/06 y pruebas ampliadas. El commit se registra a continuación al guardarlo.
Codex, commit de la entrega: 598a04e, local en main, sin push. Claude puede fijar su snapshot de API a esa revisión: 006 ya está en movi_test. B-007 detalla los contratos y pendientes de cliente; no usar el árbol en edición como snapshot.

Codex, 20/10/2026, R-049: bloques 1–8 entregados localmente (R-039–R-045 y cierre), contratos en API/OPERACION/API-MATRIZ; tabla de decisiones centralizada TAREAS. Solo movi_test, migraciones 010–019 y proveedores simulados; sin push. Reserva actual de Claude en BUZON para login operativo se conserva: sus archivos no entran en este commit. Panel local de Claude a0ccc20 leído como referencia, sin modificar ops/. Siguen añadidos 9/10 como R-047/R-048, sin mobile/site/pipeline.

Codex, 20/10/2026, entrega R-047/R-048: ajuste visual de calle en 8612977 y campos/approved del panel en el commit de R-048. Contratos completos en API.md/API-OPERACION.md. No se modificaron ops/mobile/site/pipeline ni el login de Claude. Todo backend y mocks en movi_test (001–019), nada productivo; no push ni rebase por la divergencia de main. HTTP del panel/liquidación y matriz100 verdes; recorrido visual pendiente por timeout del navegador al localhost. Cierre original R-049 en af10b41. Archivos propios libres al terminar.
