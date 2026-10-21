# Revisión de Apple: notas, permisos e inventario de datos (IOS-04, preparación)

Base de Claude Code del 18/10/2026; actualización autorizada de Codex R-045 del 19/10/2026. **Borrador** para contrastar con la build y API concretas del envío; ficha y primer TestFlight ya existen según ESTADO, URLs legales públicas y acceso de revisión siguen pendientes. No es aprobación legal ni garantía de tienda. Los requisitos de Apple cambian: contrastar cada punto con App Store Connect antes de enviar. Relacionado: [IOS](IOS.md), [ACCESO-TESTERS](ACCESO-TESTERS.md), [UX](UX.md).

## La app en una frase (para la ficha)

MOVI conecta a pasajeros con conductores locales en ciudades chicas de Argentina. Es **una sola app con dos modos**: pedir viajes (pasajero) y manejar (conductor), elegidos desde Cuenta. Pago en efectivo o Mercado Pago (fuera de la app). Hoy la cobertura de la ficha de prueba es Oberá, Misiones.

## Notas históricas de demo (no pegar en el envío actual)

R-045: este bloque anterior dependía de un demo que está pausado. Usar las notas vigentes en TIENDA-FICHA y completar un acceso reproducible aprobado; no enviar códigos ni promesas de simulación productiva.

