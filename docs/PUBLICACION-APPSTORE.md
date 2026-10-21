# Qué falta para publicar en App Store y qué funciones faltan

20/10/2026, Claude Code, a pedido de Santino. Análisis hecho sobre el código y los documentos del proyecto ([PLAN](PLAN.md), [TAREAS](TAREAS.md), [APPLE-REVIEW](APPLE-REVIEW.md), [ESTADO](ESTADO.md)), no sobre promesas. Los requisitos de Apple cambian: cada punto se contrasta con App Store Connect antes de enviar. **No es asesoramiento legal.**

## Dónde estamos

- **Hay una beta en TestFlight** (build 3, solo para vos) con ingreso real de Apple y Google, y el modo conductor probado en un iPhone hasta el viaje completo con cobro en efectivo.
- **Producción** tiene la API completa (cuentas sin celular, viajes, tarifas con versiones, operación, push del servidor y pagos simulados, con migraciones 001 a 019) y **un panel de operación** en https://ops.moviapp.ar con ingreso de Google.
- **No está en producción real todavía:** SMS, Mercado Pago real, notificaciones push en la app, documentos de conductores, proveedor de mapas contratado.

## Lista de envío (actualizada el 20/10/2026, noche)

**Dónde estamos:** el código y la API están listos para un primer envío: las funciones mínimas del plan están hechas ([FUNCIONES](FUNCIONES.md)), la API está en producción con la migración 020 ([R-056](REGISTRO.md)) y todo está subido a GitHub. **Lo que falta no es código: son datos, textos y decisiones de Santino, y una prueba en el iPhone.** Orden sugerido:

| # | Qué | Quién | Por qué | Estado |
| --- | --- | --- | --- | --- |
| 1 | **Build nueva de iOS** en Codemagic (manual: "Start new build", rama `main`, flujo "MOVI iOS → TestFlight") y probarla en el iPhone con la lista de abajo | Santino arranca y prueba | Las pantallas nuevas (reportar, bloquear, actualización, sin conexión) solo se probaron en la web | **Falló el 20/10** en "Compilar .ipa firmado" por la capacidad de push que Expo agregó sola; arreglado en [R-059](REGISTRO.md), falta correrla de nuevo |
| 2 | **Datos legales:** titular legal (nombre o razón social y CUIT/DNI), correo de privacidad, **soporte** (correo o WhatsApp), plazos de conservación | Santino | Apple pide URL de privacidad y de soporte; los borradores tienen `[PENDIENTE]` y no se publican así | **Hecho el 21/10** ([R-060](REGISTRO.md)): titular, CUIT, domicilio en Posadas y correo `soporte@moviapp.ar` (Zoho); falta la revisión de un abogado |
| 3 | **Publicar privacidad, términos y soporte** en moviapp.ar (hoy el sitio completo pide login de Vercel: comprobado el 20/10) y cargar `EXPO_PUBLIC_PRIVACY_URL`, `EXPO_PUBLIC_TERMS_URL` y `EXPO_PUBLIC_SUPPORT_EMAIL` o `_WHATSAPP` en Codemagic | Claude, con los datos del punto 2 | 5.1.1: URL en la ficha y enlace dentro de la app | **Hecho el 21/10** ([R-060](REGISTRO.md)): páginas públicas en moviapp.ar y variables cargadas en Codemagic para la próxima build |
| 4 | **Acceso del revisor** (2.1): que Apple pueda completar un viaje. Opciones: (a) dejar un conductor real conectado durante la revisión y adjuntar un video del recorrido completo en las notas; (b) un modo de revisión dentro de producción con cuentas marcadas y un conductor sintético (trabajo de Codex y un cambio de diseño: hoy las cuentas de revisión solo funcionan en el entorno demo, que está en pausa) | Santino decide | Es el motivo de rechazo más probable | Pendiente |
| 5 | **Ficha de App Store Connect:** subtítulo, categoría (Viajes), cuestionario de edad, disponibilidad (Argentina), precio gratis, descripción y palabras clave ([TIENDA-FICHA](TIENDA-FICHA.md)), respuestas de App Privacy ([APPLE-REVIEW](APPLE-REVIEW.md)), contacto de revisión | Santino aprueba, Claude completa los textos | Sin eso no se puede enviar | Borrador listo |
| 6 | **Capturas** reales del iPhone (tamaños vigentes en App Store Connect) | Santino las saca con la build de TestFlight, Claude las ordena y les pone texto si se quiere | Apple exige capturas de la app real | Pendiente de la build |
| 7 | **Cuenta de Apple y titular:** si es de persona o de organización y qué pide Apple para un servicio de transporte; **habilitación municipal/provincial** del servicio | Santino | Riesgo de rechazo y legal | Pendiente |
| 8 | **Proveedor de mapas** (recomendado antes de usar gente real y de que Apple lo pruebe): hoy se usan servidores públicos de demostración, lentos y que a veces devuelven cero resultados (se vio el 20/10 desde esta máquina); con una clave de Google Maps la API ya lo usa (`GOOGLE_MAPS_API_KEY`) | Santino contrata, Claude carga la clave | Búsqueda de direcciones rota = rechazo por funcionamiento (2.1) | Recomendado |

