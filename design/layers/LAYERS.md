# Bienvenida por capas — B-016

18/10/2026, Codex, R-026. Lienzo común **1536×1024**, fondo transparente. Usar los **SVG de esta carpeta**: contienen PNG generados incrustados y las correcciones de escala/posición, sin archivos externos ni fuentes. No son trazados vectoriales; ampliarlos más allá del tamaño fuente no aumenta detalle. `sources/*.png` conserva las extracciones originales, también transparentes y del mismo lienzo, pero **sin alinear**: no apilarlas directamente.

Reconstrucción de la misma escena de `../illustrations/welcome.png`: mujer, auto amarillo, conductor, árbol, edificios, farol, vereda/calle y sombras. Se reconstruyeron zonas ocultas y ajustaron piezas; no es una separación píxel por píxel del raster original. El original y los archivos usados por mobile permanecen intactos.

## Orden de atrás hacia adelante

Pivotes en píxeles del lienzo final (x,y), también en `layout.json`. Todas las piezas deben compartir caja y escalado; no usar `cover` independiente que recorte cada elemento.

| z | Archivo | Punto de apoyo | Grupo / uso |
| --- | --- | --- | --- |
| 0 | [01-road.svg](01-road.svg) | 768,900 | Calle y vereda, base fija |
| 1 | [02-buildings.svg](02-buildings.svg) | 1120,540 | Edificios y arbustos del fondo |
| 2 | [03-tree.svg](03-tree.svg) | 175,745 | Árbol y plantas de su base |
| 3 | [04-lamp.svg](04-lamp.svg) | 1458,815 | Farol independiente |
| 4 | [05-shadows.svg](05-shadows.svg) | 1000,830 | Sombras, detrás de personas/auto |
| 5 | [06-woman-body.svg](06-woman-body.svg) | 350,852 | Mujer y bolso, sin antebrazo elevado |
| 6 | [07-waving-arm.svg](07-waving-arm.svg) | **530,380** | Brazo/mano; apoyo del codo, junto al cuerpo |
| 7 | [10-wheel-front.svg](10-wheel-front.svg) | 1258,785 | Grupo auto: rueda delantera visible |
| 8 | [11-wheel-rear.svg](11-wheel-rear.svg) | 1462,750 | Grupo auto: rueda trasera visible |
| 9 | [09-car-body.svg](09-car-body.svg) | 1060,835 | Grupo auto: carrocería sin conductor ni ruedas |
| 10 | [08-driver.svg](08-driver.svg) | 1170,530 | Grupo auto: conductor/volante, recortado al parabrisas |

Mover carrocería, conductor y ruedas dentro de un mismo contenedor manteniendo su orden interno. El conductor se monta delante de la carrocería con un clip de parabrisas para ocultar su borde inferior; no aplicar una transformación distinta al clip. Para un auto vacío, omitir `08-driver.svg`. Las dos ruedas visibles están separadas: al ser elipses en perspectiva, no rotar todo el neumático como un círculo frontal; Claude debe decidir un movimiento discreto o animar solo una pieza de llanta específica si se encarga después.

El pivote del brazo está dado en el lienzo, no en su caja ajustada al contenido. Para escalar a ancho W, convertir coordenadas por W/1536. Mantener brazo y cuerpo juntos al desplazar la persona; una rotación pequeña necesita comprobar la costura del codo. Los edificios incluyen sus arbustos y el árbol sus plantas de base, agrupados deliberadamente para evitar huecos en parallax. Calle/vereda son una sola pieza; no estirar su borde para ocultar recortes.

## Referencias y comprobación

[preview.svg](preview.svg) recompone la escena; [preview-light.png](preview-light.png) y [preview-dark.png](preview-dark.png) muestran composiciones estáticas sobre blanco/negro. Son para QA, no capas. Se inspeccionaron ambas; se alinearon brazo, conductor, carrocería y ruedas. La transparencia real se verifica en los once PNG (canal alpha mínimo 0); queda suavizado de borde del generador. No se probó el movimiento ni la integración nativa, peso de bundle, movimiento reducido o rendimiento: Claude integra y mide antes de reemplazar la bienvenida actual.

Regenerar **solo disposición y previews**: con `MOVI_ASSET_MODULES` apuntando al directorio de node_modules que contenga sharp, ejecutar `node design/layers/build-layers.mjs`. No vuelve a generar imágenes ni cambia los PNG originales. `layout.json` conserva transformaciones/pivotes; [PROMPTS.md](PROMPTS.md) registra las once solicitudes de image_gen (herramienta integrada, sin CLI).
