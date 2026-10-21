# UX de MOVI — inventario y pulido (UX-01 / UX-02 pasajero, UX-03 conductor)

Claude Code, 18/10/2026, Argentina. Evidencia en [evidence/pasajero](evidence/pasajero); registro en [REGISTRO R-005](REGISTRO.md).

**Entorno de la evidencia:** app web de Expo (`mobile/`) en Chromium headless (Playwright 1.60), 390×844 y 320×568, claro y oscuro, ubicación simulada en Oberá. API local en modo desarrollo contra `movi_test` (simulador de conductores ×4). Cuenta sintética 11 0000 0077, eliminada al final. **No** es evidencia nativa: Liquid Glass, hojas nativas, Apple/Google Maps, hápticos, lector de pantalla y texto grande quedan para builds en teléfono (UX-04, QA-03).

## Sistema de diseño (`mobile/src/theme`, compartido por el modo pasajero y el modo conductor)

| Pieza | Inventario |
| --- | --- |
| Color | Tinta `#0E0F13` + amarillo MOVI `#FFC915`; paletas clara/oscura en `tokens.ts`; `partner.mercadoPago` para Mercado Pago |
| Tipografía | Figtree 400–800; escala display/title1-3/headline/body/callout/subhead/footnote/caption/overline/price; `maxFontSizeMultiplier` 1.4 |
| Espaciado y forma | Margen lateral 20; escala 2–48; radios 8–32 (panel 32, píldora) |
| Movimiento | Resortes `snappy/gentle/bouncy/sheet`; Reanimated respeta "Reducir movimiento" del sistema; la ruta que "se dibuja" también |
| Componentes | `components/ui`: Text, Button (primary, secondary, accent, ghost, danger, outline, ink), IconButton, PressableScale, Glass, MapSheet, Screen, SheetScreen, TextField, ListRow/Card/Divider, Chip, Stars, Plate, Avatar, Skeleton, Toast |
| Mapa | `components/map`: MoviMap (nativo y web), Pins (origen ●, destino ■, etiqueta, auto con rumbo, autos cercanos), MapRoute |
| Iconos e ilustración | lucide-react-native 1.59 con trazo 2.2–2.4; vehículos, logo y celebración propios en SVG |
| Lenguaje | Español rioplatense con voseo, sin errores técnicos crudos |

## Contraste medido (WCAG 2.x AA: texto 4.5:1, controles 3:1)

| Uso | Antes | Después |
| --- | --- | --- |
| Texto terciario (pistas, "Desde/Hasta", rótulos) / blanco · gris claro | 2.91 · 2.64 ❌ | `#666A76` 5.40 · 4.91 ✅ |
| Texto secundario / blanco · gris claro | 6.45 · 5.86 | `#4D505C` 8.02 · 7.29 (mantiene jerarquía sobre el terciario) |
| Éxito / blanco · fondo suave | 4.01 · 3.58 ❌ | `#117A3E` 5.42 · 4.84 ✅ |
| Peligro / fondo suave | 4.15 ❌ | `#C2262C` 5.10 ✅ |
| Info / fondo suave | 4.48 ❌ | `#1D4ED8` 5.81 ✅ |
| Texto legal en amarillo | 4.39 ❌ | `#584810` 5.80 ✅ |
| Blanco sobre azul Mercado Pago | 3.00 ❌ | `#0069AD` 5.79 ✅ |
| Estrella vacía (control) | 1.53 ❌ | token `control` `#878A96` 3.44 ✅ |
| Oscuro: texto terciario / panel · gris | 3.66 · 3.41 ❌ | `#8F929E` 5.83 · 5.42 ✅ |
| Oscuro: estrella vacía | — | `#6B6E79` 3.55 ✅ |

Pares que ya cumplían: texto principal (≥16:1), botón primario (19:1), acento (11.8:1), estados en oscuro (≥5.1:1). Los bordes decorativos (`border`, `borderStrong`) no identifican controles por sí solos y no se tomaron como criterio 1.4.11.

## Pantallas y estados verificados

