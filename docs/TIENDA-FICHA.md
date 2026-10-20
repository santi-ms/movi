# Ficha de tienda — borrador para aprobación

Codex, R-045, 19/10/2026. Contenido preparado, no enviado ni aprobado legalmente. Contrastar con la build elegida y [APPLE-REVIEW](APPLE-REVIEW.md); no anunciar funciones de 010–019 que solo están en movi_test. La app es única, bundle `ar.movi.app`.

## Nombre, subtítulo y textos breves

**Nombre creado en App Store Connect:** MOVI: Viajes en tu ciudad

**Subtítulo propuesto:** Pedí viajes en tu ciudad

**Descripción corta propuesta para Play Store, posterior:** Consultá el precio, pedí tu viaje y seguí el recorrido desde una sola app.

**Texto promocional propuesto:** Consultá el precio antes de pedir, elegí tu destino y seguí tu viaje. Si querés manejar, completá tu registro para que revisemos tu cuenta.

**Palabras clave propuestas:** transporte,viaje,conductor,pasajero,ciudad,movilidad,traslado,argentina

No usar nombres de competidores, ciudades no confirmadas ni promesas de llegada/disponibilidad inmediata.

## Descripción larga propuesta

MOVI reúne el modo pasajero y el modo conductor en una sola app.

Si querés viajar, elegí desde dónde salís y a dónde vas, consultá el precio y revisá las opciones disponibles antes de confirmar. Podés consultar precios sin crear una cuenta. Para pedir un viaje, ingresá con Google o Apple cuando estén habilitados.

Durante el viaje podés ver su estado, identificar al conductor y al vehículo asignados y comunicarte por el chat del pedido. Al encontrarte, compartí el PIN del viaje para que el conductor pueda iniciarlo. Después podés revisar tu actividad y calificar la experiencia.

Si querés manejar, entrá al modo conductor y completá tus datos de contacto y del vehículo. Tu cuenta necesita revisión y aprobación antes de poder recibir pedidos. Cuando estés habilitado, podés conectarte, responder ofertas y consultar tu actividad desde ese modo.

La disponibilidad depende de la ciudad, las categorías habilitadas y los conductores conectados. Los tiempos de llegada son estimaciones. Revisá siempre el origen, el destino, el precio y el medio de pago que muestre el pedido.

El modo conductor puede usar la ubicación en segundo plano mientras está conectado o durante un viaje, con tu permiso, para mantener actualizada la posición del vehículo. El modo pasajero no necesita seguimiento en segundo plano.

Cada modo mantiene su propia sesión y permite solicitar la eliminación de su cuenta desde Cuenta. Si usás ambos modos, revisá la eliminación en cada uno. La política de privacidad explica qué datos históricos deben conservarse.

## Categoría y edad: propuesta, no declaración final

- Categoría principal propuesta: Viajes / Travel. Secundaria opcional: Navegación, solo si corresponde al alcance confirmado; no es una app de navegación giro a giro propia.
- Completar el cuestionario vigente de Apple con hechos de la build: comunicación entre pasajero y conductor, ubicación y checkout externo si se habilita. No inventar una calificación 4+/13+/18+: Apple la calcula a partir de las respuestas. No marcar categoría infantil ni prometer uso por menores sin definir edad/capacidad y protección aplicables.
- [PENDIENTE: edad mínima comercial/legal, respuestas del cuestionario y clasificación resultante aprobadas por Santino].
- Idioma: español de Argentina. Disponibilidad territorial propuesta: Argentina, [PENDIENTE: confirmar ciudades/categorías y territorios de distribución].

Referencia oficial: [calificaciones por edades de Apple](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions).

## URLs previstas

| Campo | Destino previsto | Condición |
| --- | --- | --- |
| Soporte | `https://moviapp.ar/soporte` | Dominio registrado según ESTADO; sitio protegido/noindex según Claude. No presentarlo como soporte público operativo todavía |
| Privacidad | `https://moviapp.ar/privacidad` | Borrador legal pendiente, debe quedar público y coincidir con build/API antes de envío |
| Términos | `https://moviapp.ar/terminos` | Igual condición, sin campos PENDIENTE al publicar |
| Marketing | `https://moviapp.ar` | Publicación por Claude/Santino cuando se autorice, no modificada en este encargo |

[PENDIENTE: responsable, contacto real de soporte y privacidad, horarios y URLs efectivamente accesibles]. No publiqué ni cambié DNS/sitio para verificar estos destinos.

## Notas vigentes para el revisor, para completar antes del envío

MOVI permite solicitar viajes y usar el modo conductor desde una sola app. La interfaz está en español de Argentina. Se puede consultar el precio sin cuenta; para pedir un viaje se usa el ingreso con Google o Apple habilitado en la build. La primera beta usa la API de producción y no depende de SMS. El SMS no está activo y no debe usarse como único acceso de revisión.

Para cambiar de modo, usá Cuenta y la opción para manejar con MOVI. Cada modo tiene sesión propia. La cuenta de conductor requiere un perfil completo y aprobación. Si no hay ubicación o el dispositivo está fuera de cobertura, elegí un origen manual dentro de la zona confirmada.

[PENDIENTE: acceso privado reproducible para el revisor, perfil de conductor aprobado para revisión, ciudad/origen/destino y cómo demostrar un pedido sin simular tráfico en producción]. No usar la identidad personal de Santino ni copiar claves/códigos a este documento. Cargar cualquier credencial aprobada solo en el campo privado de App Store Connect. El pedido sintético de B-010 solo funciona en demo aislado y cuenta marcada; el demo está en pausa, no anunciarlo como disponible.

El PIN confirma el inicio del viaje. El chat está disponible durante el viaje activo. La ubicación en segundo plano se pide solo para el conductor cuando se conecta; no se usa para publicidad por las funciones implementadas. Pagos habilitados corresponden a un servicio físico, no a bienes digitales; no declarar Mercado Pago real hasta verificar su configuración y recorrido.

Eliminar pasajero y eliminar conductor son acciones separadas desde Cuenta. Se impide borrar durante un viaje en curso; el histórico conservado puede mantener datos indirectamente identificables. Las notas no deben prometer anonimización total.

[PENDIENTE: nombre, correo y teléfono de quien atiende App Review; comprobación nativa de ambos modos y de los permisos que se declaren]. El ingreso real inicial en TestFlight registrado por Claude no verifica el viaje completo ni las integraciones nuevas.

## Novedades de la versión 1.0, propuesta

Primera versión de MOVI: consultá precios, pedí viajes donde el servicio esté disponible y usá el modo conductor desde una sola app. Ingreso con Google y Apple, actividad de viajes y registro de conductor sujeto a aprobación.

Antes de pegar el texto, confirmar que cada función esté accesible en la versión y entorno enviados. No anunciar push, carga documental, liquidaciones o Mercado Pago real por estar preparados solo en la API de pruebas. Capturas: reales de la build por Claude, sin datos personales; los diseños anteriores de tienda son borradores.
