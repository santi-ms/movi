import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const groups = [
  ['sessionBridge', '/v1', 'Sesión del modo de origen y verificación de teléfono de menos de diez minutos'],
  ['auth', '/v1/auth', 'Público; logout exige pasajero'],
  ['driverAuth', '/v1/driver/auth', 'Público; logout exige conductor'],
  ['me', '/v1/me', 'Pasajero'], ['geo', '/v1', 'Público; waitlist admite sesión'],
  ['quotes', '/v1/quotes', 'Sesión opcional'], ['rides', '/v1/rides', 'Pasajero y propiedad'], ['blocks', '/v1/blocks', 'Pasajero; solo quien bloqueó'], ['app-config', '/v1/app', 'Público; sin sesión', 'appConfig'], ['mp', '/v1/mp', 'Público; el state atado a la cuenta del conductor autoriza', 'mpPublic'], ['mp', '/v1/driver/mp', 'Conductor autenticado', 'driverMp'],
  ['driver', '/v1/driver', 'Conductor; acciones operativas exigen aprobación'],
  ['operations', '/v1/ops', 'Sesión operativa; permisos viewer/reviewer/admin'],
  ['operations-console','/v1/ops','Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo','operationsConsole'],
  ['operations-finance','/v1/ops','Métricas para operación; reglas/liquidación solo admin','operationsFinance'],
  ['operations-tariffs','/v1/ops','Tarifas y cobertura solo admin; auditoría','operationsTariffs'],
  ['push','/v1/push/devices','Pasajero, dispositivo propio','passengerPush'],
  ['push','/v1/driver/push/devices','Conductor, dispositivo propio','driverPush'],
  ['operations-payments','/v1/ops','Conciliación admin; lectura reviewer/admin','operationsPayments'],
  ['operations-maintenance','/v1/ops','Telemetría reviewer/admin; retención admin, apagada por defecto','operationsMaintenance'],
  ['operations-auth','/v1/ops/auth','Apagado por defecto; ensayo local o Google operativo con bandera/allowlist propia','operationsAuth'],
  ['private-documents','/v1/driver','Conductor autenticado y propiedad','driverDocuments'],
  ['private-documents','/v1/ops','Documentos privados solo reviewer/admin, vista auditada','operationDocuments'],
  ['private-documents','/v1/private-documents','URL firmada de 60 s, sesión operativa vigente y rol','documentDownloads'],
  ['client-errors','/v1/client-errors','Público; sin sesión, con topes por IP, por error repetido y globales (202 aunque se pase un tope)','clientErrors'],
  ['client-errors','/v1/ops','Operación: cualquier rol, incluido solo lectura','operationClientErrors'],
  ['webhooks', '/v1/webhooks', 'Firma de proveedor y validación de recurso/importe; sandbox real pendiente'],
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
const output = `# Inventario de rutas API\n\nGenerado con \`node scripts/document-api.mjs\`. Fuente: rutas actuales del código; no equivale a certificación funcional ni a especificación OpenAPI. Ver [contratos y límites](API.md). Salud pública: \`GET /\` y \`GET /health\`.\n\n| Método | Ruta | Acceso | Fuente |\n| --- | --- | --- | --- |\n${rows.join('\n')}\n`;
const path = resolve(root, 'docs/API-ROUTES.md');
if (process.argv.includes('--check')) {
  if (readFileSync(path, 'utf8') !== output) throw new Error('Inventario API desactualizado');
} else { writeFileSync(path, output); }
console.log(`${rows.length} rutas documentadas.`);
