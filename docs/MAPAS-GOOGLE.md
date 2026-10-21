# Google Maps: cómo activarlo

21/10/2026, Claude Code ([R-066](REGISTRO.md)), con la decisión de Santino de usar **Google Maps** como proveedor (antes: servidores públicos de demostración, lentos y sin garantías). El código ya lo soporta; falta **crear la cuenta y las dos claves** y cargarlas. Los pasos de la consola de Google cambian de lugar de vez en cuando: contrastalos con lo que veas en pantalla.

## Qué usa MOVI

| Dónde | Servicio de Google | Para qué |
| --- | --- | --- |
| API (Vercel) | **Places API (New)** | Buscar direcciones y obtener el punto de un lugar (`places.googleapis.com`) |
| API (Vercel) | **Geocoding API** | De coordenadas a dirección ("dónde estoy") |
| API (Vercel) | **Routes API** | Recorrido, distancia y tiempo, base del precio cerrado |
| App (iPhone) | **Maps SDK for iOS** | Mostrar el mapa de Google en la app |

Son **dos claves distintas**: la del servidor nunca va en la app, y la de iPhone solo sirve para mostrar el mapa.

## Lo que tiene que hacer Santino (una sola vez)

1. En https://console.cloud.google.com crear un proyecto (o usar el `MOVI` que ya tiene para el ingreso con Google) y **activar la facturación**. Google cobra por uso: ponele un **presupuesto con alerta** (Facturación → Presupuestos y alertas) para que avise antes de gastar de más.
2. **Activar las cuatro APIs** de la tabla (APIs y servicios → Biblioteca).
3. **Clave del servidor:** Credenciales → Crear credencial → Clave de API. Nombre `movi-api`. En **Restricciones de API** elegir solo *Places API (New)*, *Geocoding API* y *Routes API*. (Vercel sale por direcciones IP que cambian, así que no se restringe por IP: la protección es la restricción de API más las cuotas.)
4. **Clave de iPhone:** otra clave, nombre `movi-ios`. En **Restricciones de aplicación** elegir *Apps de iOS* y cargar el ID de paquete `ar.movi.app`. En **Restricciones de API** elegir solo *Maps SDK for iOS*.
5. **Cuotas diarias:** APIs y servicios → cada API → Cuotas → bajar el máximo diario a algo razonable para el piloto (por ejemplo, unos pocos miles de consultas). Protege contra un bucle o un abuso.
6. Pasarme las dos claves **por un canal que no quede en el repositorio** o cargarlas vos:
   - **Vercel** (proyecto `movi`, Production, variable sensible): `GOOGLE_MAPS_API_KEY` = la clave `movi-api`. Redesplegar la API.
   - **Codemagic** (grupo de variables `movi`, marcada como segura): `IOS_GOOGLE_MAPS_API_KEY` = la clave `movi-ios`.

Nada más: `EXPO_PUBLIC_GOOGLE_MAPS_IOS` **ya no se usa**. Desde R-066 la app enciende Google Maps sola cuando la build tiene `IOS_GOOGLE_MAPS_API_KEY` (antes hacía falta cargar dos variables juntas y, si se cargaba una sola, la app usaba Apple Maps sin avisar o intentaba Google sin clave).

## Cómo comprobar que quedó activo

- **API:** pedir una cotización; la respuesta trae `routeSource: "google"` (si trae `osrm` o `estimate`, Google no está respondiendo y se está usando el respaldo). En producción los servidores públicos de demostración están apagados salvo `ALLOW_PUBLIC_MAP_FALLBACK=true`, que debe seguir en `false`.
- **App:** con la build nueva, el mapa del iPhone tiene el estilo de Google (calles claras, sin comercios) y no el de Apple. La configuración se verifica sin compilar: `cd mobile && IOS_GOOGLE_MAPS_API_KEY=x npx expo config --type public --json` muestra `extra.googleMapsOnIos: true`; sin la variable, `false`.

## Por qué conviene también para las políticas de Google

Los términos de Google piden mostrar los datos de Rutas y Lugares sobre un **mapa de Google**. Con Apple Maps en el iPhone eso quedaba dudoso (C-MAP-01 en [TAREAS](TAREAS.md)); con Google Maps en el iPhone queda resuelto. Los demás puntos (no guardar de más los datos de Google, atribución) siguen en [OPERACION](OPERACION.md) y se revisan antes de habilitar comercialmente.

## Límites

- **No probado con claves reales:** la búsqueda, el recorrido y el mapa de Google no se probaron en este entorno (no hay claves). Lo verificado es la configuración (`expo config`) y que la API ya tenía el código para Google (pruebas con proveedores simulados, R-043).
- **Android** usa Google Maps siempre y necesita su propia clave (`ANDROID_GOOGLE_MAPS_API_KEY`, Maps SDK for Android, restringida por paquete y huella SHA-1); se hace con AND-01.
- Con la clave de iPhone cargada, **Expo Go ya no sirve** para probar el mapa en iOS (Expo Go no admite claves propias): se prueba con la build de TestFlight o una de desarrollo.
- El costo real depende de cuántas consultas haga el piloto; no hay estimación en este documento a propósito.
