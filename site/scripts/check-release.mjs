// Control de publicación: falla si el sitio compilado todavía tiene textos sin aprobar. Se corre con `npm run build:release`.
// Reglas (docs/SITIO-PROPUESTA.md): no publicar marcadores [PENDIENTE: …], ni páginas "borrador", ni `noindex` en las legales.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dist = resolve(process.cwd(), 'dist');
const problems = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith('.html')) {
      const html = readFileSync(path, 'utf8');
      const where = path.replace(dist, 'dist').replaceAll(String.fromCharCode(92), '/');
      if (/\[PENDIENTE/.test(html)) problems.push(`${where}: quedan marcadores PENDIENTE`);
      if (/borrador/i.test(html)) problems.push(`${where}: dice "borrador"`);
      if (/noindex/i.test(html)) problems.push(`${where}: tiene noindex (no se indexaría)`);
    }
  }
};
walk(dist);
// El prototipo en Vercel lleva un encabezado noindex en vercel.json: hay que sacarlo al publicar
// El resto del prototipo puede llevar noindex, pero nunca las tres páginas legales
if (existsSync('vercel.json')) {
  const headers = JSON.parse(readFileSync('vercel.json', 'utf8')).headers ?? [];
  for (const h of headers) {
    if (!/noindex/i.test(JSON.stringify(h.headers))) continue;
    const source = new RegExp('^' + h.source + '$');
    for (const path of ['/privacidad', '/terminos', '/soporte']) if (source.test(path)) problems.push('vercel.json: el encabezado noindex alcanza a ' + path);
  }
}
if (problems.length) {
  console.error('NO SE PUEDE PUBLICAR:\n - ' + problems.join('\n - '));
  process.exit(1);
}
console.log('Control de publicación: sin marcadores pendientes, borradores ni noindex.');
