// Copia fija de la API (último commit) para probar la interfaz sin que cambien los archivos de api/
// mientras otro agente los edita: `tsx watch` reinicia la API en cada guardado y un cambio a medias
// (migración sin aplicar, error de compilación) rompe las corridas del otro.
//
//   node scripts/api-snapshot.mjs [carpeta]      (por defecto `.claude/api-snapshot`, ignorada por Git)
//
// Copia `api/` de HEAD (solo lo versionado), `api/.env.development.local` (queda FUERA del repo, nunca se
// versiona) y enlaza `node_modules`. Después muestra el comando para levantarla. Para actualizar la copia
// al último commit se vuelve a correr el script. Ver docs/REPARTO.md.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, lstatSync, mkdirSync, rmSync, rmdirSync, symlinkSync, unlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(process.argv[2] ?? join(root, '.claude', 'api-snapshot'));
const env = join(root, 'api', '.env.development.local');
const modules = join(root, 'api', 'node_modules');
if (!existsSync(env)) throw new Error('Falta api/.env.development.local (variables de la API local contra movi_test).');
if (!existsSync(modules)) throw new Error('Falta api/node_modules: correr `npm ci` en api/.');

// Si ya hay una copia, se quita primero el enlace para no borrar el node_modules real.
const link = join(target, 'api', 'node_modules');
if (existsSync(link) || (() => { try { return lstatSync(link).isSymbolicLink(); } catch { return false; } })()) {
  try { rmdirSync(link); } catch { try { unlinkSync(link); } catch { /* nada que quitar */ } }
}
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });

const archive = spawnSync('git', ['archive', '--format=tar', 'HEAD', 'api'], { cwd: root, maxBuffer: 512 * 1024 * 1024 });
if (archive.status !== 0) throw new Error(`git archive falló: ${archive.stderr}`);
const untar = spawnSync('tar', ['-x'], { input: archive.stdout, cwd: target }); // cwd y no -C: GNU tar toma "C:..." como equipo remoto
if (untar.status !== 0) throw new Error(`tar falló: ${untar.stderr}`);

copyFileSync(env, join(target, 'api', '.env.development.local'));
symlinkSync(modules, link, 'junction');

const sha = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim();
const dir = join(target, 'api');
console.log(`Copia de la API en el commit ${sha}: ${dir}`);
console.log('Levantala (puerto 8788, sin conductores simulados) con:');
console.log(`  PORT=8788 SIMULATED_DRIVERS=false npm --prefix "${dir}" run dev`);
console.log('Los cambios sin guardar en api/ NO están en la copia; para sumarlos, guardarlos en un commit y volver a correr este script.');