| Pantalla | Estados con captura (claro salvo indicación) |
| --- | --- |
| Bienvenida | normal, compacta 320×568 |
| Permiso de ubicación | normal |
| Celular | vacío (botón deshabilitado visible), incompleto, válido, compacto |
| Código | modo desarrollo, código incorrecto |
| Nombre | normal |
| Inicio | invitado, con sesión, oscuro, compacto, **sin ubicación** (aviso) |
| Búsqueda | sin texto, resultados, sin resultados |
| Opciones | invitado, con sesión, remis seleccionado, oscuro, compacto, **error de red**, **sin ubicación → elegir partida**, partida elegida |
| Buscando conductor | claro, oscuro |
| Conductor en camino / llegó | claro, oscuro, compacto |
| Chat | vacío/saludo, mensaje y respuesta |
| Seguridad, cancelar, nota, pago | hojas (en web se ven a pantalla completa) |
| En viaje | claro, oscuro |
| Llegada y calificación | claro, oscuro, con estrellas/etiquetas/propina |
| Cancelado | compacto |
| Historial / detalle | con viajes, oscuro, **error de red** |
| Cuenta / datos / lugares | claro, oscuro |

## Hallazgos y correcciones

| ID | Severidad | Hallazgo | Corrección |
| --- | --- | --- | --- |
| UX-H01 | Alta | Sin permiso de ubicación la app cotizaba y permitía pedir desde el centro de Oberá sin avisar: el conductor iría a un lugar equivocado | Aviso "No sabemos dónde estás" con "Activar"; sin ubicación no se cotiza hasta elegir el punto de partida (búsqueda o mapa) |
| UX-H02 | Media | Historial con falla de red mostraba "Todavía no viajaste" | Estado de error con mensaje y "Reintentar"; indicador al cargar más páginas |
| UX-H03 | Media | Los botones deshabilitados se veían activos: la opacidad animada pisaba la del estado (modo pasajero y modo conductor) | Opacidad dentro del estilo animado de `PressableScale`; `accessibilityState.disabled` |
| UX-H04 | Media | Contraste insuficiente en 9 pares (tabla anterior) | Tokens nuevos, compartidos con Conductor |
| UX-H05 | Media | Contactos y links legales inventados (`hola@movi.ar`, WhatsApp ficticio, URLs) contra D-007 | `EXPO_PUBLIC_SUPPORT_EMAIL/WHATSAPP`, `EXPO_PUBLIC_TERMS_URL/PRIVACY_URL`; sin valor no se muestran |
| UX-H06 | Baja | El aviso de invitado tapaba el título y el botón atrás del ingreso | Explicación dentro de la pantalla ("Para pedir tu viaje…") |
| UX-H07 | Baja | Al calificar se prometía "Le llegan $X de propina" | Texto según forma de pago: en efectivo se recuerda sumarla; con Mercado Pago, que va en el pago |
| UX-H08 | Baja | Subtítulos de listas cortados en una línea (seguridad, cuenta) | Hasta dos líneas |
| UX-H09 | Baja | Controles por debajo de 44 pt (chips y botón chico 38, estrellas 42) | Área táctil extendida con `hitSlop` sin cambiar el aspecto |
| UX-H10 | Baja | La ruta animada ignoraba "Reducir movimiento" | `useReducedMotion` en `useProgressivePoints` |
| UX-H11 | Baja | Cancelar con conductor asignado no explicaba el efecto | "Le avisamos a tu conductor…" |
| UX-H12 | Baja (web) | `Linking.openSettings` no existe en web y fallaba al tocar centrar | Mensaje para el navegador; en nativo abre Ajustes |
| UX-H13 | — | La API podrá devolver ETA vacía | `pickupEtaMin: number \| null`; la app muestra "Sin estimación de llegada" |
| UX-H14 | Baja | A 320 pt "Trabajo" se partía en dos líneas en las tarjetas de lugares | Rótulo en una línea; el "+" pasa al subtítulo ("+ Agregar") |
| UX-H15 | Baja | Etiquetas de los pines cortadas contra el borde al encuadrar conductor y recogida | Margen lateral del encuadre 48 → 72 pt |
| UX-H16 | Baja | En pantallas bajas (≤ 700 pt) las opciones tapaban casi todo el mapa; tarjeta del conductor apretada a 320 pt | Filas compactas y patente chica en pantallas angostas |

## Pendientes de otros responsables (no se corrigieron desde la interfaz)

