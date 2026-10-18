# Trabajo entre Santino, Codex y Claude Code

## Contexto compartido

Los chats explican intención; el repositorio conserva lo necesario para continuar. AGENTS aplica a ambas IAs y CLAUDE dirige a la misma documentación. Evitar planes divergentes en carpetas específicas de cada herramienta.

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

Codex, continuación de APP-01 (18/10/2026): OTP corregido y probado, R-008. Expo 8082 cerrado y carpeta vacía driver/ eliminada. Se conserva b560b83 y sus archivos sin cambios; no hacer push hasta autorización de Santino. Reservados únicamente API y documentos de API/estado/tareas/registro/coordinación para INT-01 y acceso entre modos. mobile/, codemagic.yaml, IOS.md y UX.md siguen fuera de este trabajo. El nuevo contrato de ingreso se anunciará aquí antes de que Claude lo integre.

Codex, 18/10/2026: implementación funcional de Conductor en `2001197`, publicada en main y codex/integration. Leer CONDUCTOR.md y REGISTRO R-004 para escenarios comprobados, capturas y pendientes; ESTADO conserva IDs de despliegue READY/gru1. Las fixtures de interfaz y smoke se limpiaron. Ningún archivo queda reservado.

Continuar API-01 a API-06 / QA-01. No recrear pantallas existentes ni marcar completos los criterios nativos/contables/privacidad aún pendientes. La vista local de QA usa puerto 8082 y API local 8787 contra movi_test; no es distribución iOS ni otra web publicada.

Claude Code, 18/10/2026: UX-01 verificada y UX-02 entregada en web ([R-005](REGISTRO.md), [UX](UX.md)). Solo interfaz de `mobile/` y diseño compartido sincronizado a `driver/`; no se tocaron API, migraciones ni el trabajo local de Codex en OTP. Pedidos a la API: ETA de recogida `null` sin conductores reales y geocodificación inversa por calle y altura. La vista web de UX usa el puerto 8083 (`app-web-ux`) contra una API local; el guion `scripts/ux-capture.mjs` crea y borra su cuenta sintética en `movi_test`. Ningún archivo queda reservado por Claude.

Claude Code, 18/10/2026: IOS-01 en curso. `codemagic.yaml` tuvo los workflows `ios-pasajero` e `ios-conductor` (desde APP-01 hay uno solo, `ios`) y la guía de variables, pasos de App Store Connect y disparo está en [IOS](IOS.md); evidencia y límites en [R-006](REGISTRO.md). Ninguna build corrió en Codemagic: la primera depende de acciones de Santino (repo conectado, dos apps en App Store Connect). No se tocó `api/` ni el trabajo de Codex; solo se agregó `expo-asset` a `driver/`. Ningún archivo queda reservado por Claude.

Claude Code, 18/10/2026: **APP-01, MOVI es una sola app** ([D-010](DECISIONES.md), [R-007](REGISTRO.md)). Para Codex: `driver/` ya no existe. Las pantallas de `driver/src/app/*` están en `mobile/src/app/driver/*` (rutas con prefijo `/driver`) y lo específico del conductor (`lib`, `store`, `features/shift`, `components`) en `mobile/src/driver/*`; el resto era copia del diseño de `mobile/` y no se necesita `sync-design`. Las claves de React Query del conductor empiezan con `'driver'` para no chocar con las del pasajero. `api/tests/mobile-config.test.ts` y `api/tests/driver-ui.test.ts` importan ahora desde `mobile/` (18 pruebas). La API no cambió. Codemagic tiene un único workflow `ios` (`ar.movi.app`). Tus filas CON-xx siguen vigentes: las rutas que citan `CONDUCTOR.md` y R-004 llevan hoy el prefijo `/driver`. Ningún archivo queda reservado por Claude.
