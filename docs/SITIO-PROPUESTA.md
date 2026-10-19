# Sitio de MOVI — propuesta, B-017

18/10/2026, Codex, R-027. **Solo propuesta autorizada en este chat. Construcción, dominio, conexión a Vercel y publicación esperan aprobación de Santino.** Codex no creó ni publicó un sitio en esta entrega; se preserva `site/` aparecido concurrentemente en el trabajo de Claude, sin atribuirle una autorización ni incluirlo en nuestros commits.

## Estructura propuesta

| Ruta | Contenido | Condición de salida |
| --- | --- | --- |
| `/` | Marca, bienvenida por capas, cómo pedir un viaje, modo conductor, preguntas frecuentes, acceso a soporte y legales | Afirmaciones acordes al estado real; botones de tienda solo cuando exista enlace público autorizado |
| `/privacidad` | [Borrador de privacidad](legales/PRIVACIDAD-BORRADOR.md), fecha y versión | Identidad, proveedores, finalidades y retención revisados y aprobados |
| `/terminos` | [Borrador de términos](legales/TERMINOS-BORRADOR.md) | Modelo de prestación, cobertura, tarifas, cancelaciones, pagos y responsabilidad definidos |
| `/soporte` | [Borrador de soporte](legales/SOPORTE-BORRADOR.md), ayuda y eliminación por modo | Canal real probado, responsable y tiempos confirmados |

Recomiendo un proyecto web separado de la API en Vercel, dentro del mismo equipo, para mantener independientes los despliegues y las URLs legales. La API conserva `api/` y `gru1`. Un sitio estático no necesita una nueva base, secretos de Neon, login, checkout ni formularios que almacenen datos. Dominio final y eventuales gastos los decide Santino; no se reservó ni compró ninguno.

Codex: contenido, contraste con backend, propuesta de configuración y futura infraestructura autorizada. Claude: interfaz, accesibilidad y movimiento con `design/layers/`. Antes de editar código del sitio se acuerda carpeta/dueño en BUZON. Ningún agente debe interpretar este documento como aprobación de implementación.

## Texto de inicio propuesto

**Título:** «Tu próximo viaje, con MOVI».

**Bajada previa al lanzamiento:** «Estamos preparando una app para pedir viajes y manejar, con los dos modos en un mismo lugar».

**Cómo funciona:** «Elegí de dónde salís y a dónde vas. Revisá el precio y pedí tu viaje. Cuando llegue tu conductor, compartí el PIN para comenzar».

**Modo conductor:** «Tu jornada en un solo lugar: pedidos, recorrido, cobros y actividad». Aclarar que el registro está sujeto a revisión antes de conducir; no prometer aprobación inmediata.

**Disponibilidad:** «La disponibilidad, las ciudades y la fecha de lanzamiento se anunciarán por nuestros canales oficiales». Oberá sigue siendo referencia técnica: no anunciar cobertura comercial confirmada.

Durante una beta aprobada se podrá sustituir la bajada por una invitación concreta con sus límites. No publicar “descargá ahora”, tiempos garantizados, precios promocionales, cifras de usuarios, testimonios, seguridad certificada ni insignias de tiendas ficticias.

B-017 ahora registra el deseo de dominio propio y botones de tiendas: incorporar al diseño propuesto espacios App Store/Google Play con “Próximamente” hasta contar con enlaces oficiales, o TestFlight solo si la invitación pública está autorizada. Compra del dominio por Santino. Smart App Banner y enlaces universales/App Links se coordinarán con Claude al existir dominio, identificadores y destinos reales; no generar asociaciones o metadatos con IDs inventados.

## Diseño que se propone aprobar después

Inicio con la escena de bienvenida y desplazamiento suave por capas; las páginas legales serán texto legible, con navegación y anclas estables. Figtree, amarillo de marca con texto negro, versión oscura y movimiento reducido. Una sola librería de movimiento elegida por Claude, sin imponer GSAP y Framer a la vez. El contenido y los enlaces deben funcionar si la animación o JavaScript fallan. No crear animaciones en esta etapa.

Presupuesto inicial: priorizar carga de texto/CTA, cargar ilustración de forma diferida, comprimir recursos al integrar y medir en teléfono. Evitar video automático y rastreadores por defecto. Si se añade analítica, formularios o nuevos proveedores, revisar primero inventario y textos; no colocar un banner de cookies que no corresponda a la implementación real.

## Puertas antes de publicar

1. Santino aprueba construir el sitio y luego la publicación concreta. Son decisiones distintas de aprobar los borradores.
2. Completar los campos pendientes en los tres borradores; responsable legal revisa términos/privacidad. No publicar marcadores `PENDIENTE`.
3. Confirmar canal de soporte y probar una consulta; contrastar borrado por modo y datos conservados con la API desplegada, no solo con el código local.
4. Verificar enlaces absolutos HTTPS finales, acceso público sin login, claro/oscuro, teclado/lector, texto grande y movimiento reducido. Las notas de Apple reciben las URLs solo después de comprobarlas.
5. Revisar commit/diff y permisos de despliegue; no incluir `.env`, credenciales de revisión, PIN, capturas privadas o `output/`. Si hubiera ejecución de servidor, fijarla en São Paulo.

No se necesita que Santino apruebe cada detalle de diseño después de autorizar el alcance; las decisiones legales/comerciales y publicación sí requieren sus datos/OK. B-017 permanece pendiente de aprobación de implementación.