- **API (Codex, API-0x / INT-02):** la cotización inventa la ETA de recogida (`pickupEtaMinutes`) aunque no haya conductores; la app ya acepta `null`. La geocodificación inversa toma comercios como "tu ubicación" ("Papelera Mercedes"): conviene calle y altura.
- **Datos semilla / NEG-03:** la categoría Remis dice "Remisería habilitada", una afirmación de habilitación no verificada.
- **NEG-01:** "Precio cerrado… sin tarifa dinámica" y "Cancelar no tiene costo" describen el comportamiento actual; confirmarlos como política antes del lanzamiento.
- **LEG-01 / IOS-04:** sin URLs legales la bienvenida no muestra el aviso de términos; es requisito antes de tienda.
- **UX-04 (dispositivo):** lector de pantalla, texto ampliado, foco/teclado y movimiento reducido en iOS.
- **Bajos aceptados:** el aviso de "conductor aceptó" cubre unos segundos la barra de estado del viaje; sombra del mapa inclinado de bienvenida en web.

## Modo conductor (UX-03)

Claude Code, 18/10/2026. Evidencia en [evidence/conductor/ux-03](evidence/conductor/ux-03) (carpetas `claro`, `oscuro` y `chico`); registro en [REGISTRO R-012](REGISTRO.md). Mismo entorno que arriba, pero con la API local **sin** conductores simulados (configuración `api-ux`, puerto 8788). El conductor es la cuenta sintética 11 0000 0088 y el pasajero lo simula el propio guion por API (11 0000 0089); ambas se eliminan al terminar.

**Estados con captura, 24 por variante (claro 390×844, oscuro 390×844 y chico 375×667, 72 en total):** bienvenida, celular, código, registro vacío y completo, inicio desconectado, esperando pedidos, oferta con cuenta regresiva, yendo a buscar, llegada, llegada con mensaje sin leer, chat, PIN vacío y PIN incorrecto, en viaje, confirmar finalización, cobro en efectivo y confirmación, inicio con el importe del día, actividad, historial, detalle del viaje, cuenta (arriba y abajo) y ayuda y privacidad. Pendiente, suspendido, sin conexión y vacíos: [R-004](REGISTRO.md) (`evidence/conductor`).

| ID | Severidad | Hallazgo | Corrección |
| --- | --- | --- | --- |
| UXC-H01 | Media | Icono de Mercado Pago con un celeste fijo (`#009EE3`, ≈2,7:1 sobre el fondo gris): menos que el 3:1 que pide WCAG para elementos gráficos | Usa `partner.mercadoPago` (`#0069AD`, ≈5:1), el mismo del modo pasajero |
| UXC-H02 | Media | Interruptor "En línea" apagado: pista casi del color de la perilla blanca (≈1,2:1), el estado se distinguía solo por el texto | La pista apagada usa el token `control` (≈3,4:1) |
| UXC-H03 | Baja | Número del globo de mensajes sin leer de 11 pt | 12 pt |
| UXC-H04 | Media | Actividad: fecha en formato ISO ("2026-10-18") y "1 viajes" | Fecha en español ("Domingo 18 de octubre") y `plural()` en `lib/format.ts` |
| UXC-H05 | Baja | PIN incorrecto: los intentos restantes aparecían dos veces (renglón y error) y "Te quedan 1 intentos" | Se oculta el renglón cuando hay error; singular correcto |
| UXC-H06 | Baja | Interruptor de "Sonido de pedidos" con los colores por defecto del sistema, distintos a los de la marca | Pista verde de la marca (`success`), gris `control` apagado y perilla blanca |
| UXC-H07 | Media | Etiquetas del mapa cortadas en el borde de la pantalla en la oferta y en el viaje ("Retiro · Plaza San Mar…", "erminal de Ómnibus") | El mapa deja 104 px a cada lado al encuadrar la ruta (`fitPadding`) |

**Pendientes y límites del conductor**

