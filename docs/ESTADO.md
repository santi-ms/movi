# Estado de MOVI

Última actualización: 17 de octubre de 2026, hora de Argentina. Responsable del registro: Codex.

## Resumen verificable

| Área | Estado | Evidencia y límite |
| --- | --- | --- |
| Pasajeros (`mobile/`) | Flujo amplio implementado | Pantallas de ingreso, mapa, pedido, viaje, chat, historial, pago y cuenta presentes. No se verificó en teléfonos en esta sesión. |
| Conductores (`driver/`) | Implementación parcial local | Solo existen como rutas `index.tsx`, `_layout.tsx` y `home.tsx`. Hay paneles de viaje, clientes API, sesión y tracking; faltan rutas referenciadas. |
| Backend (`api/`) | Publicado; revisión funcional pendiente | `/health` devuelve 200 y `{ok:true}`; resolver ciudad consultó Neon y devolvió Oberá. Esto no prueba un viaje completo. |
| Vercel | Importado desde GitHub | Equipo KodoLab; proyecto `movi`; raíz configurada `api`; framework Hono; despliegue efectivo `READY`, región `gru1`. |
| GitHub | `santi-ms/movi`, rama `main` | Push de `121fc30` generó despliegue automático y exitoso. |
| TypeScript | Pasó en las tres partes durante la revisión inicial | API volvió a pasar tras ajustar el entrypoint. Es evidencia puntual, repetir tras cambios de código. |
| Lint de apps | Sin resultado verificado | Los comandos quedaron sin devolver resultado y se interrumpieron. Investigar antes de dar por cerrada la calidad. |
| iOS/Android | Configuración presente | Sin evidencia aquí de compilación firmada, instalación, TestFlight ni publicación. |

API pública: https://movi-kodo-lab.vercel.app

Panel: https://vercel.com/kodo-lab/movi

Proyecto Vercel: `prj_h24gpJpeAPlh9h5XJKo8MMfRe0DF`. Equipo: `team_7VtfururIjQqkPTafJarlUlk`.

Despliegue verificado: `dpl_4Xk8EdZKPYDWEoktABWzbkyha7NN`, commit `121fc30c4b50e81d286c3f770e30418b7a424d31`.

## Configuración actual: demo pública

Se cargaron diez variables desde la preparación local, incluyendo `PUBLIC_BASE_URL`. Nunca registrar aquí sus valores secretos. Están habilitados `OTP_DEV_MODE`, `SIMULATED_DRIVERS` y `DRIVER_AUTO_APPROVE`; cobertura abierta y simulación acelerada. No es una configuración apta para pasajeros/conductores externos o cobros reales. La tarea ENT-01 debe separar entornos y definir el acceso al demo antes de ampliar las pruebas.

El acceso público a la API no exige sesión Vercel; la autenticación de usuarios corresponde a la propia API. No se verificaron SMS reales, Google Maps, Mercado Pago real ni notificaciones push. Las apps aún deben confirmar su URL efectiva en builds y desarrollo.

## Diferencia local / GitHub

Antes de esta planificación quedaron modificaciones locales en:

- `api/db/migrations/003_drivers.sql`
- `api/package.json`
- `api/src/routes/driver.ts`
- `api/scripts/smoke-driver.ts` (sin seguimiento)
- `driver/` (sin seguimiento)

Se preservaron. Parte de la API de conductor ya existe en Git, pero estos cambios y la app Conductor no están incluidos en el commit desplegado. No afirmar que Vercel sirve exactamente el árbol local. Confirmar siempre con `git status`, diff y SHA remoto.

## Pendientes principales

1. Revisar/preservar el trabajo local y cerrar una base verificable.
2. Separar pruebas de operación real y proteger el demo de uso externo accidental.
3. Completar ingreso, registro, aprobación, PIN, chat, cuenta, ganancias e historial de Conductor.
4. Verificar viaje entre ambas apps, recuperación de estado y concurrencia.
5. Completar servicios reales y una herramienta interna de operación.
6. Validar UX/UI, accesibilidad y comportamiento nativo con evidencia visual y dispositivos.
7. Preparar beta iOS, piloto y requisitos vigentes de tiendas; después Android.

## Incertidumbres que no se deben convertir en hechos

- El historial de Claude reportó pruebas de punta a punta; no se dispone aquí de su evidencia detallada ni del entorno exacto.
- La base y migración `003` necesitan contraste antes de ejecutar cambios; no se ha auditado el esquema remoto en esta planificación.
- Los assets, políticas, soporte, cuentas de distribución y firma necesitan verificación. Un archivo de configuración no demuestra que la cuenta o integración esté operativa.
