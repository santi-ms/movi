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

## R-003 — Consolidación, configuración segura y pruebas aisladas

18/10/2026, Argentina. Codex. BASE-01/02/03, ENT-01/02/03. Etapa cerrada. Alcance revisado: trabajo local heredado de Conductor y API, entorno, migraciones, scripts y documentación. Código publicado: cae81b7.

- Se consolidó el scaffold de Conductor sin afirmar que sus pantallas faltantes estén listas. Lint directo de ambas apps y TypeScript pasaron; `expo lint` también pasó con modo offline/telemetría desactivada. Se agregó un comando directo reproducible `lint:offline`.
- Inventario generado de 52 rutas y contrato/respuestas/estados/límites en API.md. Comprobación de inventario reproducible con `node scripts/document-api.mjs --check`.
- Configuración API separa development/test/demo/production, con defaults seguros para Vercel, rechazo de flags de desarrollo en producción, validación al arrancar y restricción explícita de teléfonos demo.
- Validación de URL de ambas apps exige HTTPS público para distribución, sin credenciales/parámetros; Expo config público de ambas apps se resolvió con URL y bundle IDs correctos. Esto no es una compilación nativa.
- Rama Neon `movi-integration` y base nueva `movi_test`, inicializada desde cero con 001–004. No copia usuarios/sesiones. Desarrollo y smoke apuntan allí, con archivos privados ignorados.
- `003` vuelve a su versión histórica; `004` incorpora el cambio heredado de presencia foreground de forma compatible con bases que ya tienen la columna. Main ya tiene esa columna/vista, constatado por SQL de lectura; el registro de 004 en main queda para el procedimiento de migración API-06.
- 16 pruebas automáticas sin base: configuración segura, guardas de destino, URL de ambas apps y rechazo de ingreso demo/producción sin tocar SQL.
- Smoke de pasajero pasó en la rama aislada; smoke pasajero–conductor pasó en la base nueva: alta, rechazo, aceptación, ubicación, llegada, PIN inválido/válido, chat, finalización, cobro ficticio, ganancias, fallback y limpieza.
- En la base nueva el fallback expuso una fragilidad del smoke heredado (pausa fija de 3,5 s + una lectura). Se cambió por consultas con límite de 20 s y pasó. No se cambió el backend para esconder ese fallo.
- La revisión automática rechazó cambiar el alcance/valor de SECRET_KEY de producción por riesgo de afectar autenticación. Se conservaron su ID y alcance; preview usa nuevas variables de rama con secreto propio y base movi_test.
- También se rechazó crear un despliegue sin target explícito y luego con staging. Se contrastó la referencia oficial https://vercel.com/docs/rest-api/deployments/create-a-new-deployment: omitir target crea preview; el literal preview devuelve 400 y staging puede asignar un alias distinto. Con esa evidencia se autorizó la solicitud de preview sin aliases/settings de producción, desde codex/integration.
- Producción dpl_HTe4UVKzFSLemTC3s1WTZjBxeZmK y preview dpl_DNp12Lh64dkQqd8pRiPWFn7ocfaX: READY, gru1, commit cae81b7. Salud de ambos y resolución de ciudad en Neon: 200. Preview tiene target null y alias exclusivo de rama; producción conserva su URL.
- Inicio OTP público de pasajero/conductor: 501 sms_not_configured; flota cercana pública sin simuladores (cero conductores en la comprobación). No se generaron cuentas ni SMS en esas comprobaciones públicas.
- No se verificaron teléfonos, builds firmadas, SMS real, Mercado Pago real ni entrega push. Las tareas de seguridad/concurrencia siguen pendientes.

## Plantilla de nueva entrega

```text
ID / fecha local / responsable / tarea:
Problema / resultado / archivos / commit / despliegue:
Verificación: comando o escenario, entorno, resultado.
Límites de la evidencia / pendientes / próximo paso:
```
