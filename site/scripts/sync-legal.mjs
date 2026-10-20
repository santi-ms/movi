// Copia los borradores de docs/legales a src/content/legal para que el sitio compile solo con su propia carpeta
// (el proyecto de Vercel tiene `site/` como raíz y no ve ../docs). Fuente de verdad: docs/legales (Codex y Santino).
// Quita los enlaces relativos a archivos del repositorio, que en el sitio no existen.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(site, '..', 'docs', 'legales');
const to = join(site, 'src', 'content', 'legal');
mkdirSync(to, { recursive: true });

const pages = { privacidad: 'PRIVACIDAD-BORRADOR.md', terminos: 'TERMINOS-BORRADOR.md', soporte: 'SOPORTE-BORRADOR.md' };
for (const [slug, draft] of Object.entries(pages)) {
  // Si existe el texto para publicar (docs/legales/publicar/<slug>.md) se usa ese; si no, el borrador.
  const final = join(from, 'publicar', `${slug}.md`);
  const file = existsSync(final) ? join('publicar', `${slug}.md`) : draft;
  const source = join(from, file);
  if (!existsSync(source)) {
    console.log(`sin ${file}: se conserva la copia del sitio`);
    continue;
  }
  const text = readFileSync(source, 'utf8').replace(/\[([^\]]+)\]\((?:\.\.?\/)[^)]*\)/g, '$1');
  writeFileSync(join(to, `${slug}.md`), text);
  console.log(`copiado ${file} -> src/content/legal/${slug}.md`);
}
