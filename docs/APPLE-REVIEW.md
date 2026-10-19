# Revisión de Apple: notas, permisos e inventario de datos (IOS-04, preparación)

Claude Code, 18/10/2026. **Borrador** para completar cuando existan la ficha en App Store Connect, las URLs legales y la cuenta de revisión. Sale de lo que hace la app hoy (código de `mobile/` en el commit `d32ebb2`); no es asesoramiento legal ni garantiza la aprobación. Los requisitos de Apple cambian: contrastar cada punto con App Store Connect antes de enviar. Relacionado: [IOS](IOS.md), [ACCESO-TESTERS](ACCESO-TESTERS.md), [UX](UX.md).

## La app en una frase (para la ficha)

MOVI conecta a pasajeros con conductores locales en ciudades chicas de Argentina. Es **una sola app con dos modos**: pedir viajes (pasajero) y manejar (conductor), elegidos desde Cuenta. Pago en efectivo o Mercado Pago (fuera de la app). Hoy la cobertura de la ficha de prueba es Oberá, Misiones.

## Notas para el revisor (texto para pegar en "App Review Information → Notes")

```text
MOVI is a ride-hailing app for small cities in Argentina. It is ONE app with TWO modes: Passenger (default) and Driver (Account > "Manejá con MOVI"). Everything is in Spanish (Argentina).

SIGN-IN. The app signs in with a mobile phone number and an SMS code. Because reviewers cannot receive Argentine SMS, we provide a review account in the "Sign-in required" fields: the phone number goes in the user name field and the fixed code in the password field. The same phone works in both modes.

COVERAGE. The service currently operates only in Oberá, Misiones, Argentina. If your device is elsewhere, the app asks for the pickup point instead of using your location: type "Plaza San Martín" as pickup and "Terminal de Ómnibus" as destination (both in Oberá).

PASSENGER MODE. 1) Allow location (or choose the pickup manually). 2) Search a destination, pick a ride type and tap the request button. 3) [REVIEW ENVIRONMENT: a simulated driver accepts after a few seconds.] 4) Follow the ride, share the 4-digit PIN with the driver, rate the trip and, optionally, tip.

DRIVER MODE. Account > "Manejá con MOVI" signs into the approved review driver account. Tap "Conectarme" to go online. [REVIEW ENVIRONMENT: a synthetic ride offer arrives after going online.] Accept it, tap "Llegué", enter the passenger PIN [REVIEW ENVIRONMENT: PIN shown here], finish the trip and confirm the cash payment.

BACKGROUND LOCATION. Only Driver mode asks for "Always" location, and only when the driver goes online: while the driver is online or on a trip, the passenger must keep seeing the car on the map while the driver uses Google Maps or Waze for turn-by-turn navigation. Passenger mode never tracks in the background. Location is used only to provide the service and is not used for advertising. Pickup and destination coordinates and place searches are sent to the map and routing providers we use (Google, OSRM or Photon, depending on configuration) to compute routes and suggestions.

PAYMENTS. Rides are a real-world service paid in cash or through Mercado Pago in an external web checkout; there are no in-app purchases or digital goods.

ACCOUNT DELETION. Account > "Eliminar cuenta" in Passenger mode, and Account > "Eliminar mi cuenta" in Driver mode. The two accounts are separate (deleting one does not delete the other), and completed trips are kept in the service records without a link to the deleted account.

PRIVACY. No third-party analytics, advertising or tracking SDKs; no App Tracking Transparency prompt is needed. The app does not use the camera, microphone, contacts or photos.

Contact: [name, email and phone of the person who answers App Review].
```

Lo que está entre corchetes se completa con el entorno de revisión (ver "Riesgos" y [ACCESO-TESTERS](ACCESO-TESTERS.md)). Las credenciales **no** van en este documento ni en Git: se cargan en App Store Connect.

## Permisos que la app pide

Textos reales de `mobile/app.config.ts` (R-010 quitó los permisos que no se usan).

