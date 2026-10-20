import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const groups = [
  ['sessionBridge', '/v1', 'Sesi贸n del modo de origen y verificaci贸n de tel茅fono de menos de diez minutos'],
  ['auth', '/v1/auth', 'P煤blico; logout exige pasajero'],
  ['driverAuth', '/v1/driver/auth', 'P煤blico; logout exige conductor'],
  ['me', '/v1/me', 'Pasajero'], ['geo', '/v1', 'P煤blico; waitlist admite sesi贸n'],
  ['quotes', '/v1/quotes', 'Sesi贸n opcional'], ['rides', '/v1/rides', 'Pasajero y propiedad'],
  ['driver', '/v1/driver', 'Conductor; acciones operativas exigen aprobaci贸n'],
  ['operations', '/v1/ops', 'Sesi贸n operativa; permisos viewer/reviewer/admin'],
  ['operations-console','/v1/ops','Operaci贸n: viewer lee, reviewer decide/soporta, admin revela contactos con motivo','operationsConsole'],
  ['operations-finance','/v1/ops','M茅tricas para operaci贸n; reglas/liquidaci贸n solo admin','operationsFinance'],
  ['operations-tariffs','/v1/ops','Tarifas y cobertura solo admin; auditor韆','operationsTariffs'],
  ['push','/v1/push/devices','Pasajero, dispositivo propio','passengerPush'],
  ['push','/v1/driver/push/devices','Conductor, dispositivo propio','driverPush'],
  ['operations-payments','/v1/ops','Conciliaci髇 admin; lectura reviewer/admin','operationsPayments'],
  ['operations-maintenance','/v1/ops','Telemetr韆 reviewer/admin; retenci髇 admin, apagada por defecto','operationsMaintenance'],
  ['operations-auth','/v1/ops/auth','Apagado; alta social solo pruebas locales autorizadas','operationsAuth'],
  ['private-documents','/v1/driver','Conductor autenticado y propiedad','driverDocuments'],
  ['private-documents','/v1/ops','Documentos privados solo reviewer/admin, vista auditada','operationDocuments'],
  ['private-documents','/v1/private-documents','URL firmada de 60 s, sesi贸n operativa vigente y rol','documentDownloads'],
  ['webhooks', '/v1/webhooks', 'Firma de proveedor y validaci贸n de recurso/importe; sandbox real pendiente'],
];
const rows = [];
for (const [file, prefix, auth,router=file] of groups) {
  const code = readFileSync(resolve(root, `api/src/routes/${file}.ts`), 'utf8');
  const routePattern = new RegExp(`\\b${router}\\.(get|post|put|patch|delete)\\((["'])(/[^"']*)\\2`, 'g');
  for (const match of code.matchAll(routePattern)) {
    const path = `${prefix}${match[3] === '/' ? '' : match[3]}`.replaceAll('|', '\\|');
    rows.push(`| ${match[1].toUpperCase()} | \`${path}\` | ${auth} | \`api/src/routes/${file}.ts\` |`);
  }
}
const output = `# Inventario de rutas API\n\nGenerado con \`node scripts/document-api.mjs\`. Fuente: rutas actuales del c贸digo; no equivale a certificaci贸n funcional ni a especificaci贸n OpenAPI. Ver [contratos y l铆mites](API.md). Salud p煤blica: \`GET /\` y \`GET /health\`.\n\n| M茅todo | Ruta | Acceso | Fuente |\n| --- | --- | --- | --- |\n${rows.join('\n')}\n`;
const path = resolve(root, 'docs/API-ROUTES.md');
if (process.argv.includes('--check')) {
  if (readFileSync(path, 'utf8') !== output) throw new Error('Inventario API desactualizado');
} else { writeFileSync(path, output); }
console.log(`${rows.length} rutas documentadas.`);
