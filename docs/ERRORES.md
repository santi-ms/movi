# Errores de la app: cómo nos enteramos

21/10/2026, Claude Code ([R-066](REGISTRO.md)). Para saber cuándo algo se rompe en el teléfono de alguien sin sumar un proveedor externo, la app avisa a la API y operación lo ve agrupado en el panel. Los cuelgues nativos (la app que se cierra sola) los reporta Apple gratis.

## Decisión (Santino, 21/10/2026)

**Propio + reportes de Apple**, no Sentry. Ventajas: ningún proveedor nuevo, la política de privacidad solo suma un párrafo y no hace falta una build con otro módulo nativo. Si más adelante hace falta más detalle (alertas, pilas con símbolos, cuelgues nativos), Sentry se puede sumar encima sin sacar esto.

## Qué manda la app

`mobile/src/lib/error-report.ts`. Se engancha al cargar la app (`installErrorReporting` en `app/_layout.tsx`):

| Qué | Cómo se detecta | `kind` |
| --- | --- | --- |
| Error de JavaScript sin atrapar | `ErrorUtils.setGlobalHandler` (se llama también al manejador anterior) | `js_error` (con `fatal` si cierra la app) |
| Promesa rechazada sin atender | `HermesInternal.enablePromiseRejectionTracker`, solo en builds | `unhandled_rejection` |
| Pantalla que se rompe al dibujarse | `ErrorBoundary` de Expo Router en el layout raíz: se muestra "Algo salió mal / Reintentar" en vez de una pantalla en blanco | `render_error` |

Cuerpo: tipo, `fatal`, mensaje (900 caracteres), pila (7.500), **pantalla sin ids** (`/driver/activity/:id`), modo (`rider`/`driver`), plataforma y versión. **Nunca** sesión, usuario, cuenta, teléfono ni identificador del dispositivo.

- **Se descartan** los errores de la API (red, 4xx): el servidor ya los conoce. Un error de dibujo siempre se manda.
- **Tope por sesión de la app:** 3 veces el mismo error y 25 en total, para que un bucle no inunde nada.
- **Solo en builds:** en desarrollo no se manda nada salvo `EXPO_PUBLIC_REPORT_ERRORS=true`.
- Un reporte nunca puede romper ni demorar la app (todo va en `try/catch` y sin esperar la respuesta).

## Qué hace la API

`POST /v1/client-errors` (pública, el error puede pasar antes de iniciar sesión): `api/src/routes/client-errors.ts`, tabla `client_errors` (migración 023).

- **Limpia el texto** (`api/src/lib/error-report.ts`): correos → `[correo]`, teléfonos → `[número]`, tokens `Bearer` y JWT → `[token]`, query de URLs → `?[query]`, códigos hexadecimales largos → `[código]`, ids en la pantalla → `:id`.
- **Límites:** por IP (60/hora, 200/día), por error repetido (20/hora) y globales (20.000/día). Si se pasa un tope, responde **202 igual** (`stored:false`): la app no reintenta.
- **No guarda** quién la llamó. Se conserva **30 días** (se podan al insertar, sin tareas programadas).
- Cuerpo estricto: cualquier campo de más da 400.

## Dónde se ve

- **Panel de operación → "Errores de la app"** (`ops/src/views/AppErrors.tsx`, ruta `GET /v1/ops/client-errors?days=7`, cualquier rol incluido solo lectura): agrupado por error con cantidad, última vez, modo, plataforma, versión, pantalla y pila.
- **Cuelgues nativos de iOS:** App Store Connect → la app → **Fallas** (aparecen cuando hay usuarios que compartieron datos de análisis con los desarrolladores). Y Xcode → Organizer.

## Pruebas

- `cd api && npm test` → limpieza de textos, huella y validación de clave.
- `cd api && npx tsx scripts/run-integration.ts documents` (solo `movi_test`) → el reporte se guarda limpio, sin columnas de identidad; campos inválidos 400; el mismo error deja de guardarse en el tope y responde 202; el panel lo ve agrupado y sin sesión da 401.
- `cd api && API_URL=http://localhost:8788 npx tsx ../scripts/test-app-documents-errors.mts` → la parte pura de la app (formato exacto, topes, modo) y un reporte real a la API.

## Límites

- **No se probó con un error real en un iPhone:** el manejador global de `ErrorUtils` y el rastreo de promesas de Hermes son nativos; en la web solo se probó el contrato con la API y la lógica pura. Falta provocar un error en una build y verlo en el panel.
- No captura cuelgues nativos ni errores de memoria: para eso, App Store Connect.
- La pila viene sin símbolos (código empaquetado): sirve para ubicar, no siempre para leer el archivo original.
- **El panel nuevo solo compila y tipa** (`ops`: `tsc`); no se abrió en un navegador con una sesión de operación.
- Aviso en la política de privacidad y en App Privacy: [APPLE-REVIEW](APPLE-REVIEW.md), borrador sin publicar.
