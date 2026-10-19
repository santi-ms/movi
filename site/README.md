# Sitio web de MOVI (`site/`)

Landing y páginas legales del producto. **Prototipo local: no está publicado** y no hay dominio. Reparto en [REPARTO](../docs/REPARTO.md): la interfaz y las animaciones son de Claude Code; el proyecto de Vercel, el dominio y los textos legales, de Codex y Santino. Propuesta de contenido y condiciones de publicación: [SITIO-PROPUESTA](../docs/SITIO-PROPUESTA.md). Registro: [R-029](../docs/REGISTRO.md).

## Qué tiene

- **Inicio** (`src/pages/index.astro`): la escena de bienvenida por capas (arte de `design/layers`, convertido a WebP recortado en `public/img/scene` y `src/data/scene.json`: 204 KB en total), la historia "Del toque al destino" que queda fija mientras se desliza (la ruta se dibuja y el auto la recorre), conductores, seguridad y cierre con los botones de tienda en "Próximamente".
- **Páginas** `/privacidad`, `/terminos` y `/soporte`: muestran los borradores de `docs/legales` (copiados a `src/content/legal` con `npm run sync:legal`, porque el proyecto de Vercel solo ve `site/`). Mientras tengan marcadores `[PENDIENTE: …]` o digan "borrador" llevan un aviso y `noindex`, y `npm run build:release` se niega a compilar.
- **Movimiento:** una sola librería, **GSAP + ScrollTrigger** (licencia gratuita "no charge", verificar los términos vigentes antes de publicar). Todo vive en `src/scripts/home.ts` dentro de `gsap.matchMedia('(prefers-reduced-motion: no-preference)')`: con "reducir movimiento" o sin JavaScript la página se ve completa y quieta (probado: pasos uno debajo del otro, ruta completa, fondos fijos por sección).
- **Sin rastreadores:** no hay analítica, cookies ni fuentes externas (Figtree va empaquetada con `@fontsource`).

## Cómo se usa

```bash
cd site
npm install
npm run dev      # http://localhost:4321 (también la configuración `site` de .claude/launch.json)
npm run build    # genera dist/ (sitio estático)
npm run sync:legal     # vuelve a copiar los borradores de docs/legales
npm run build:release  # compila y falla si queda texto sin aprobar (PENDIENTE, borrador, noindex)
```

## Cosas que cambian después

| Qué | Dónde |
| --- | --- |
| Enlaces a App Store y Google Play (hoy `null` = "Próximamente"). Al publicar, usar las insignias oficiales de cada tienda sin modificarlas | `src/config.ts` y `src/components/StoreButtons.astro` |
| Correo de soporte (vacío = no se muestra) | `src/config.ts` |
| Dominio (`site:` de Astro para el mapa del sitio y los enlaces canónicos) | `astro.config.mjs` |
| Textos legales: se aprueban en `docs/legales` (sin `[PENDIENTE: …]` ni la palabra "borrador"), se copian con `npm run sync:legal` y se commitean | `src/content/legal/*.md` |
| Enlaces universales de iOS y App Links de Android para abrir la app desde el sitio | necesitan el dominio y cambios en `mobile/app.config.ts` y Codemagic (Claude) |

## Publicación (Vercel)

Proyecto aparte de la API: carpeta raíz `site/`, framework Astro, comando `npm run build`, salida `dist`, Node 22. Sitio estático: no necesita variables de entorno, base de datos ni región de ejecución. **No se despliega sin la aprobación de Santino.**

## Seguridad y versiones

Usa **Astro 5.18** porque Astro 7 pide Node ≥ 22.22 y la PC de desarrollo tiene 22.16. `npm audit --omit=dev` marca advisories de Astro 5 (XSS en `define:vars`, islas de servidor, atributos en props expandidas): el sitio no usa ninguna de esas funciones y es estático, pero conviene subir a Astro 7 apenas haya Node ≥ 22.22 (Vercel ya lo tiene). `sharp` y `esbuild` solo actúan al compilar. Revisar `npm audit` antes de publicar.
