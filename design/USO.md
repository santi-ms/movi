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