- **Texto de desarrollo visible en Ayuda y privacidad** ("El canal de soporte todavía no está habilitado. Debe configurarse antes del lanzamiento", y el aviso de política legal): es veraz y respeta D-007, pero no debería llegar a una revisión de Apple. Se reescribe cuando existan canal de soporte y URLs legales (NEG-03, LEG-01).
- **Componentes duplicados**: el modo conductor mantiene su propio `paymentInfo`, `Feedback` y `FormScreen` (`mobile/src/driver`) junto a los del pasajero. Se alinearon los colores, pero falta unificar los componentes en una refactorización que no cambie la interfaz.
- **Casos límite del conductor** (fase `driver-edge`, [R-017](REGISTRO.md)): oferta rechazada, oferta vencida, cancelación del pasajero y del conductor, "No vino" y viaje de Mercado Pago pasan en la vista web. **No cubierto:** texto ampliado y lector de pantalla. Tampoco el deslizador "Deslizá para finalizar" (en web se usa un botón con confirmación explícita, así que el gesto, los hápticos, el sonido de pedidos y la ubicación en segundo plano necesitan un iPhone: UX-04 y QA-03).
- **Solo web:** una línea vertical fina sobre el mapa claro/oscuro es una junta entre mosaicos del mapa de OpenStreetMap en el navegador; no existe en iOS (Apple Maps).

## Texto grande (UX-04, parcial)

Claude Code, 18/10/2026. Evidencia en [evidence/texto-grande](evidence/texto-grande) (13 pantallas a ×1,4); registro en [REGISTRO R-021](REGISTRO.md). En iPhone el texto lo agranda el sistema ("Texto más grande") y `Text` lo limita a `maxTextScale` = **×1,4** (`mobile/src/theme/tokens.ts`), equivalente a la talla xxxLarge. Para probarlo en la vista web, donde el sistema no escala nada, `EXPO_PUBLIC_FONT_SCALE` multiplica la escala tipográfica (solo en web y solo si la variable existe; las configuraciones `app-web-ux-text14` y `app-web-ux-text20` de `.claude/launch.json` la fijan en 1,4 y 2) y la fase `text` de `scripts/ux-modes.mjs` recorre las pantallas principales de los dos modos.

| ID | Severidad | Hallazgo a ×1,4 | Corrección |
| --- | --- | --- | --- |
| UXT-H01 | Alta | Actividad del conductor: el selector de día (Anterior, fecha, Siguiente) se desbordaba y el botón "Siguiente" quedaba cortado | La fecha arriba y los dos botones debajo, mitad y mitad |
| UXT-H02 | Alta | Inicio del conductor: la barra superior (interruptor "Desconectado" + importe de hoy) se apretaba y cortaba el importe | Con texto ampliado (`useTextScale() > 1.15`) el importe sale de la barra; sigue en el panel "Importe de hoy" |
| UXT-H03 | Media | Etiqueta del mapa ("Retiro · Plaza San Martín") con ancho fijo: truncaba y se salía de la pantalla | El ancho y el margen del encuadre del mapa acompañan la escala de texto |

El resto (bienvenida, celular, inicio, cuenta, pago, actividad, seguridad, conductor en línea, oferta, cuenta y ayuda) se acomoda sin recortes ni desbordes horizontales: las pantallas verificadas son las 13 de la carpeta de evidencia.

**Límites.** Por decisión de diseño el texto no pasa de ×1,4: las tallas de accesibilidad de iOS (hasta ×3,1) quedan limitadas a ×1,4. No se probó un diseño para ×2 o más (`app-web-ux-text20` queda para esa decisión), así que **no conviene declarar soporte completo de "Texto más grande"** en las etiquetas de accesibilidad de la tienda sin esa prueba. La simulación solo escala la escala tipográfica del tema: el texto con tamaño propio (por ejemplo el campo del PIN) y el comportamiento real del sistema se confirman en un iPhone.

## Bienvenida de la app (reemplaza al movimiento con scroll)

Claude Code, 19/10/2026. Evidencia en [evidence/app-bienvenida](evidence/app-bienvenida); registro en [REGISTRO R-035](REGISTRO.md). La bienvenida con la ilustración que se mueve al deslizar y el "Así funciona" con la ruta animada ([R-024](REGISTRO.md)) y después la escena por capas ([R-032](REGISTRO.md)) se quitaron a pedido de Santino: la app no necesita una landing. Ahora es una sola pantalla de registro:

