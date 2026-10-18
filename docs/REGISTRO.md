# Registro de trabajo y evidencia

## R-001 — API importada y desplegada

17/10/2026, Argentina. Codex. Autorización: importar GitHub y conservar São Paulo.

- Importación de `santi-ms/movi` en KodoLab como `movi`, raíz `api`, Hono, región `gru1`.
- Diez variables cargadas para preview/production; valores secretos excluidos de documentos.
- API pública sin exigencia de login Vercel; las rutas de usuario mantienen autenticación de la aplicación.
- Primer build produjo salida vacía/404; al seleccionar Hono se diagnosticó ausencia de importación directa en entrypoint.
- Ajuste solo en `api/src/index.ts`; TypeScript pasó; commit `121fc30` subido a main.
- Push disparó automáticamente `dpl_4Xk8EdZKPYDWEoktABWzbkyha7NN`, READY y `regions: [gru1]`.
- GET público `/health`: 200, `ok: true`. GET `/v1/cities/resolve` con coordenadas de Oberá: 200, ciudad `obera`, consultando Neon.
- Sin pruebas aquí de viajes completos, pagos, SMS, builds ni tracking físico. Cambios locales heredados preservados.

## R-002 — Plan y continuidad entre IAs

17/10/2026, Argentina. Codex. Tarea DOC-01.

- Instrucciones AGENTS/CLAUDE, estado verificable, plan por etapas, backlog con dependencias/autonomía, estándar UX/UI, matriz de pruebas, decisiones y coordinación.
- README actualizado para incluir Conductor, enlazar documentos y distinguir implementación de verificación.
- Inventario contrastado de rutas/scripts/configuración y Git: Conductor tiene tres archivos de rutas, aún incompleto.
- Verificación documental: enlaces relativos, existencia de archivos, IDs/dependencias, ausencia de ciclos y diff sin errores de whitespace. Sin scripts contra la base ni cambios funcionales en esta entrega.
- Próximas tareas: BASE-01, ENT-01/ENT-02 y BASE-02; luego CON-01.

## Plantilla

```text
ID / fecha local / responsable / tarea:
Problema / resultado / archivos / commit / despliegue:
Verificación: comando o escenario, entorno, resultado.
Límites de la evidencia / pendientes / próximo paso:
```
