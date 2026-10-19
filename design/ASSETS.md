# Recursos visuales de MOVI

18/10/2026, Codex, R-020. Fuente de verdad del arte entregado; Claude integra en mobile/ y verifica contraste, modo oscuro, tamaño y rendimiento. Sin modificaciones de la app. Las propuestas de output/ se conservan aquí en references/ como referencia de dirección, con sus imperfecciones de raster; output/ queda ignorado y no se versiona.

## Marca e inicio

Símbolo de recorrido y palabra **se usan por separado**, según Santino. Redibujo geométrico vectorial limpio inspirado en el concepto elegido; no es un calco de la imagen generada ni una nueva fuente tipográfica distribuible. Wordmark negro sobre claro y blanco sobre oscuro. El símbolo amarillo sobre blanco se reserva para decoración: contraste aproximado 1,54:1; no usarlo como señal funcional, texto ni contorno necesario para entender una acción. El ícono usa trazo negro sobre amarillo (contraste medido en audit.json), cuadrado opaco 1024×1024 y sin máscara de esquinas: el sistema aplica su máscara. Versiones SVG y PNG, sin ruido ni degradados.

Splash claro/oscuro: las láminas completas son referencias de composición; los archivos splash-mark-* transparentes son el recurso para integrar con el fondo nativo correspondiente. No estirar ni usar una lámina de tamaño fijo como reemplazo de un layout adaptativo. Verificar entrada sin salto y modo oscuro en iPhone antes de cerrar IOS/UX. El texto de interfaces mantiene Figtree; el wordmark es dibujo propio. Los títulos de capturas usan Figtree local, licencia SIL OFL en references/FIGTREE-LICENSE.txt.

## Ilustraciones

welcome, empty-history, offline y location-unavailable se generaron con la herramienta integrada image_gen (no CLI). Fondo transparente solicitado; verificar composición en ambos temas antes de integrar. Son decorativas: accesibilidad debe omitirlas o describirlas según contexto y el mensaje/acción debe ser texto de la app. No usar el dibujo como única explicación de un error. Son candidatos: falta ajustar peso/tamaño de carga en la app y contrastar contornos sobre oscuro. El prompt final de cada una está en PROMPTS.md. La bienvenida es más detallada que los tres estados vacíos; validar que no distraiga del ingreso.

## Material de tienda

Cuatro composiciones 1290×2796 a partir de capturas **reales de la vista web** con datos sintéticos. Incluyen origen exacto en store/sources.json; no se inventaron pantallas. Tienen marca visible BORRADOR para impedir confundirlas con un artefacto listo para enviar. La resolución de los originales web limita su nitidez al ampliar. No certifican iPhone, disponibilidad comercial, GPS, pagos ni capacidades nativas.

Antes de App Store: reemplazar cada fuente por captura nativa de la build candidata con recursos ya integrados, actualizar datos/entorno, verificar legibilidad y requisitos vigentes y recién entonces exportar sin la marca de borrador. No eliminar esa marca para enviar estas imágenes. Para Play Store se prepara otro set cuando corresponda; no se afirma que este tamaño sea el de Android. Referencia de tamaño consultada: [Apple, especificaciones de capturas](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications).

## Reproducir y verificar

## Bienvenida por capas (B-016 / R-026)

Entrega en [layers/LAYERS.md](layers/LAYERS.md): once elementos independientes en SVG transparente de 1536×1024, con PNG fuente, orden de apilado y pivotes. Incluye cuerpo/brazo separados, carrocería sin conductor y dos ruedas. Los SVG contienen raster incrustado y alineación, no trazado vectorial puro; las fuentes PNG no se apilan directamente. Previews estáticos claro/oscuro y manifest layout.json revisados. Ilustración original sin reemplazar; Claude integra, optimiza y verifica movimiento reducido, peso/rendimiento y articulaciones antes de usar. No integrar previews opacos como capas.

## Comandos del paquete

Desde raíz, con dependencias ya disponibles: fijar MOVI_ASSET_MODULES al directorio node_modules que contiene sharp y ejecutar `node design/build-assets.mjs`, luego `node design/audit-assets.mjs`. No instala dependencias ni consume servicios. Requiere propuestas originales en output/ para recrear references/ y Figtree instalada en mobile/node_modules para títulos; los SVG/PNG finales ya están versionados y no necesitan esas dependencias para usarse. audit.json mide pares de colores planos y dimensiones/canal alfa, no certifica accesibilidad de pantallas. build-assets no regenera las ilustraciones AI.


