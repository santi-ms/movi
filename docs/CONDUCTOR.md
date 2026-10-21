# MOVI Conductor: implementación y comprobaciones

> **Desde APP-01 (D-010, [R-007](REGISTRO.md)) el conductor es un modo de la app MOVI**, no una app aparte. El código está en `mobile/src/app/driver` (pantallas) y `mobile/src/driver` (API, sesión, seguimiento y pantallas de la jornada), con las rutas bajo `/driver/...`: donde este documento dice `/home`, `/pin`, `/history`, etc., hoy es `/driver/home`, `/driver/pin`, `/driver/history`. Se entra desde `Cuenta → Manejá con MOVI`. La carpeta `driver/`, `sync-design` y el Bundle ID `ar.movi.conductor` ya no existen; los comandos de `driver/` se corren en `mobile/`. Las comprobaciones descritas abajo se hicieron antes de la unificación y se repitieron después en lo esencial (ver R-007).

Entrega funcional de Codex, 18/10/2026. Entorno de verificación: API local y Neon `movi_test`, rama `movi-integration`. No se usaron cuentas operativas ni pagos/SMS reales.

## Qué puede hacerse

Entrada de la app ("Quiero manejar" o "Entrar como conductor") → celular → OTP → registro recuperable → revisión de estado → jornada → oferta → retiro → PIN → viaje → efectivo → actividad/historial/detalle. Cuenta incluye apariencia, navegación, sonido, cierre de sesión y eliminación con confirmación escrita. Ayuda conserva la referencia del viaje.

Las rutas operativas requieren sesión, ficha y aprobación; los enlaces directos también pasan por Expo Router Protected. El servidor conserva sus controles independientes. Al arrancar/volver al foreground se consulta el perfil; al salir/vencer la sesión se vacían consultas y contadores de chat y se solicita detener el tracking. Una respuesta 401 de un token viejo no cierra una sesión nueva.

El borrador de perfil se guarda localmente, vinculado a una sola cuenta; se limpia al enviar/salir. OTP y código de desarrollo permanecen solo en memoria. El código de desarrollo se muestra únicamente en una compilación de desarrollo y nunca se coloca en una URL.

Las solicitudes tienen límite de 15 segundos, incluida la lectura del cuerpo. Un JSON inválido no se trata como operación exitosa. La jornada muestra errores y permite reintentar; si conserva datos anteriores, avisa que son el último estado recibido. El GPS anterior a 20 segundos deja de enviarse como una posición fresca.

## Recorrido comprobado

| Caso | Evidencia / resultado |
| --- | --- |
| Entrada, ingreso y sesión | Navegación web real con teléfono sintético y OTP de desarrollo; sesión recuperada tras recarga |
| Borrador de persona/vehículo | Completar, recargar antes de enviar y recuperar los seis campos; registro guardado y patente normalizada |
| Pendiente/suspendido | Fixture aislada cambia exclusivamente la cuenta sintética; /home redirige a /pending; actualización muestra suspensión |
| Viaje al reabrir | Se preparó viaje sintético mediante API y se recuperó en /home, en llegada |
| Chat | Mensaje del pasajero visible, respuesta enviada desde Conductor y mostrada en el hilo |
| PIN | PIN incorrecto rechazado con mensaje/intentos; PIN correcto inicia y vuelve al viaje |
| Fin y efectivo | Confirmación previa al fin en web; confirmación separada antes de marcar efectivo recibido; sin transacciones reales |
| Historial/detalle | Vacío previo y viaje completado con pago confirmado; navegación al detalle y ayuda contextual |
| Logout y enlace privado | Cierre de sesión completado; abrir /history vuelve al ingreso, sin datos de la cuenta anterior |
| Red interrumpida | API local detenida: inicio OTP muestra error útil, conserva número y permite reintentar |
| Diseño | Inspección visual a 390×844; ingreso a 320×568 sin desborde horizontal; claro y oscuro en distintas pantallas |

Capturas en [evidence/conductor](evidence/conductor): [jornada oscura](evidence/conductor/home-dark.png), [cuenta clara](evidence/conductor/account-light.png), [chat](evidence/conductor/chat-light.png), [efectivo](evidence/conductor/cash-light.png), [detalle](evidence/conductor/ride-detail-light.png), [pendiente](evidence/conductor/pending-light.png), [error de red](evidence/conductor/network-error-light.png), [ingreso compacto corregido](evidence/conductor/phone-compact-light.png). Solo identidades y viajes sintéticos. Las capturas no prueban toda la matriz visual ni accesibilidad.

