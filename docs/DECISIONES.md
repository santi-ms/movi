# Decisiones del proyecto

## D-001 — Producto y plataformas

Confirmado por Santino, 17/10/2026. MOVI incluye pasajeros, conductores y operación, con UX/UI profesional. Primero App Store; después Play Store. PLAN define alcance/puertas y distingue expansiones de implementación existente.

## D-002 — Hosting y región

Confirmado por Santino y verificado, 17/10/2026. API en Vercel, equipo KodoLab, ejecución São Paulo (`gru1`); base existente en Neon. No migrar API a Neon Functions por problemas de conexión. El build puede ejecutarse en otra región; verificar región efectiva de funciones/despliegue.

## D-003 — Stack y diseño existentes

Base observada, criterio de continuidad: Expo/React Native + TypeScript + Expo Router en ambas apps; Hono/Neon en API. Hasta D-010 `mobile/` fue la fuente visual copiada a `driver/` por script; hoy es una sola app. Evaluar divergencia/impacto en builds antes de extraer paquetes comunes. Detalles reversibles se resuelven con criterio técnico.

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

Adoptada por Claude Code, 18/10/2026, dentro del plan autorizado (UX-01/UX-02). Los tokens de color cumplen WCAG AA medido (texto 4.5:1, controles 3:1); se cambian en `mobile/` y valen para los dos modos de la app. Sin ubicación real no se cotiza ni se pide un viaje hasta que el pasajero elija el punto de partida. Soporte y documentos legales del pasajero llegan por `EXPO_PUBLIC_*`, igual que en Conductor (D-007): sin valor no se muestran. La app acepta `pickupEtaMin: null` para que la API pueda dejar de estimar llegadas sin conductores.

Verificación: [UX](UX.md) y REGISTRO R-005. Sustituye a: nada.

## D-009 — Pipeline iOS: configuración versionada y sin revisión beta automática

Adoptada por Claude Code, 18/10/2026, dentro de IOS-01. Se reutiliza Codemagic y el flujo probado de Piki. Cada app tiene su workflow (`ios-pasajero`, `ios-conductor`) con pasos compartidos por anclas YAML y filtros `when` por carpeta. La URL pública de la API (`EXPO_PUBLIC_API_URL`) se fija en `vars` del yaml y un primer paso la valida, porque `expo prebuild` no ejecuta la guarda de `app.config.ts`; el único secreto es `CERTIFICATE_PRIVATE_KEY` (grupo `default`, compartido con Piki). Se retira el grupo `movi`. (D-010 deja un solo workflow, `ios`.)

`submit_to_testflight: false`: el `.ipa` se sube y queda para testers internos sin enviar a Apple una app que todavía no tiene información de prueba ni forma de ingresar sin SMS; pasar a `true` en IOS-02. Alternativas: grupo de variables en la UI (descartado, la URL no es secreta y conviene revisarla en Git) y `submit_to_testflight: true` como Piki (descartado hasta tener grupo externo e información de prueba). Consecuencia: `expo-asset` pasa a dependencia directa de Conductor, requerida por `expo-audio` según `expo-doctor`.

Verificación: [IOS](IOS.md) y REGISTRO R-006. Sustituye a: nada.

## D-010 — Una sola app con modo pasajero y modo conductor

Adoptada por Claude Code por instrucción de Santino, 18/10/2026 ("unificar todo"), después de comparar la carga de publicar dos apps (dos fichas, dos revisiones de Apple, dos pruebas en Play) con la de una. Para Play, la [ayuda oficial de Google](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en-GB) exige a las cuentas personales nuevas una prueba cerrada de 12 testers durante 14 días antes de pedir producción; no se confirmó si se repite por app ni si las cuentas de organización quedan exentas (verificar en la consola antes de AND-03).

**Decisión.** El conductor deja de ser una app (`driver/`, `ar.movi.conductor`) y pasa a ser un modo de `mobile/` (`ar.movi.app`): pantallas en `src/app/driver` (rutas `/driver/...`) y módulos propios en `src/driver`. Cada modo conserva su sesión (la API ya separa cuentas de pasajero y de conductor; no se cambió) y sus consultas, con prefijo `driver` en las claves de React Query. Comparten tema, componentes, mapa, apariencia y el cliente de errores. El modo elegido se guarda en preferencias y se vuelve a él al abrir. Cambiar a pasajero desconecta al conductor de los pedidos y se bloquea con un viaje activo o un cobro pendiente. El permiso de ubicación "Siempre" se declara para toda la app pero se pide solo en modo conductor.

**Alternativas.** Dos apps: permisos y releases separados, pero el doble de fichas y revisiones para una sola persona; descartada. Es reversible: si el volumen lo justifica se puede volver a separar.

**Consecuencias.** Un solo Bundle ID, un solo `app.config.ts` y un solo workflow de Codemagic (`ios`). Apple revisará una app con ubicación en segundo plano: las notas de revisión tienen que explicar los dos modos y dar acceso de prueba a ambos (IOS-04). Un arreglo del modo conductor obliga a publicar la app de todos. Una misma persona tiene sesión de pasajero y de conductor por separado (dos códigos SMS); unificar el ingreso requiere cambios de API y queda pendiente.

Verificación: REGISTRO R-007. Sustituye a: la parte de D-003 sobre apps separadas con diseño copiado, y a la de D-009 sobre un workflow por app.

## D-011 — Una verificación reciente, dos sesiones y revisión aislada

Adoptada técnicamente por Codex, 18/10/2026, a pedido de Santino tras APP-01. Conservar las sesiones separadas de D-010 y reutilizar su teléfono verificado durante diez minutos mediante intercambio autenticado. No se acepta teléfono/rol del cliente, no se renueva la verificación al intercambiar y no se eleva la aprobación del conductor. Alternativas: consumir otra vez el OTP (descartada: rompe un solo uso) o un token único para ambos roles (descartada: mezcla permisos y cambia más el cliente). Claude integra el contrato de API.md.

La cuenta de revisión de conductor existe solo en demo aislado, con marca persistente en las cuentas y rechazo fuera de demo aun sin variables privadas. No se usa REVIEW_PHONE de pasajero para autoaprobar conductores en producción. Se recomienda demo aislado para la primera revisión y SMS real para validar teléfonos reales; **la elección y la activación de entornos/variables/build siguen pendientes de Santino**. Ningún push ni cambio productivo autorizado por esta decisión técnica. Evidencia: R-011.

## Plantilla de nueva decisión

```text
ID / fecha / estado (propuesta, adoptada, sustituida):
Contexto / decisión / alcance:
Alternativas / consecuencias / verificación:
Origen: instrucción de Santino o elección técnica del agente.
Sustituye a:
```