## Catálogo generado

| Archivo | Dimensiones | Peso | Uso / estado |
| --- | --- | --- | --- |
| [brand/app-icon.png](brand/app-icon.png) | 1024×1024 | 28 KB | Marca (candidato de integración) |
| [brand/app-icon.svg](brand/app-icon.svg) | 1024×1024 | 0 KB | Marca (candidato de integración) |
| [brand/symbol-ink.png](brand/symbol-ink.png) | 600×300 | 10 KB | Marca (candidato de integración) |
| [brand/symbol-ink.svg](brand/symbol-ink.svg) | 600×300 | 0 KB | Marca (candidato de integración) |
| [brand/symbol-white.png](brand/symbol-white.png) | 600×300 | 8 KB | Marca (candidato de integración) |
| [brand/symbol-white.svg](brand/symbol-white.svg) | 600×300 | 0 KB | Marca (candidato de integración) |
| [brand/symbol-yellow.png](brand/symbol-yellow.png) | 600×300 | 10 KB | Marca (candidato de integración) |
| [brand/symbol-yellow.svg](brand/symbol-yellow.svg) | 600×300 | 0 KB | Marca (candidato de integración) |
| [brand/wordmark-ink.png](brand/wordmark-ink.png) | 1075×360 | 21 KB | Marca (candidato de integración) |
| [brand/wordmark-ink.svg](brand/wordmark-ink.svg) | 1075×360 | 0 KB | Marca (candidato de integración) |
| [brand/wordmark-white.png](brand/wordmark-white.png) | 1075×360 | 17 KB | Marca (candidato de integración) |
| [brand/wordmark-white.svg](brand/wordmark-white.svg) | 1075×360 | 0 KB | Marca (candidato de integración) |
| [illustrations/empty-history.png](illustrations/empty-history.png) | 1254×1254 | 361 KB | Ilustración, texto accesible aparte |
| [illustrations/location-unavailable.png](illustrations/location-unavailable.png) | 1254×1254 | 619 KB | Ilustración, texto accesible aparte |
| [illustrations/offline.png](illustrations/offline.png) | 1254×1254 | 469 KB | Ilustración, texto accesible aparte |
| [illustrations/welcome.png](illustrations/welcome.png) | 1536×1024 | 1646 KB | Ilustración, texto accesible aparte |
| [layers/01-road.svg](layers/01-road.svg) | 1536×1024 | 1077 KB | Capa SVG alineada; orden/pivote en LAYERS.md |
| [layers/02-buildings.svg](layers/02-buildings.svg) | 1536×1024 | 1183 KB | Capa SVG alineada; orden/pivote en LAYERS.md |
| [layers/03-tree.svg](layers/03-tree.svg) | 1536×1024 | 1245 KB | Capa SVG alineada; orden/pivote en LAYERS.md |
| [layers/04-lamp.svg](layers/04-lamp.svg) | 1536×1024 | 680 KB | Capa SVG alineada; orden/pivote en LAYERS.md |
| [layers/05-shadows.svg](layers/05-shadows.svg) | 1536×1024 | 806 KB | Capa SVG alineada; orden/pivote en LAYERS.md |
| [layers/06-woman-body.svg](layers/06-woman-body.svg) | 1536×1024 | 1079 KB | Capa SVG alineada; orden/pivote en LAYERS.md |
| [layers/07-waving-arm.svg](layers/07-waving-arm.svg) | 1536×1024 | 746 KB | Capa SVG alineada; orden/pivote en LAYERS.md |
| [layers/08-driver.svg](layers/08-driver.svg) | 1536×1024 | 954 KB | Capa SVG alineada; orden/pivote en LAYERS.md |
| [layers/09-car-body.svg](layers/09-car-body.svg) | 1536×1024 | 1611 KB | Capa SVG alineada; orden/pivote en LAYERS.md |
| [layers/10-wheel-front.svg](layers/10-wheel-front.svg) | 1536×1024 | 752 KB | Capa SVG alineada; orden/pivote en LAYERS.md |
| [layers/11-wheel-rear.svg](layers/11-wheel-rear.svg) | 1536×1024 | 593 KB | Capa SVG alineada; orden/pivote en LAYERS.md |
| [layers/preview-dark.png](layers/preview-dark.png) | 1536×1024 | 1375 KB | QA estática, no capa |
| [layers/preview-light.png](layers/preview-light.png) | 1536×1024 | 1386 KB | QA estática, no capa |
| [layers/preview.svg](layers/preview.svg) | 1536×1024 | 10724 KB | QA estática, no capa |
| [layers/sources/01-road.png](layers/sources/01-road.png) | 1536×1024 | 807 KB | Fuente transparente, sin alinear; usar SVG final |
| [layers/sources/02-buildings.png](layers/sources/02-buildings.png) | 1536×1024 | 887 KB | Fuente transparente, sin alinear; usar SVG final |
| [layers/sources/03-tree.png](layers/sources/03-tree.png) | 1536×1024 | 934 KB | Fuente transparente, sin alinear; usar SVG final |
| [layers/sources/04-lamp.png](layers/sources/04-lamp.png) | 1536×1024 | 510 KB | Fuente transparente, sin alinear; usar SVG final |
| [layers/sources/05-shadows.png](layers/sources/05-shadows.png) | 1536×1024 | 604 KB | Fuente transparente, sin alinear; usar SVG final |
| [layers/sources/06-woman-body.png](layers/sources/06-woman-body.png) | 1536×1024 | 809 KB | Fuente transparente, sin alinear; usar SVG final |
| [layers/sources/07-waving-arm.png](layers/sources/07-waving-arm.png) | 1536×1024 | 559 KB | Fuente transparente, sin alinear; usar SVG final |
| [layers/sources/08-driver.png](layers/sources/08-driver.png) | 1536×1024 | 715 KB | Fuente transparente, sin alinear; usar SVG final |
| [layers/sources/09-car-body.png](layers/sources/09-car-body.png) | 1536×1024 | 1208 KB | Fuente transparente, sin alinear; usar SVG final |
| [layers/sources/10-wheel-front.png](layers/sources/10-wheel-front.png) | 1536×1024 | 564 KB | Fuente transparente, sin alinear; usar SVG final |
| [layers/sources/11-wheel-rear.png](layers/sources/11-wheel-rear.png) | 1536×1024 | 445 KB | Fuente transparente, sin alinear; usar SVG final |
| [references/symbol-proposal.png](references/symbol-proposal.png) | 1774×887 | 446 KB | Referencia del concepto, no integrar |
| [references/wordmark-proposal.png](references/wordmark-proposal.png) | 2052×766 | 401 KB | Referencia del concepto, no integrar |
| [splash/splash-dark.png](splash/splash-dark.png) | 1290×2796 | 67 KB | Inicio, modo indicado por nombre |
| [splash/splash-dark.svg](splash/splash-dark.svg) | 1290×2796 | 1 KB | Inicio, modo indicado por nombre |
| [splash/splash-light.png](splash/splash-light.png) | 1290×2796 | 30 KB | Inicio, modo indicado por nombre |
| [splash/splash-light.svg](splash/splash-light.svg) | 1290×2796 | 1 KB | Inicio, modo indicado por nombre |
| [splash/splash-mark-dark.png](splash/splash-mark-dark.png) | 1024×1024 | 15 KB | Inicio, modo indicado por nombre |
| [splash/splash-mark-dark.svg](splash/splash-mark-dark.svg) | 1024×1024 | 0 KB | Inicio, modo indicado por nombre |
| [splash/splash-mark-light.png](splash/splash-mark-light.png) | 1024×1024 | 18 KB | Inicio, modo indicado por nombre |
| [splash/splash-mark-light.svg](splash/splash-mark-light.svg) | 1024×1024 | 0 KB | Inicio, modo indicado por nombre |
| [store/01-pedi-tu-viaje.png](store/01-pedi-tu-viaje.png) | 1290×2796 | 1783 KB | Tienda: BORRADOR WEB, no enviar |
| [store/02-segui-el-recorrido.png](store/02-segui-el-recorrido.png) | 1290×2796 | 1642 KB | Tienda: BORRADOR WEB, no enviar |
| [store/03-modo-conductor.png](store/03-modo-conductor.png) | 1290×2796 | 2367 KB | Tienda: BORRADOR WEB, no enviar |
| [store/04-tu-actividad.png](store/04-tu-actividad.png) | 1290×2796 | 619 KB | Tienda: BORRADOR WEB, no enviar |