- **Dos caminos:** "Quiero viajar" (celular del pasajero) y "Quiero manejar" (ingreso del conductor, con revisión de la cuenta antes de empezar).
- **Iniciar sesión:** "¿Ya tenés cuenta?" abre una segunda vista que pregunta con qué modo entrar ("Entrar como pasajero" o "Entrar como conductor"); registrarse e ingresar es el mismo flujo de celular + código, así que no hay pantallas distintas. "Volver" regresa a la primera vista.
- **Sin cuenta:** "Ver precios sin cuenta" se conserva como acción discreta.
- **Accesibilidad:** una columna que se desplaza si el texto es grande o la pantalla chica (probado a ×1,4 y a 320×568), controles de 44 px o más con nombre, títulos reales y cambio de vista anunciado.
- **Límites:** verificado en la vista web; falta iPhone y VoiceOver.

## Ingreso: Apple, Google o celular (R-036)

Claude Code, 19/10/2026. Evidencia en [evidence/ingreso-social](evidence/ingreso-social); registro en [REGISTRO R-036](REGISTRO.md); funcionamiento y pasos externos en [LOGIN](LOGIN.md). "Quiero viajar", "Quiero manejar" y "Iniciar sesión" llevan a **¿Cómo querés ingresar?** (`/auth/methods`, fondo amarillo como la bienvenida): **Continuar con Apple** (botón nativo de Apple en iOS), **Continuar con Google** y **Continuar con mi celular**, con la aclaración "Si elegís Apple o Google, te pedimos verificar tu celular una sola vez" (solo cuando la API exige celular, `phoneRequired`). Desde [R-038](REGISTRO.md) la primera beta no exige celular: con Google o Apple se crea la cuenta y se entra directo (el pasajero sigue a "¿Cómo te llamás?" y el conductor a su registro, que pide un **Celular de contacto**), y "Continuar con mi celular" se oculta si la API no puede mandar el código (capturas `social-8-sin-celular` y `social-9-conductor-registro`). Con la exigencia encendida, una cuenta externa nueva sigue a **Falta verificar tu celular** ("Entraste con Google, Pia…") y después al código de siempre; con una ya vinculada se entra directo. Si el teléfono no ofrece ninguna forma externa, se va directo al celular.

- **Accesibilidad:** los tres botones son el mismo componente (`MethodButton`), de 56 px como mínimo y **crecen con el texto grande**: a ×1,4 y en 320×568 el texto se parte en dos líneas sin cortarse ni salirse del recuadro (el primer intento con alto fijo se cortaba: corregido); nombres propios para el lector, error en una región que se anuncia y fondo con contraste AA.
- **Marca:** el botón de Apple es el nativo (estilo negro, "Continuar con Apple"); la "G" de Google lleva sus cuatro colores sin modificar.
- **Límites:** verificado en la vista web con tokens simulados; falta probar con cuentas reales y en un iPhone (VoiceOver incluido).

## Accesibilidad para lector de pantalla y zonas táctiles (UX-04, parcial)

Claude Code, 18/10/2026. Evidencia en [evidence/accesibilidad](evidence/accesibilidad) (`a11y.json`, antes y después); registro en [REGISTRO R-025](REGISTRO.md). La fase `a11y` de `scripts/ux-modes.mjs` recorre 15 pantallas de los dos modos (incluida la oferta del conductor) y revisa el árbol de accesibilidad de la vista web: controles sin nombre, zonas táctiles menores a 44 px, pantallas sin título e imágenes sin descripción.

| Resultado | Antes | Después |
| --- | --- | --- |
| Controles sin nombre accesible | 0 | 0 |
| Pantallas sin título (encabezado) | 5 | 0 |
| Imágenes sin descripción ni marca de decorativas | 2 | 0 |
| Zonas táctiles menores a 44 px | 12 | 4 (falsos positivos, ver abajo) |

**Correcciones:** títulos reales para el lector en la bienvenida del pasajero y del conductor, la cuenta del pasajero, "Buscando viajes cerca" y "Nuevo pedido" del conductor; las ilustraciones se ocultan como decorativas (`aria-hidden`, `accessible={false}`); los botones de volver y cerrar pasan de 42 a 44 px (con `hitSlop` de 6 llegan a 56); el campo del celular ocupa toda su caja, así que tocar en cualquier parte lo enfoca (antes solo la franja del texto, de 25 px).