| Permiso | Texto que ve la persona | Cuándo se pide | Modo |
| --- | --- | --- | --- |
| Ubicación al usar la app | "MOVI usa tu ubicación para buscarte el conductor más cercano y completar desde dónde salís. Si manejás con MOVI, también para ofrecerte viajes cerca." | Al entrar la primera vez (pantalla explicativa previa) | Los dos |
| Ubicación siempre | "Solo si manejás con MOVI: mientras estás en línea o en un viaje, la app sigue compartiendo tu ubicación con el pasajero aunque estés usando Google Maps o Waze." | Solo al tocar "Conectarme" por primera vez, después de un aviso propio que explica el porqué | Solo conductor |
| Otros (cámara, micrófono, contactos, fotos, Face ID, movimiento, seguimiento entre apps) | No se piden ni se declaran | — | — |

La app declara `UIBackgroundModes` `location` y `fetch` para todo el binario, pero el seguimiento en segundo plano arranca solo al conectarse como conductor (`mobile/src/driver/lib/tracking.ts`) y se apaga al desconectarse o terminar sesión.

## Inventario de datos (para "App Privacy")

Borrador a confirmar con Codex (API-05, retención) y con quien decida lo legal (LEG-01). Todo se envía a la API propia de MOVI. Para calcular rutas y sugerir lugares, la API envía coordenadas y consultas a proveedores de mapas (Google, OSRM o Photon, según la configuración), y el pago con Mercado Pago ocurre en su página web. Detalle técnico de borrado, retención y proveedores: [PRIVACIDAD-DATOS](PRIVACIDAD-DATOS.md).

| Dato | Categoría de Apple | ¿Vinculado a la persona? | ¿Seguimiento? | Finalidad | Modo |
| --- | --- | --- | --- | --- | --- |
| Celular | Contact Info: Phone Number | Sí | No | Funcionamiento de la app (ingreso, contacto con el conductor o pasajero) | Los dos |
| Nombre y apellido | Contact Info: Name | Sí | No | Funcionamiento de la app (saludo, identificar al conductor) | Los dos |
| Email (opcional) | Contact Info: Email Address | Sí | No | Funcionamiento de la app | Pasajero |
| Ubicación precisa (origen del pedido, posición en tiempo real) | Location: Precise Location | Sí | No | Funcionamiento de la app (buscar conductor, mostrar el auto, seguimiento del viaje) | Los dos; en segundo plano solo conductor |
| Destinos, recorridos y lugares guardados (casa, trabajo) | Location (Precise) y User Content | Sí | No | Funcionamiento de la app | Pasajero |
| Mensajes del chat del viaje | User Content: Other User Content | Sí | No | Funcionamiento de la app | Los dos |
| Calificación, comentario y propina | User Content: Other User Content | Sí | No | Funcionamiento de la app | Pasajero |
| Historial de viajes, importes y forma de pago elegida | Purchases/Financial Info (a confirmar) | Sí | No | Funcionamiento de la app | Los dos |
| Identificador de cuenta y modelo del teléfono (se envía al ingresar) | Identifiers: User ID; Device model no es un identificador publicitario | Sí | No | Funcionamiento de la app y seguridad de la sesión | Los dos |
| Datos del conductor: vehículo (marca, modelo, color, patente) | Other Data | Sí | No | Funcionamiento de la app | Conductor |

**Cómo se borra:** cada modo tiene su cuenta y se elimina por separado; los viajes e importes ya hechos se conservan sin vínculo a la cuenta, pero sus coordenadas, direcciones y horarios pueden seguir siendo datos personales (no afirmar anonimización total), y los respaldos y registros del hosting no se purgan de forma demostrada ([PRIVACIDAD-DATOS](PRIVACIDAD-DATOS.md), LEG-01).

**No recopila:** analítica, publicidad, informes de fallos de terceros, contactos, fotos, cámara, micrófono, salud, historial de navegación. No usa el identificador publicitario (IDFA) ni App Tracking Transparency. Apple recibe los informes de fallos de TestFlight/App Store por su cuenta; eso no lo agrega la app.