**Pagos (decidido el 21/10):** se lanza con **Mercado Pago con reparto** además del efectivo ([MERCADOPAGO](MERCADOPAGO.md), [R-061](REGISTRO.md)). Mientras no esté conectado, la opción de Mercado Pago que ve el pasajero falla en producción; por eso hay que terminarlo antes de enviar a revisión.

**Prueba en el iPhone antes de enviar** (con la build de TestFlight, en este orden): ingresar con Google y con Apple; permitir la ubicación; pedir un viaje y seguirlo con un segundo teléfono o el conductor de prueba; PIN, chat, cancelar, calificar y propina; reportar y bloquear en los dos modos; modo conductor completo con el teléfono bloqueado y Waze o Google Maps (batería y ubicación); modo avión (aviso de sin conexión); eliminar la cuenta de prueba; texto grande y VoiceOver.

**Después del envío:** contar con una o dos rondas de rechazo como parte normal; lanzar escalonado en Oberá con soporte atendido; recién después sumar ciudades, categorías, push, SMS y Mercado Pago.

## A. Lo que bloquea enviar la app a revisión

| # | Qué | Por qué bloquea | Quién | Tamaño |
| --- | --- | --- | --- | --- |
| 1 | **Páginas públicas de privacidad, términos y soporte** (LEG-01) | Apple exige la URL de la política de privacidad en la ficha y un enlace dentro de la app (5.1.1). Hoy los textos son borradores con `[PENDIENTE]`, el sitio está protegido con login y la app no muestra enlaces legales. Falta definir el titular legal, el contacto y los plazos | Santino decide, Codex redacta, Claude publica | Mediano (depende de revisión legal) |
| 2 | **Contacto de soporte real** | La app solo muestra soporte si se configura `EXPO_PUBLIC_SUPPORT_EMAIL` o `_WHATSAPP`; hoy no hay y el texto de ayuda del conductor todavía dice "Debe configurarse antes del lanzamiento" | Santino da el contacto, Claude lo carga | Chico |
| 3 | **Acceso del revisor y un viaje demostrable** (2.1, el rechazo más probable) | Apple tiene que poder completar un viaje. En producción no hay conductores conectados y el SMS no existe, así que el revisor vería "no hay conductores". Hace falta un entorno de revisión con conductor simulado (el demo de B-026 está en pausa) o dejar un conductor real conectado durante la revisión | Codex (entorno aislado, con tu aprobación para crear Vercel y Neon), Claude (notas) | Grande |
| 4 | **Ficha completa de App Store Connect** | Subtítulo, categoría (Viajes), cuestionario de edad, descripción y palabras clave (borrador en [TIENDA-FICHA](TIENDA-FICHA.md)), **capturas reales de la app**, respuestas de **App Privacy** (borrador en APPLE-REVIEW), datos del contacto de revisión | Santino aprueba, Codex redacta, Claude captura | Mediano |
| 5 | **Reportar y bloquear desde la app** (1.2). **Hecho el 20/10/2026 ([R-052](REGISTRO.md) reportar, [R-054](REGISTRO.md) bloquear); la API ya está en producción ([R-056](REGISTRO.md)); falta la build de la app y probarlo en un iPhone** | El chat entre pasajero y conductor es contenido de usuarios: Apple pide poder reportar y bloquear. No encontré ese botón en el chat ni en el viaje; el panel de operación ya registra incidentes, pero **ningún cliente puede crear uno** | Codex (ruta para que pasajero y conductor reporten), Claude (botón) | Mediano |
| 6 | **Cuenta de Apple y tipo de titular** | Apple pide que los servicios muy regulados los envíe una entidad legal y no una persona. El transporte de pasajeros lo es en muchos lugares. Hay que confirmar si la cuenta es de persona o de organización y qué exige Apple para Argentina | Santino | Chico a mediano |
| 7 | **Habilitación para operar el servicio** | No es un requisito técnico de Apple pero sí un riesgo de rechazo y legal: licencias o permisos de transporte, seguros y habilitación de conductores en la ciudad (Oberá o Posadas). Apple puede pedir pruebas | Santino | Grande |

**Ya cumplido:** ingreso con Apple junto a Google (4.8), eliminación de cuenta en los dos modos (5.1.1(v)), ubicación en segundo plano solo para el conductor, con aviso propio y justificación (2.5.4), permisos con textos claros, cifrado declarado (no usa cifrado propio), pagos por un servicio físico fuera de la app (3.1.3(e)), sin rastreo ni publicidad, build firmada y subida a TestFlight.

## B. Lo que hay que mejorar antes de que lo use gente real (no bloquea la revisión, sí la calidad)