**Las 4 zonas que la auditoría sigue marcando:** los tres botones del selector de apariencia (38 px de alto) llevan `hitSlop` vertical de 4, o sea 46 px efectivos en iPhone, pero la vista web no representa el `hitSlop`; y el interruptor "Sonido de pedidos" mide 40×20 en la web, mientras que en iPhone es el control del sistema de 51×31. No se tocaron.

**Límites:** el árbol de la vista web no es VoiceOver: el orden de lectura, los anuncios en vivo, el foco al abrir hojas y el gesto de deslizar para finalizar solo se confirman con VoiceOver en un iPhone; el contraste ya está medido (UX-02), el texto grande en el apartado anterior; movimiento reducido solo se verificó en el código (`useReducedMotion`).

## Reproducir

1. API local contra `movi_test`: `npm start` en `api/` (o la configuración `api` de `.claude/launch.json`). **Si otro agente está editando `api/`**, usar una copia fija del último commit: `node scripts/api-snapshot.mjs` y la configuración `api-ux-snap` (puerto 8788, sin conductores simulados), como se explica en [REPARTO](REPARTO.md); `tsx watch` reinicia la API en cada guardado ajeno y un cambio a medias rompe las corridas.
2. App web: configuración `app-web-ux` (puerto 8083, `EXPO_PUBLIC_API_URL` local).
3. Capturas: `node scripts/ux-capture.mjs docs/evidence/pasajero [fases]` con `PLAYWRIGHT_CORE` apuntando a una instalación de `playwright-core@1.60.0` fuera del repo. Fases: `light` (recorrido completo con un viaje), `lightrest`, `dark`, `compact`, `denied`, `homes`, `login` (sesión por API, para correr fases sueltas) y `cleanup` (borra la cuenta sintética). El guion rechaza URLs que no sean locales y guarda la sesión en la carpeta temporal del sistema. Las capturas de [antes](evidence/pasajero/antes) muestran cinco estados previos a las correcciones.
4. Conductor: configuración `api-ux` (API sin conductores simulados, puerto 8788) y `app-web-ux`; luego `node scripts/ux-modes.mjs <carpeta> driver driver-dark driver-compact` con `PLAYWRIGHT_CORE`. Cada fase usa las cuentas sintéticas 11 0000 0088/0089 y las limpia con `node --import tsx scripts/run-integration.ts driver-ui cleanup` desde `api/`. Otras fases: `driver-edge` (casos límite, tarda unos 5 minutos por la espera de "No vino"), `rider-retry` (pasajero que cancela y vuelve a pedir), `bridge` (un solo SMS para los dos modos), `modes` y `ride`. La API limita los códigos por hora a cada celular (429): los guiones nuevos eligen teléfonos al azar dentro del rango reservado de Claude (ver [REPARTO](REPARTO.md)).
5. Contraste: los valores de la tabla salen de la fórmula de luminancia relativa de WCAG aplicada a los tokens (mezclando transparencias sobre su fondo).

## Menos rebote (19/10/2026)

Claude Code, a pedido de Santino tras probar la primera TestFlight en un iPhone: "todo tiene efecto rebote, queda exagerado". Causa: las entradas de pantalla usaban `springify()` con el resorte por defecto de Reanimated (poco amortiguado: pasa de largo y vuelve) y los resortes del tema (`motion.snappy`, `motion.bouncy`) también se pasaban; además, en iOS cada pantalla con scroll "rebota" aunque el contenido entre entero. **Cambio:** todas las entradas pasan a un resorte casi crítico (`.springify().stiffness(220).damping(30)`, sin sobrepaso), `motion.snappy` 22→30, `motion.gentle` 20→24, `motion.bouncy` 11→20 y el aplauso de `Celebrate` 9→14; las pantallas con scroll vertical corto y las filas horizontales dejan de rebotar cuando el contenido entra entero (`alwaysBounceVertical` / `alwaysBounceHorizontal` en falso; el elástico sigue al llegar al borde de un contenido largo). Verificado: `tsc`, `lint:offline` y la fase `welcome` en web; **la sensación real se confirma en el iPhone con la próxima build**. Si todavía se siente exagerado, el siguiente paso es sacar los resortes del tema por animaciones de tiempo con curva suave.

