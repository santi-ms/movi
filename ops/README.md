# Panel de operación de MOVI (`ops/`)

Panel web interno para el equipo: aprobar conductores, buscar viajes y atender soporte, registrar incidentes, ver métricas y calcular liquidaciones. Es de Claude Code (interfaz); la API es de Codex ([API-OPERACION](../docs/API-OPERACION.md) y [OPERACION](../docs/OPERACION.md)). **Publicado el 20/10/2026 en https://ops.moviapp.ar** (proyecto `movi-ops` de Vercel) y conectado a la API de producción, que ya tiene las rutas de operación (migraciones 010 a 019) y el ingreso de operadores con Google encendido para la cuenta de Santino ([OPERADORES-ALTA](../docs/OPERADORES-ALTA.md)). En local corre contra la API de pruebas.

## Qué tiene

| Sección | Qué hace | Quién puede |
| --- | --- | --- |
| **Conductores** | Cola de pendientes y listas por estado, búsqueda por nombre o patente, ficha con celular de contacto (aclara si está verificado), vehículo y documentos, y decisión con motivo (aprobar, rechazar, suspender) | Ver: todos. Decidir: revisor y administrador |
| **Viajes** | Búsqueda por estado, fechas e identificador; línea de tiempo; reasignar, cancelar o marcar resuelto con motivo; ver los teléfonos con un motivo auditado; registrar un incidente | Ver: todos. Acciones: revisor y administrador. Teléfonos: administrador |
| **Incidentes** | Cola por estado y gravedad, notas internas, cambio de estado con motivo, alta de incidentes | Ver: todos. Escribir: revisor y administrador |
| **Métricas** | Pedidos, cancelación, viajes sin conductor, tiempos, recorrido, dinero por medio de pago y personas; por día, semana o mes (hora de Argentina) | Todos |
| **Liquidación** | Períodos por conductor (borrador, cerrado, ajustado), cierre inmutable, ajustes manuales con clave de idempotencia, exportación CSV y reglas de comisión versionadas | Administrador |
| **Auditoría** | Quién hizo qué y por qué | Administrador |

Reglas de interfaz que siguen el contrato: los motivos obligatorios tienen su mínimo de caracteres, los importes de liquidación van en centavos y se muestran en pesos, la comisión **no tiene valor por defecto** (sin una regla vigente no se puede cerrar un período), el panel solo calcula y exporta: **no mueve dinero**.

## Cómo se usa (desarrollo)

```bash
cd ops
npm install
npm run dev        # http://localhost:5174 (también la configuración `ops` de .claude/launch.json)
npm run build      # genera dist/ (sitio estático, unos 21 KB comprimidos)
npm run typecheck
```

En desarrollo el panel ofrece el **servidor** (por defecto `http://localhost:8788`) y un **token de operador**; si se define `VITE_GOOGLE_CLIENT_ID` (ID de cliente web de Google) muestra además "Continuar con Google". **En la build publicada solo se entra con Google** (el token pegado a mano se desactiva salvo `VITE_ALLOW_TOKEN_LOGIN=true`). El token vive solo en la pestaña (`sessionStorage`) y se borra al salir o al vencer la sesión (401). Para pruebas locales, la API crea una sesión de operador de ensayo con `node --import tsx scripts/run-integration.ts operator admin` (o `viewer` / `reviewer`) desde `api/`, solo en `movi_test`; la credencial queda en `api/.env.ops-<rol>.local` (ignorado por Git). No pegar ese token en chats ni documentos.

`VITE_API_URL` cambia el servidor por defecto al compilar.

## Qué falta para usarlo en producción

1. **Alta de operadores:** el ingreso con Google ya está implementado y probado en la API y en el panel, pero apagado en producción. Pasos, variables y qué tiene que hacer cada uno en [OPERADORES-ALTA](../docs/OPERADORES-ALTA.md). Falta el ID de cliente web de Google, el identificador de Google de Santino y desplegar.
2. **Publicación:** proyecto aparte en Vercel (carpeta raíz `ops/`, salida `dist`), con protección de Vercel activada. `vercel.json` ya agrega `noindex`, `X-Frame-Options: DENY` y una política de seguridad de contenido que solo permite hablar con la API de MOVI. Crear el proyecto es una decisión de Santino.
3. **API desplegada:** las rutas de operación están en commits locales de Codex con migraciones 010 a 019 que producción todavía no tiene; el panel no sirve en producción hasta que eso se suba (con la migración primero).
4. **Pedidos a la API** que el panel ya necesita, anotados en el bloque 10 de [ENCARGO-CODEX](../docs/ENCARGO-CODEX.md): el listado de conductores debe incluir `driver_id` (la liquidación y los viajes usan ese identificador y no el de la cuenta) y la aprobación necesita su propio código de motivo (hoy el panel manda `other` con una nota).

## Verificación

`npm run typecheck` y `npm run build` limpios; recorridos en un navegador contra la API de pruebas con una sesión de administrador de ensayo: aprobar, suspender y volver a aprobar a un conductor de prueba (y ver el cambio desde la API del conductor), buscar un viaje por identificador, ver la línea de tiempo y los teléfonos, registrar un incidente, cancelar el viaje desde soporte y comprobarlo desde la API del pasajero, notas y estado de incidentes, validaciones de liquidación y de la regla de comisión (sin enviar), métricas y auditoría. Sin errores de consola. También con una sesión de **solo lectura** (el menú no muestra Liquidación ni Auditoría, el celular sale enmascarado, no hay botones de decisión y la API responde 403 a la auditoría) y en **390 px de ancho** sin desborde horizontal. No se crearon reglas ni períodos de liquidación reales para no dejar datos en la base de pruebas compartida: el cierre, los ajustes y el CSV de la liquidación quedan sin probar con datos hasta que haya una regla de comisión aprobada. Falta probarlo en la build de producción publicada y con lector de pantalla.
