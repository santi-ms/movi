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

## Plantilla

```text
ID / fecha / estado (propuesta, adoptada, sustituida):
Contexto / decisión / alcance:
Alternativas / consecuencias / verificación:
Origen: instrucción de Santino o elección técnica del agente.
Sustituye a:
```
