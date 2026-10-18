// Trae el sistema de diseño de la app de pasajero (mobile/) a MOVI Conductor.
// Las dos apps se compilan por separado (Codemagic, Expo Go), así que el diseño
// se copia en lugar de compartirse: mobile/ es la fuente y esto lo replica.
// Uso: `npm run sync-design` (desde driver/). Con --check solo avisa si hay diferencias.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, '..', 'mobile', 'src');
const target = join(root, 'src');

const SHARED = [
  'theme/index.tsx',
  'theme/tokens.ts',
  ...readdirSync(join(source, 'components/ui')).map((f) => `components/ui/${f}`),
  ...readdirSync(join(source, 'components/map')).map((f) => `components/map/${f}`),
  'components/art/Logo.tsx',
  'components/art/Vehicles.tsx',
  'components/art/WelcomeMap.tsx',
  'components/art/Celebrate.tsx',
  'lib/api-url.ts',
  'lib/format.ts',
  'lib/geo.ts',
  'lib/haptics.ts',
  'lib/storage.ts',
  'hooks/useNow.ts',
];

const check = process.argv.includes('--check');
const stale = [];
for (const file of SHARED) {
  const from = join(source, file);
  const to = join(target, file);
  const same = existsSync(to) && readFileSync(from).equals(readFileSync(to));
  if (same) continue;
  stale.push(file);
  if (!check) {
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  }
}

if (check) {
  if (stale.length) {
    console.error(`Diseño desactualizado respecto de mobile/ (${stale.length}): ${stale.join(', ')}`);
    process.exit(1);
  }
  console.log('Diseño al día con mobile/.');
} else {
  console.log(stale.length ? `Copiados ${stale.length} archivo(s) desde mobile/: ${stale.join(', ')}` : 'Nada para copiar: ya estaba al día.');
}
