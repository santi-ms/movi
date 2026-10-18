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