## Comandos reproducibles

- API: `npm test`, `npm run typecheck`, `npm run smoke:driver` desde api/. El smoke incluye cancelados/completados paginados, cursor inválido y bloqueo de logout con viaje activo.
- App: `npm run typecheck` y `npm run lint:offline` en mobile/; para el wrapper de Expo usar EXPO_OFFLINE=1 y EXPO_NO_TELEMETRY=1 con `npm run lint`.
- Contrato: `node scripts/document-api.mjs --check` desde la raíz.
- API local: `npm start` desde api/, carga exclusivamente .env.development.local.
- Conductor web: definir EXPO_PUBLIC_API_URL=http://127.0.0.1:8787 y ejecutar `node node_modules/expo/bin/cli start --web --port 8082` desde mobile/ y entrar por `Cuenta → Manejá con MOVI` (o directo a `/driver`). Para un teléfono usar IP LAN. Esta vista no compila iOS.

Fixture manual, únicamente movi_test: registrar **Prueba Interfaz**, teléfono sintético **11 0000 0088**, Auto. Desde api/ ejecutar `node --import tsx scripts/run-integration.ts driver-ui ride` para preparar un viaje en llegada y un mensaje de pasajero. La fixture usa el pasajero sintético 11 0000 0089; `pin` consulta su PIN, `pending`/`suspended`/`approved` cambian solo el estado de esa identidad, `cleanup` elimina ambas identidades y sus viajes de fixture. No correr junto con otro tester; `ride` requiere cuenta aprobada y ningún viaje activo. Son comandos que escriben: usan las mismas guardas de destino que el smoke. La fixture de esta entrega se limpió correctamente.

## Límites y siguiente etapa

- CON-01/02/04 tienen implementación y recorrido web; los casos negativos exhaustivos y concurrencia se cierran en API-01/02/03. CON-03 necesita permisos, GPS real, expiración y reconexión contrastados entre clientes y en teléfonos.
- CON-05 depende de API-04: hoy la propina y el estado global de pago heredados no prueban que esa propina se haya cobrado. Actividad separa propinas, tarifas y estado; no es liquidación, neto del conductor ni factura. Comisiones y reglas comerciales siguen sin definir.
- CON-06 depende de API-05 y LEG-01: eliminación desvincula ficha, pero conserva registros/mensajes. Falta la auditoría completa de retención, revocación y datos personales. La UI de confirmación se revisó; el borrado se verificó en el smoke, no se ejecutó desde navegador.
- No hay todavía revisión documental ni herramienta de operación. El backend heredado permite que una cuenta aprobada edite su vehículo desconectada sin nueva revisión; debe resolverse antes de operación real en API-05/OPS-02.
- Soporte, términos y privacidad usan EXPO_PUBLIC_SUPPORT_EMAIL, EXPO_PUBLIC_SUPPORT_WHATSAPP, EXPO_PUBLIC_TERMS_URL y EXPO_PUBLIC_PRIVACY_URL. Sin configuración no se muestran contactos ficticios ni enlaces legales inventados. Son pendientes de lanzamiento.
- No se probaron permisos reales, ubicación background, Waze/Maps instalados, llamadas, push, lector, texto ampliado ni builds firmadas. En web finalizar usa botón y segunda confirmación; en nativo conserva el deslizador y la acción accesible.
- Se observaron avisos de desarrollo de Reanimated al renderizar la jornada heredada. No se silenciaron; diagnóstico de rendimiento/animación en UX-03/QA-04.

Próxima etapa autónoma: API-01 a API-06 y QA-01, empezando por transiciones, propiedad, OTP y asignación concurrente, luego fin/cobro/propinas y privacidad. No habilitar operación ni publicación de tiendas con este hito.

## Documentos y registro rechazado (R-065, 21/10/2026)

"Registro recibido" muestra cuántos de los cuatro documentos están cargados (DNI, licencia, cédula o título del vehículo y seguro) y lleva a la pantalla de carga (`/driver/documents`, también desde Tu cuenta → Documentos). Si operación rechaza la cuenta, la pantalla dice "Tu registro necesita cambios", muestra el motivo (códigos de la API: documentos incompletos, identidad sin verificar, vehículo no apto, conducta u otro, más el texto del revisor) y ofrece **Volver a postularme**, **Subir documentos** y **Corregir mis datos**. Guía, límites y pruebas: [DOCUMENTOS-CONDUCTOR](DOCUMENTOS-CONDUCTOR.md). No se probó en un iPhone.
