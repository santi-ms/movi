# Estado de MOVI

Última actualización: 18 de octubre de 2026, Argentina. Responsable: Codex.

## Etapa cerrada: consolidación y entornos

BASE-01/02/03 y ENT-01/02/03 tienen evidencia en [REGISTRO R-003](REGISTRO.md). Trabajo técnico publicado: commit `cae81b7`. La app Conductor heredada quedó guardada en Git, sin presentar sus pantallas pendientes como terminadas.

| Área | Estado comprobado | Límites |
| --- | --- | --- |
| Pasajeros | Flujo de API con simulador pasó; recorrido web completo con capturas claro/oscuro/compacto y 16 correcciones de UX ([R-005](REGISTRO.md), [UX](UX.md)) | Sin build nativa ni prueba entre teléfonos; UX-02 cierra con API-01 y evidencia nativa |
| Conductor | Rutas faltantes implementadas; ingreso/registro/recuperación/PIN/chat/fin/efectivo/historial/cuenta probados en web contra movi_test | Falta matriz nativa, concurrencia y auditoría de pagos/privacidad; ver CONDUCTOR.md |
| API | Producción y preview READY en gru1; salud y consulta a Neon responden 200 | Auditoría/concurrencia, pagos/SMS/push reales pendientes |
| Configuración | Production seguro, desarrollo/test separados, preview de rama aislado | No es habilitación comercial ni certificación de tiendas |
| Datos de prueba | Nueva base movi_test en rama movi-integration, migraciones 001–004 desde cero | Se comparte entre desarrollo/preview/smoke; no correr ensayos que escriben durante uso de otros testers |
| Calidad | 20 pruebas sin DB; smoke conductor ampliado pasó; inventario de 53 rutas y capturas web; tokens con contraste WCAG AA medido | Smoke in-process no prueba dispositivos ni concurrencia; lector/texto ampliado pendientes (UX-04) |
| Expo | Config público de ambas apps resuelto con URL/IDs correctos; typecheck, lint, `expo-doctor` y `expo export --platform ios` pasan en las dos | Sin build firmada, TestFlight ni aprobación de tienda |
| Pipeline iOS | `codemagic.yaml` con `ios-pasajero` y `ios-conductor` validado contra el esquema oficial; `expo prebuild` en Linux genera `ar.movi.app` y `ar.movi.conductor` ([IOS](IOS.md), [R-006](REGISTRO.md)) | Ninguna build corrió en Codemagic; faltan apps en App Store Connect y repo conectado; sin firma ni instalación probadas |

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