## Panel de operación (19/10/2026)

Claude Code, a pedido de Santino ("panel de administrador, con métricas, liquidación, etc."). Proyecto aparte en [`ops/`](../ops/README.md) (Preact + Vite, 21 KB comprimidos, sin servidor propio): conductores con decisión y motivo, viajes con línea de tiempo y acciones de soporte, incidentes con notas, métricas, liquidación con reglas de comisión y auditoría, sobre el contrato de [API-OPERACION](API-OPERACION.md). Ingreso con token de operador en la pestaña (el ingreso con Google queda para cuando se apruebe el alta de operadores). Roles: solo lectura, revisor y administrador, con lo que cada uno ve y puede hacer. Probado en un navegador contra la API de pruebas (administrador y solo lectura, escritorio y 390 px); **no está publicado ni conectado a producción**. Ver el detalle y lo que falta en el README del panel.

## El auto sobre la calle y números del PIN (19/10/2026)

Claude Code, de la primera prueba de Santino en un iPhone. **Auto sobre un edificio:** el GPS del conductor puede caer dentro de una manzana y el auto se dibujaba ahí. Ahora, con un viaje en curso (de camino al pasajero o con el pasajero a bordo), la app acerca el auto al punto más cercano de la ruta de calles del viaje si está a menos de 60 m (`snapToPath` en `mobile/src/lib/geo.ts`), en el mapa del pasajero y en el del conductor; más lejos (se salió de la ruta) usa el punto real. Probado la función con una calle de prueba; el efecto real se confirma en el iPhone. **Falta** lo que no tiene ruta (conductor en línea sin viaje y autos cercanos): requiere ajuste a la calle en el servidor, pedido a Codex en el bloque 9 de [ENCARGO-CODEX](ENCARGO-CODEX.md). **PIN cortado:** el campo del PIN del conductor y el del código por SMS usaban una fuente grande con el interlineado de la normal (22 puntos) y en iOS los números se cortaban; ahora llevan interlineado propio (`lineHeight` 40 y 38).

## Reportar un problema (20/10/2026)

Claude Code, [R-052](REGISTRO.md), requisito de Apple 1.2. Pantalla única para los dos modos (`components/report/ReportForm.tsx`): cinco motivos (seguridad, cobro o pago, el viaje o la otra persona, un problema de la app, otro), texto opcional (de 10 caracteres si se escribe) y "Enviar reporte"; si el motivo es de seguridad avisa que ante un peligro se llama al 911 y ofrece el botón. **Dónde está:** pasajero, en el centro de seguridad, en el chat (bandera del encabezado) y en el detalle de cada viaje del historial; conductor, en la ayuda del viaje y en el detalle del historial. Probado en la web con la fase `report` de `scripts/ux-modes.mjs` (el incidente llega a la cola de operación con su nota); evidencia en [evidence/reportes](evidence/reportes). **Falta:** probar con VoiceOver y en el iPhone, el reporte desde el chat del conductor (hoy se llega por la ayuda del viaje) y la función de **bloquear** a una persona.

## Cobros con Mercado Pago (21/10/2026)

Claude Code, [R-062](REGISTRO.md), [MERCADOPAGO](MERCADOPAGO.md). **Conductor:** Tu cuenta → "Cobros con Mercado Pago" (`/driver/account/mercadopago`): una tarjeta con el estado ("Todavía no está disponible", "Cuenta sin conectar" o "Cuenta conectada" con los últimos 4 dígitos y la fecha), cuatro puntos que explican el reparto (el pago va a tu cuenta menos la comisión de MOVI, Mercado Pago descuenta su costo, la propina es toda del conductor, sin cuenta conectada solo efectivo) y el botón "Conectar Mercado Pago" o "Desconectar" (con confirmación). En el teléfono la autorización se abre en una hoja del sistema que se cierra sola al volver a MOVI (`movi://mp/conectado`). **Pasajero:** si pide con Mercado Pago y no hay conductores conectados cerca, el pedido responde con el aviso "No hay conductores con Mercado Pago cerca ahora. Probá en unos minutos o pagá en efectivo."; al terminar el viaje "Pagar" abre el pago, y al cerrarlo la app vuelve a consultar el viaje. Probado en la web con la fase `mercadopago` de `scripts/ux-modes.mjs`; evidencia en [evidence/mercadopago](evidence/mercadopago). **Falta:** probarlo en un iPhone con Mercado Pago real.

