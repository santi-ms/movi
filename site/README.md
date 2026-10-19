# Sitio web de MOVI (`site/`)

Landing y páginas legales del producto. **Prototipo local: no está publicado** y no hay dominio. Reparto en [REPARTO](../docs/REPARTO.md): la interfaz y las animaciones son de Claude Code; el proyecto de Vercel, el dominio y los textos legales, de Codex y Santino. Propuesta de contenido y condiciones de publicación: [SITIO-PROPUESTA](../docs/SITIO-PROPUESTA.md). Registro: [R-029](../docs/REGISTRO.md) y [R-033](../docs/REGISTRO.md).

## Qué tiene

- **Inicio** (`src/pages/index.astro`): una **ciudad en 3D hecha con código** (three.js, sin imágenes generadas ni capas): en la portada flota sobre el amarillo, los edificios suben al cargar, un auto da la vuelta por la avenida, frena a buscar a alguien (el pin desaparece al subir) y la cámara gira con el mouse y al deslizar; la historia "Del toque al destino" queda fija mientras se desliza y el mismo mundo se muestra como mapa: la ruta amarilla se dibuja, el auto la recorre con la cámara siguiéndolo y al final se aleja para mostrar el recorrido entero con el pin; después conductores, seguridad y cierre con los botones de tienda en "Próximamente".
- **3D** (`src/scripts/city/`): `world.ts` arma la ciudad (manzanas, edificios con ventanas por textura, árboles, rayas de calle; todo unido por material para pocas llamadas de dibujo; los edificios junto al recorrido quedan bajos para que se vea la calle), `car.ts` el auto y el pin, `route.ts` el recorrido con esquinas redondeadas, `stage.ts` el escenario (luces, sombras, tamaño, pausa fuera de pantalla), `hero.ts` y `story.ts` las dos escenas. Se bajan aparte (unos 144 KB comprimidos) cuando la página ya se ve; la segunda escena se arma recién cuando la historia está por entrar en pantalla. Se dibuja a 2× como máximo y con sombras más livianas en celulares.
- **Respaldo:** `public/img/city-hero.webp` y `city-route.webp` (imágenes fijas de las mismas escenas, 69 y 92 KB) se ven sin JavaScript o si el navegador no tiene WebGL; con "reducir movimiento" se dibuja un solo cuadro 3D quieto. Se regeneran con `npm run posters` (ver abajo) cuando cambia la escena.
- **Páginas** `/privacidad`, `/terminos` y `/soporte`: muestran los borradores de `docs/legales` (copiados a `src/content/legal` con `npm run sync:legal`, porque el proyecto de Vercel solo ve `site/`). Mientras tengan marcadores `[PENDIENTE: …]` o digan "borrador" llevan un aviso y `noindex`, y `npm run build:release` se niega a compilar.
- **Movimiento:** **GSAP + ScrollTrigger** (licencia gratuita "no charge", verificar los términos vigentes antes de publicar) para la entrada del texto, el fijado de la historia y el avance del recorrido, y **three.js** (licencia MIT) para el 3D; GSAP anima también las entradas de la escena. Todo vive en `src/scripts/home.ts` dentro de `gsap.matchMedia('(prefers-reduced-motion: no-preference)')`: con "reducir movimiento" o sin JavaScript la página se ve completa y quieta (probado: pasos uno debajo del otro, ruta completa, fondos fijos por sección).
- **Sin rastreadores:** no hay analítica, cookies ni fuentes externas (Figtree va empaquetada con `@fontsource`).

## Cómo se usa

```bash
cd site
npm install
npm run dev      # http://localhost:4321 (también la configuración `site` de .claude/launch.json)
npm run build    # genera dist/ (sitio estático)
npm run posters       # regenera las imágenes fijas del 3D (con el servidor `npm run dev` andando y PLAYWRIGHT_CORE apuntando a un playwright-core)
npm run sync:legal     # vuelve a copiar los borradores de docs/legales
npm run build:release  # compila y falla si queda texto sin aprobar (PENDIENTE, borrador, noindex)
```

## Cosas que cambian después

| Qué | Dónde |
| --- | --- |
| Enlaces a App Store y Google Play (hoy `null` = "Próximamente"). Al publicar, usar las insignias oficiales de cada tienda sin modificarlas | `src/config.ts` y `src/components/StoreButtons.astro` |
| Correo de soporte (vacío = no se muestra) | `src/config.ts` |
| Dominio: `moviapp.ar` (registrado en NIC.ar el 19/10/2026, vence el 19/10/2027; agregado al proyecto `movi-site` y delegado en NIC.ar a `ns1.vercel-dns.com` y `ns2.vercel-dns.com`; funciona desde el 19/10/2026, con certificado https emitido a mano con `vercel certs issue moviapp.ar` porque el primer intento falló antes de que la delegación llegara; `www.moviapp.ar` todavía no está agregado). Mientras los textos legales sean borrador, la protección de Vercel está en "all": también el dominio propio pide iniciar sesión (al publicar, pasar a "all_except_custom_domains" o quitarla, y borrar el noindex de `vercel.json`). Cuando funcione, completar `site:` de Astro (enlaces canónicos) y el correo de soporte | `astro.config.mjs`, `src/config.ts` |
| Textos legales: se aprueban en `docs/legales` (sin `[PENDIENTE: …]` ni la palabra "borrador"), se copian con `npm run sync:legal` y se commitean | `src/content/legal/*.md` |
| Enlaces universales de iOS y App Links de Android para abrir la app desde el sitio | necesitan el dominio y cambios en `mobile/app.config.ts` y Codemagic (Claude) |

## Publicación (Vercel)

Proyecto aparte de la API: carpeta raíz `site/`, framework Astro, comando `npm run build`, salida `dist`, Node 22. Sitio estático: no necesita variables de entorno, base de datos ni región de ejecución. Hoy hay una vista previa en el proyecto `movi-site` de KodoLab (https://movi-site-kodo-lab.vercel.app, protegida con el login de Vercel), conectada a GitHub (`santi-ms/movi`, carpeta raíz `site`, rama de producción `main`): cada vez que se sube `main` se actualiza sola y cada otra rama genera una vista previa. Con la carpeta raíz configurada ya no se usa `vercel deploy` desde `site/` (se haría desde la raíz del repositorio). **No se publica con dominio sin la aprobación de Santino.** Mientras sea un prototipo, `vercel.json` agrega `X-Robots-Tag: noindex, nofollow` a todas las páginas (para que los buscadores no lo indexen); `npm run build:release` falla si sigue puesto, así que se borra al publicar.

## Seguridad y versiones

Usa **Astro 5.18** porque Astro 7 pide Node ≥ 22.22 y la PC de desarrollo tiene 22.16. `npm audit --omit=dev` marca advisories de Astro 5 (XSS en `define:vars`, islas de servidor, atributos en props expandidas): el sitio no usa ninguna de esas funciones y es estático, pero conviene subir a Astro 7 apenas haya Node ≥ 22.22 (Vercel ya lo tiene). `sharp` y `esbuild` solo actúan al compilar. Revisar `npm audit` antes de publicar.