```text
MOVI is a ride-hailing app for small cities in Argentina. It is ONE app with TWO modes: Passenger (default) and Driver (Account > "Manejá con MOVI"). Everything is in Spanish (Argentina).

SIGN-IN. The app signs in with a mobile phone number and an SMS code. Because reviewers cannot receive Argentine SMS, we provide a review account in the "Sign-in required" fields: the phone number goes in the user name field and the fixed code in the password field. The same phone works in both modes.

COVERAGE. The service currently operates only in Oberá, Misiones, Argentina. If your device is elsewhere, the app asks for the pickup point instead of using your location: type "Plaza San Martín" as pickup and "Terminal de Ómnibus" as destination (both in Oberá).

PASSENGER MODE. 1) Allow location (or choose the pickup manually). 2) Search a destination, pick a ride type and tap the request button. 3) [REVIEW ENVIRONMENT: a simulated driver accepts after a few seconds.] 4) Follow the ride, share the 4-digit PIN with the driver, rate the trip and, optionally, tip.

DRIVER MODE. Account > "Manejá con MOVI" signs into the approved review driver account. Tap "Conectarme" to go online. [REVIEW ENVIRONMENT: a synthetic ride offer arrives after going online.] Accept it, tap "Llegué", enter the passenger PIN [REVIEW ENVIRONMENT: PIN shown here], finish the trip and confirm the cash payment.

BACKGROUND LOCATION. Only Driver mode asks for "Always" location, and only when the driver goes online: while the driver is online or on a trip, the passenger must keep seeing the car on the map while the driver uses Google Maps or Waze for turn-by-turn navigation. Passenger mode never tracks in the background. Location is used only to provide the service and is not used for advertising. Pickup and destination coordinates and place searches are sent to the map and routing providers we use (Google, OSRM or Photon, depending on configuration) to compute routes and suggestions.

PAYMENTS. Rides are a real-world service paid in cash or through Mercado Pago in an external web checkout; there are no in-app purchases or digital goods.

ACCOUNT DELETION. Account > "Eliminar cuenta" in Passenger mode, and Account > "Eliminar mi cuenta" in Driver mode. The two accounts are separate (deleting one does not delete the other), and completed trips are kept in the service records without a link to the deleted account.

PRIVACY. No third-party analytics, advertising or tracking SDKs; no App Tracking Transparency prompt is needed. The app does not use the microphone or contacts. The camera and the photo library are used only in Driver mode, when the driver chooses to upload an identity or vehicle document (ID, license, vehicle card, insurance); nothing is read from the library without the driver picking it.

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

## Inventario de datos (para "App Privacy", actualizado R-045)

Borrador técnico, sin aprobación legal ni envío a App Store Connect. Tomar la build/servicios habilitados como alcance: social sin celular está en 009; push/documentos/liquidación/purga 010–019 solo existen en backend local de QA. No marcar una función como recopilada en la beta por haberla probado con datos sintéticos. La documentación de [Apple App Privacy](https://developer.apple.com/app-store/app-privacy-details/) pide incluir lo recogido por los socios/SDK de la build, no solo por la API propia. Revisar terceros efectivos antes de enviar.

| Dato | Categoría propuesta de Apple | ¿Vinculado? / tracking | Finalidad / alcance |
| --- | --- | --- | --- |
| Nombre/perfil | Contact Info: Name | Sí / no publicitario implementado | App Functionality, dos modos |
| Correo verificado de Google/Apple y correo opcional de perfil | Contact Info: Email Address | Sí / no | Identidad/servicio; relay Apple posible; edición de perfil no acredita verificación nueva |
| Subject Google/Apple y UUID de cuenta | Identifiers: User ID | Sí / no | Ingreso y seguridad; no se guarda idToken bruto. Puede registrarse sin celular |
| Teléfono verificado opcional y contacto no verificado del conductor | Contact Info: Phone Number | Sí / no | Acceso SMS si se activa y contacto/revisión; no confundir contactPhone con identidad verificada |
| GPS, origen/destino/rutas/lugares | Location: Precise Location; Contact Info: Physical Address cuando sea dirección guardada | Sí / no | Servicio de transporte, background solo conductor según permisos; proveedores reciben coordenadas/consultas |
| Mensajes del viaje | User Content: Emails or Text Messages (mensajería dentro de la app) | Sí / no | Comunicación de servicio, solo viaje activo accesible; revisar categoría exacta en cuestionario |
| Comentarios/calificación | User Content: Other User Content | Sí / no | Servicio y resolución de incidencias |
| Viajes, precios, forma de pago/propina | Purchases: Purchase History y Other Financial Info según dato/cuestionario | Sí / no | Historial/cobro; no PAN/CVV. MP real no activado por este encargo |
| Vehículo/patente/contacto de conductor | Other Data Types y contacto según campo | Sí / no | Registro/revisión, no afirmar identidad verificada solo por aprobación manual |
| UUID instalación/token Expo (solo al integrar push) | Identifiers: Device ID | Sí / no | Avisos funcionales; cifrado, separado por modo, baja al logout/borrado. No marketing ni IDFA |
| Fotos o PDF de DNI, licencia, cédula del vehículo y seguro (modo conductor, R-065) | User Content: Photos or Videos (las imágenes); los PDF, Other User Content | Sí (a la cuenta del conductor) / no | Verificar la cuenta del conductor (funcionalidad de la app). Cifrados en Neon, vistos solo por operación con auditoría, borrados al eliminar la cuenta. Confirmar la categoría contra el cuestionario vigente de App Store Connect; no es asesoramiento legal. |
| Cierres/comisión/saldo/ajustes (al habilitar operación) | Financial Info: Other Financial Info | Sí / no | Cálculo/reporte de conductor, no transferencia ni deuda legal confirmada |
| Datos de soporte/incidentes/notas | User Content: Customer Support y Other User Content según flujo | Sí / no | Atención/revisión, sin canal 24/7 confirmado |
| Diagnóstico API/seguridad (latencia, errores, contadores HMAC) | Diagnostics: Performance Data/Other Diagnostic Data; identificar vínculo conservador si se conserva | Según registro / no | Seguridad y funcionamiento; logs agregados sin body/token/ubicación. Hosting puede conservar IP: confirmar prácticas del encargado |
| Reportes de error de la app (R-066) | Diagnostics: Other Diagnostic Data | No (no llevan usuario, cuenta ni identificador del dispositivo) / no | Funcionamiento y corrección de fallas. Mensaje, pila, pantalla sin ids, modo, plataforma y versión; 30 días. Los cuelgues nativos los reporta Apple en App Store Connect, no la app. |

**Borrado:** independiente por modo. Identidad social compartida persiste mientras exista el otro modo; se elimina tras borrar el último. Logout/borrado limpia tokens del modo, documentos simulados se eliminan con cuenta; cierres y viajes conservados no equivalen a anonimización total. Purga configurable está apagada en producción; no anunciar sus días como compromiso legal. [PRIVACIDAD-DATOS](PRIVACIDAD-DATOS.md).

**Tracking/ATT:** backend no implementa publicidad, IDFA, venta a brokers ni combinación publicitaria entre servicios; proveedores de login/mapas/pago/push son uso funcional. Propuesta No al tracking requiere contrastar SDKs y configuración real del binario, no solo este inventario. No declarar «sin terceros» ni «ningún diagnóstico»: hay proveedores y registros operativos. Cámara/micrófono/agenda/fototeca no se incorporan por estos endpoints; una futura UI de documentos requiere revisar permisos de su implementación. TestFlight tiene sus propios informes, no equivalen a instalar analítica de terceros en MOVI.

Almacenamiento local y comportamiento de permisos: confirmar en la build de Claude (sesiones en SecureStore, preferencias de app). Primer ingreso real en iPhone/TestFlight registrado por Claude; recorrido completo de conductor, push nativo y nueva UI de documentos no quedan certificados por ese ingreso.

## Pendientes de la ficha

| Elemento | Quién | Estado |
| --- | --- | --- |
| Nombre público único y subtítulo | Santino (con Codex) | Nombre creado el 19/10/2026: `MOVI: Viajes en tu ciudad` (genérico a propósito hasta confirmar qué categorías y ciudades se habilitan); subtítulo pendiente (idea: "Precio cerrado antes de subir", 29 caracteres); el nombre bajo el ícono sigue siendo MOVI |
| Descripción, palabras clave y texto promocional | Codex redacta, Santino aprueba | Borrador entregado en [TIENDA-FICHA](TIENDA-FICHA.md), R-045 |
| URL de política de privacidad y URL de soporte | Santino (LEG-01, NEG-03) | **Bloquea el envío**; sin ellas la app no muestra enlaces legales. Dominio moviapp.ar registrado según ESTADO; publicar esas páginas sin protección solo tras aprobar textos y contacto |
| Categoría y cuestionario de edad | Santino | Pendiente (sugerencia a evaluar: Viajes) |
| Capturas de pantalla | Arte: Codex; capturas reales: Claude | Pendiente; confirmar los tamaños vigentes en App Store Connect |
| Acceso reproducible de revisión | Santino / Claude | Primera beta usa social en producción; demo pausado. Acceso privado del revisor y viaje demostrable siguen pendientes; no usar credenciales de Santino ni habilitar simulación pública |
| Condición de comerciante para la UE | Santino | Aviso de App Store Connect; revisar si hace falta al limitar la disponibilidad a Argentina |
| Contrato de licencia actualizado | Santino | Aceptado el 18/10/2026; App Store Connect todavía lo reclamaba al crear la app |

## Riesgos de rechazo conocidos

1. **Acceso del revisor** (2.1): la beta entra por Google/Apple sin SMS según R-038; falta preparar acceso reproducible del revisor. SMS devuelve 501 y demo separado está en pausa. No inventar cuenta ni código productivo.
2. **Modo conductor sin pedidos** (2.1): para ver oferta, PIN y cobro, el revisor necesita que el demo le ofrezca un pedido sintético al conductor de revisión al conectarse. Backend B-010 ya implementa el pedido privado en movi_test, pero no está desplegado como acceso de revisión ([BUZON](BUZON.md), B-010).
3. **Cobertura**: fuera de Oberá no se puede cotizar; las notas lo explican y la app permite elegir el origen a mano.
4. **Política de privacidad** (5.1.1): requiere URL en la ficha y enlace dentro de la app (LEG-01).
5. **Textos de desarrollo visibles** en Ayuda y privacidad del conductor ("Debe configurarse antes del lanzamiento", [UX](UX.md)): reescribir cuando existan soporte y URLs.
6. **Ubicación en segundo plano** (2.5.4): está justificada en las notas; el aviso previo y el texto del permiso coinciden con el uso real.
7. **Eliminación de cuenta** (5.1.1(v)): existe en los dos modos.
8. **Pagos** (3.1.1/3.1.3(e)): servicio físico pagado fuera de la app; sin compras dentro de la app.
   **Proveedores de mapas** en "App Privacy": las coordenadas que la API envía a Google, OSRM o Photon se contrastan con [PRIVACIDAD-DATOS](PRIVACIDAD-DATOS.md) antes de responder el cuestionario; no afirmar "sin terceros".
9. **Ingreso con cuenta externa** (4.8): con Google la app ofrece también "Continuar con Apple" (botón nativo) y el código por SMS; el botón de Apple solo funciona si el App ID tiene "Sign in with Apple" ([LOGIN](LOGIN.md), R-036). Primera beta usa social sin celular; el demo exige teléfono autorizado si se decide retomarlo. Completar el acceso del revisor sin copiar identidad personal de Santino.
10. **Evidencia nativa parcial:** Claude registró primera build TestFlight e ingreso real en iPhone; eso no verifica recorrido integral, background, pagos/push ni revisión de Apple.