## Bloquear a una persona (20/10/2026)

Claude Code, [R-054](REGISTRO.md), requisito de Apple 1.2. Una hoja (pasajero, `/block`) o pantalla modal (conductor, `/driver/block`) con el mismo componente (`components/block/BlockConfirm.tsx`): título "¿Bloquear a [nombre]?", cuatro puntos que explican qué pasa (no recibe tus pedidos o no ves sus pedidos, no se entera, un viaje en curso sigue como estaba y dónde se deshace) y los botones "Bloquear a [nombre]" (rojo) y "Ahora no". **Dónde está:** pasajero, en el detalle de cada viaje del historial (con conductor) y en el centro de seguridad durante el viaje; conductor, en el detalle de cada viaje del historial. **Dónde se deshace:** Tu cuenta → "Personas bloqueadas" (pasajero) y Tu cuenta → "Pasajeros bloqueados" (conductor), con `components/block/BlockedList.tsx`: nombre, vehículo y patente completa (para reconocer al conductor), "Desbloquear" con confirmación, y un texto claro si la lista está vacía. Probado en la web con la fase `block` de `scripts/ux-modes.mjs` (11 comprobaciones, incluido el efecto de punta a punta: con el bloqueo el conductor conectado no recibe el pedido y al desbloquear sí); evidencia en [evidence/bloqueos](evidence/bloqueos). **Falta:** VoiceOver y el iPhone, bloquear desde el chat y desde la pantalla del viaje en curso del conductor (hoy se llega por el historial y, en el pasajero, por el centro de seguridad), y modo oscuro y pantalla chica de estas pantallas.

## Mala conexión, actualización obligatoria y sesión vencida (20/10/2026)

Claude Code, [R-055](REGISTRO.md), guía en [ACTUALIZACION](ACTUALIZACION.md). **Actualización obligatoria** (`components/UpdateRequired.tsx`): una pantalla que tapa toda la app, con el ícono de descarga sobre el amarillo de marca, el título "Actualizá MOVI", el texto "Esta versión (1.0.0) ya no se puede usar. Necesitás la X o una más nueva para seguir pidiendo y conduciendo viajes." (o el general si todavía no se conoce la mínima), "Actualizar ahora" (solo si hay enlace; si no, pide buscar MOVI en la App Store o en TestFlight), "Ya actualicé" y la aclaración de que un viaje en curso no se pierde. No se puede cerrar. **Sin conexión** (`components/ui/ConnectionBanner.tsx`): una pastilla arriba con "Sin conexión · reintentando" que se va sola al volver y se puede tocar para reintentar; **una consulta lenta o colgada no la enciende** (se comprueba con `/health`). **Sesión vencida:** un aviso "Tu sesión venció. Ingresá de nuevo para seguir." y la sesión de ese modo queda cerrada (pasajero como invitado; conductor fuera de su pantalla). Probado en la web con la fase `connection` de `scripts/ux-modes.mjs` (19 comprobaciones, incluidas pantalla chica de 320x568 y modo oscuro de la actualización); evidencia en [evidence/conexion](evidence/conexion). **Falta:** iPhone real (modo avión, señal débil, VoiceOver), el aviso opcional de versión nueva y el enlace de la tienda.

## Avisos push: cuándo se pregunta (20/10/2026)

El permiso de avisos se pide **una sola vez** y con un aviso propio antes del del sistema ([PUSH](PUSH.md)). Pasajero: "Avisos de tu viaje — Te avisamos cuando un conductor acepta, está por llegar y cuando termina el viaje, aunque tengas la app cerrada." (botones "Activar avisos" y "Ahora no"), justo después de pedir el primer viaje. Conductor: "Avisos de pedidos — Te avisamos cuando hay un pedido nuevo para vos y cuando llega un mensaje, aunque no tengas la app abierta.", al conectarse. Si dice "Ahora no" no se vuelve a preguntar solo; el permiso se puede dar desde los Ajustes del teléfono. Apagado hasta configurar Expo y APNs; sin probar en un iPhone.