1. **Proveedor de mapas contratado.** Hoy se usan servidores públicos de demostración, lentos (4 a 6 segundos) y no aptos para producción. Afecta la búsqueda de direcciones, las rutas, los precios y el tiempo estimado. Es la deuda técnica más urgente. *(Santino elige: Google, Mapbox u otro.)*
2. **Notificaciones push en la app.** El servidor ya está listo (R-041); la app **no las usa** (no tiene `expo-notifications`). Sin push el conductor solo recibe ofertas con la app abierta y el pasajero no se entera si está en segundo plano. Es lo primero que se nota.
3. **Pruebas nativas con dos teléfonos** (QA-03): GPS con la pantalla bloqueada, batería, navegación externa y el viaje completo entre dos personas. Solo probamos el modo conductor y un pasajero simulado.
4. **Un conductor real verificado y un proceso de alta.** El panel de operación ya aprueba, pero **la app no tiene pantalla para subir documentos** (la API sí) y no está definido qué documentos pedir (NEG-03). Hoy aprobás a mano sin verificar.
5. **Monitoreo de errores.** No hay reporte de fallas de la app ni alertas de la API. Si algo se rompe en el teléfono de un usuario, no nos enteramos. Conviene sumar uno respetando la privacidad.
6. **Accesibilidad** con VoiceOver y texto grande en un iPhone real (UX-04).
7. **Cobro con Mercado Pago real** (INT-03): sandbox y producción. Hoy se puede lanzar solo con efectivo, pero el botón de Mercado Pago existe.
8. **SMS** (INT-01): opcional ahora que se entra con Google y Apple, pero necesario como tercera vía y para recuperar el acceso si alguien pierde su cuenta.

## C. Funciones que faltan

**Para un lanzamiento mínimo, según el propio plan:**
- Reportar un problema con un viaje y bloquear a alguien (ver A.5): **hecho; la API ya está en producción (R-056), falta la build de la app**.
- Soporte dentro de la app con un canal real.
- Subida de documentos del conductor y su revisión de punta a punta.
- Recibo por correo o descargable (hoy solo se comparte desde el historial).
- Comisión, frecuencia de liquidación y pagos a conductores definidos (NEG-02). El panel ya calcula pero **no transfiere dinero**; los pagos a conductores son manuales.
- Cancelación con cargo, si se quiere cobrar (hoy es sin cargo).

**Importantes, después del piloto:**
- ~~Aviso de versión obligatoria para forzar la actualización.~~ **Hecho el 20/10/2026 ([R-055](REGISTRO.md), [ACTUALIZACION](ACTUALIZACION.md)); la API ya está en producción sin exigir nada ([R-056](REGISTRO.md)); falta la build de la app.**
- ~~Mejor manejo de mala conexión y de sesión vencida.~~ **Hecho en el código el 20/10/2026 ([R-055](REGISTRO.md)); falta la prueba en un iPhone.**
- Recuperación de cuenta.
- Bloqueo o suspensión de pasajeros desde operación (hoy solo se gestionan conductores).
- Factura o comprobante fiscal si corresponde (AFIP), a consultar con un contador.
- Tiempo real en lugar de consultas cada 2 segundos, si crece el uso.

**Expansión, sin fecha:**
- Android (AND-01 a AND-03), viajes programados, varias paradas, favoritos, promociones y referidos, tarjetas guardadas, navegación dentro de la app, incentivos para conductores, Live Activities.

**Lo que ya tiene** (para no subestimarlo): pedir, seguir y cancelar viajes, cuatro categorías, PIN, chat, calificación y propina, historial, direcciones guardadas, centro de seguridad (compartir viaje y llamar al 911), modo conductor completo con ganancias e historial, modo claro y oscuro, eliminación de cuenta, panel de operación con aprobación, viajes, incidentes, métricas y liquidación, y un servidor con pruebas de concurrencia.

## D. Orden sugerido

1. **Ahora, en paralelo:** (a) Santino elige el proveedor de mapas y define el contacto de soporte y el titular legal; (b) Claude suma push en la app, el botón de reportar y la subida de documentos; (c) Codex termina la ruta de reportes y arma el entorno de revisión.
2. **Piloto cerrado en TestFlight** con 2 a 5 personas, un conductor real y dos teléfonos. Se mide, se corrige y se prueba el cobro.
3. **Envío a revisión** cuando estén A.1 a A.5 resueltos y la ficha completa. Contar con **una o dos rondas de rechazo** como parte normal del proceso.
4. **Lanzamiento escalonado** en una ciudad, con soporte atendido, y recién después sumar ciudades, categorías y Android.

## E. Decisiones que necesito de Santino

Proveedor de mapas, titular legal y contacto de soporte, tipo de cuenta de Apple, ciudad y categorías del primer lanzamiento, documentos que se piden a los conductores, comisión y frecuencia de liquidación, si se activa el SMS, y si se habilita el demo para el revisor.