Almacenamiento en el teléfono: token de sesión en el llavero (`expo-secure-store`) y preferencias en el almacenamiento de la app.

## Pendientes de la ficha

| Elemento | Quién | Estado |
| --- | --- | --- |
| Nombre público único y subtítulo | Santino (con Codex) | Nombre creado el 19/10/2026: `MOVI: Viajes en tu ciudad` (genérico a propósito hasta confirmar qué categorías y ciudades se habilitan); subtítulo pendiente (idea: "Precio cerrado antes de subir", 29 caracteres); el nombre bajo el ícono sigue siendo MOVI |
| Descripción, palabras clave y texto promocional | Codex redacta, Santino aprueba | Pendiente |
| URL de política de privacidad y URL de soporte | Santino (LEG-01, NEG-03) | **Bloquea el envío**; sin ellas la app no muestra enlaces legales. Se publicarán en el sitio (`site/`, WEB-01, B-017) cuando se compre el dominio y se aprueben los textos |
| Categoría y cuestionario de edad | Santino | Pendiente (sugerencia a evaluar: Viajes) |
| Capturas de pantalla | Arte: Codex; capturas reales: Claude | Pendiente; confirmar los tamaños vigentes en App Store Connect |
| Cuenta de revisión de los dos modos | Codex (existe en `movi_test`, solo demo) | Falta un demo HTTPS aislado (ACCESO-TESTERS) |
| Condición de comerciante para la UE | Santino | Aviso de App Store Connect; revisar si hace falta al limitar la disponibilidad a Argentina |
| Contrato de licencia actualizado | Santino | Aceptado el 18/10/2026; App Store Connect todavía lo reclamaba al crear la app |

## Riesgos de rechazo conocidos

1. **No poder ingresar** (2.1): sin proveedor SMS el ingreso devuelve 501. Hace falta la cuenta de revisión en un entorno demo accesible por HTTPS.
2. **Modo conductor sin pedidos** (2.1): para ver oferta, PIN y cobro, el revisor necesita que el demo le ofrezca un pedido sintético al conductor de revisión al conectarse. Hoy el demo simula conductores para el pasajero, pero no pasajeros para el conductor ([BUZON](BUZON.md), B-010).
3. **Cobertura**: fuera de Oberá no se puede cotizar; las notas lo explican y la app permite elegir el origen a mano.
4. **Política de privacidad** (5.1.1): requiere URL en la ficha y enlace dentro de la app (LEG-01).
5. **Textos de desarrollo visibles** en Ayuda y privacidad del conductor ("Debe configurarse antes del lanzamiento", [UX](UX.md)): reescribir cuando existan soporte y URLs.
6. **Ubicación en segundo plano** (2.5.4): está justificada en las notas; el aviso previo y el texto del permiso coinciden con el uso real.
7. **Eliminación de cuenta** (5.1.1(v)): existe en los dos modos.
8. **Pagos** (3.1.1/3.1.3(e)): servicio físico pagado fuera de la app; sin compras dentro de la app.
   **Proveedores de mapas** en "App Privacy": las coordenadas que la API envía a Google, OSRM o Photon se contrastan con [PRIVACIDAD-DATOS](PRIVACIDAD-DATOS.md) antes de responder el cuestionario; no afirmar "sin terceros".
9. **Ingreso con cuenta externa** (4.8): con Google la app ofrece también "Continuar con Apple" (botón nativo) y el código por SMS; el botón de Apple solo funciona si el App ID tiene "Sign in with Apple" ([LOGIN](LOGIN.md), R-036). La cuenta de revisión sigue siendo la de demo con celular y código; en el entorno demo, Apple y Google piden igual verificar un celular autorizado.
10. **Sin evidencia nativa todavía:** nada de esto se probó en un iPhone ni en revisión real.
