// Genera las imágenes fijas de la ciudad 3D (portada y recorrido) a partir de las mismas escenas de three.js.
// Se ven sin JavaScript, mientras no hay 3D o si el navegador no tiene WebGL, y las usan las redes al compartir.
// Uso (con `npm run dev` andando):  PLAYWRIGHT_CORE=<ruta a playwright-core/index.mjs> npm run posters
// playwright-core no es dependencia del sitio: se usa una copia externa solo para generar estas imágenes.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const core = process.env.PLAYWRIGHT_CORE;
if (!core) throw new Error('Falta PLAYWRIGHT_CORE (ruta a playwright-core/index.mjs).');
const { chromium } = await import(core.startsWith('file:') ? core : pathToFileURL(core).href);

const site = process.env.SITE_URL ?? 'http://localhost:4321/';
const out = (name) => fileURLToPath(new URL(`../public/img/${name}`, import.meta.url));

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1360, height: 1000 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.error('error de la página:', e.message));
await page.goto(`${site}?still`, { waitUntil: 'networkidle' });

async function snapshot(key, scrollTo, file, args = []) {
  if (scrollTo) await page.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: 'center' }), scrollTo);
  await page.waitForFunction((k) => Boolean(window.__movi3d?.[k]), key, { timeout: 30000 });
  await page.waitForTimeout(800);
  const url = await page.evaluate(([k, a]) => window.__movi3d[k].snapshot(...a), [key, args]);
  const png = Buffer.from(url.split(',')[1], 'base64');
  const webp = await sharp(png).webp({ quality: 84, alphaQuality: 90 }).toBuffer();
  const meta = await sharp(png).metadata();
  await writeFile(out(file), webp);
  console.log(`${file}: ${meta.width}×${meta.height}, ${(webp.length / 1024).toFixed(0)} KB`);
}

await snapshot('hero', null, 'city-hero.webp');
await snapshot('story', '.route-card', 'city-route.webp', [1]);
await browser.close();
