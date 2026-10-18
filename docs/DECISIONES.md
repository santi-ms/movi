# Decisiones del proyecto

## D-001 — Producto y plataformas

Confirmado por Santino, 17/10/2026. MOVI incluye pasajeros, conductores y operación, con UX/UI profesional. Primero App Store; después Play Store. PLAN define alcance/puertas y distingue expansiones de implementación existente.

## D-002 — Hosting y región

Confirmado por Santino y verificado, 17/10/2026. API en Vercel, equipo KodoLab, ejecución São Paulo (`gru1`); base existente en Neon. No migrar API a Neon Functions por problemas de conexión. El build puede ejecutarse en otra región; verificar región efectiva de funciones/despliegue.

## D-003 — Stack y diseño existentes

Base observada, criterio de continuidad: Expo/React Native + TypeScript + Expo Router en ambas apps; Hono/Neon en API. `mobile/` es fuente visual copiada a `driver/` por script. Evaluar divergencia/impacto en builds antes de extraer paquetes comunes. Detalles reversibles se resuelven con criterio técnico.

## D-004 — Documentación compartida

Solicitado por Santino, 17/10/2026. Plan, estado, tareas, evidencia y decisiones viven en el repositorio; AGENTS/CLAUDE apuntan a las mismas fuentes. Actualizar cada entrega sin secretos/datos personales.

## D-005 — Demo y lanzamiento

Hecho actual y criterio de calidad: el primer despliegue conserva configuración de desarrollo/simulación. ENT-01 separa entornos y añade guardas antes de beta externa. No activar cobros/SMS reales sin proveedor y reglas, ni presentar simulación como viajes reales.

## D-006 — Entornos aislados y defaults seguros

Adoptada técnicamente por Codex, 18/10/2026, dentro del plan autorizado. Desarrollo e integración usan una base nueva movi_test en una rama de Neon, no la copia de datos del padre. Credenciales privadas fuera de Git; el destino autorizado de pruebas guarda solo identificadores/hostname/nombre de base públicos.

Producción no permite OTP de desarrollo, autoaprobación general ni conductores simulados. Demo requiere modo y teléfonos explícitos. Preview de integración usa variables de rama y secreto propio sin alterar la clave de producción. La ausencia de proveedor SMS es un pendiente de integración, no motivo para devolver códigos de login en producción.

El cambio de foreground se conserva en una migración 004 compatible, sin reescribir el historial 003. Los smoke secuenciales no certifican concurrencia ni comportamiento nativo.

## D-007 — Entrega funcional de Conductor y alcance financiero

Adoptada por Codex, 18/10/2026, dentro del plan autorizado. Mantener Expo Router y componentes compartidos; proteger rutas según sesión/ficha/aprobación y reconciliar el perfil con el servidor. El borrador pertenece a una sola cuenta y el OTP no se persiste.

Historial separado, propio y paginado por fecha/ID; el cursor preserva la precisión de PostgreSQL para no omitir filas. Los importes se presentan como actividad, con tarifa/propina/estado separados, sin inventar comisiones ni liquidación. Soporte/documentos requieren canales confirmados mediante configuración pública; retirar los placeholders heredados. La revisión nativa y la auditoría financiera/privacidad mantienen sus criterios pendientes.

## D-008 — Accesibilidad y veracidad en la interfaz del pasajero

Adoptada por Claude Code, 18/10/2026, dentro del plan autorizado (UX-01/UX-02). Los tokens de color cumplen WCAG AA medido (texto 4.5:1, controles 3:1); se cambian en `mobile/` y se copian a Conductor con `sync-design`. Sin ubicación real no se cotiza ni se pide un viaje hasta que el pasajero elija el punto de partida. Soporte y documentos legales del pasajero llegan por `EXPO_PUBLIC_*`, igual que en Conductor (D-007): sin valor no se muestran. La app acepta `pickupEtaMin: null` para que la API pueda dejar de estimar llegadas sin conductores.

Verificación: [UX](UX.md) y REGISTRO R-005. Sustituye a: nada.

## D-009 — Pipeline iOS: configuración versionada y sin revisión beta automática

Adoptada por Claude Code, 18/10/2026, dentro de IOS-01. Se reutiliza Codemagic y el flujo probado de Piki. Cada app tiene su workflow (`ios-pasajero`, `ios-conductor`) con pasos compartidos por anclas YAML y filtros `when` por carpeta. La URL pública de la API (`EXPO_PUBLIC_API_URL`) se fija en `vars` del yaml y un primer paso la valida, porque `expo prebuild` no ejecuta la guarda de `app.config.ts`; el único secreto es `CERTIFICATE_PRIVATE_KEY` (grupo `default`, compartido con Piki). Se retira el grupo `movi`.

`submit_to_testflight: false`: el `.ipa` se sube y queda para testers internos sin enviar a Apple una app que todavía no tiene información de prueba ni forma de ingresar sin SMS; pasar a `true` en IOS-02. Alternativas: grupo de variables en la UI (descartado, la URL no es secreta y conviene revisarla en Git) y `submit_to_testflight: true` como Piki (descartado hasta tener grupo externo e información de prueba). Consecuencia: `expo-asset` pasa a dependencia directa de Conductor, requerida por `expo-audio` según `expo-doctor`.

Verificación: [IOS](IOS.md) y REGISTRO R-006. Sustituye a: nada.

## Plantilla de nueva decisión

```text
ID / fecha / estado (propuesta, adoptada, sustituida):
Contexto / decisión / alcance:
Alternativas / consecuencias / verificación:
Origen: instrucción de Santino o elección técnica del agente.
Sustituye a:
```
