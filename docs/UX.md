# UX de MOVI Pasajero — inventario y pulido (UX-01 / UX-02)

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
| Iconos e ilustración | lucide-react-native 1.59 con trazo 2.2–2.4; vehículos, logo, mapa de bienvenida y celebración propios en SVG |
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

## Reproducir

1. API local contra `movi_test`: `npm start` en `api/` (o la configuración `api` de `.claude/launch.json`).
2. App web: configuración `app-web-ux` (puerto 8083, `EXPO_PUBLIC_API_URL` local).
3. Capturas: `node scripts/ux-capture.mjs docs/evidence/pasajero [fases]` con `PLAYWRIGHT_CORE` apuntando a una instalación de `playwright-core@1.60.0` fuera del repo. Fases: `light` (recorrido completo con un viaje), `lightrest`, `dark`, `compact`, `denied`, `homes`, `login` (sesión por API, para correr fases sueltas) y `cleanup` (borra la cuenta sintética). El guion rechaza URLs que no sean locales y guarda la sesión en la carpeta temporal del sistema. Las capturas de [antes](evidence/pasajero/antes) muestran cinco estados previos a las correcciones.
4. Contraste: los valores de la tabla salen de la fórmula de luminancia relativa de WCAG aplicada a los tokens (mezclando transparencias sobre su fondo).
