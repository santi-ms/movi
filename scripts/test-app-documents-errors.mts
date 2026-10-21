// Prueba de la parte pura de la carga de documentos del conductor y del reporte de errores de la app (R-065 y R-066).
// Se corre con: cd api && npx tsx ../scripts/test-app-documents-errors.mts
// Con API_URL=http://localhost:8788 (API local sobre movi_test) además manda un reporte real y comprueba que la API lo acepta.
import assert from 'node:assert/strict';
import { buildReport, isApiError, ReportLimiter } from '../mobile/src/lib/error-report-core.ts';
import { checkPicked, DocumentPickError, documentTitle, MAX_BASE64_LENGTH, MAX_FILE_BYTES, REQUIRED_DOCUMENTS, sniffMime } from '../mobile/src/driver/lib/documents-core.ts';

let checks = 0;
const ok = (cond: unknown, msg: string) => { assert.ok(cond, msg); checks++; };

// ---------- Documentos ----------
ok(sniffMime('/9j/4AAQSkZJRg') === 'image/jpeg', 'JPEG por contenido');
ok(sniffMime('iVBORw0KGgoAAAANSUhEUg') === 'image/png', 'PNG por contenido');
ok(sniffMime('JVBERi0xLjQK') === 'application/pdf', 'PDF por contenido');
for (const other of ['AAAA', 'PGh0bWw+PC9odG1sPg==', 'R0lGODlh', '']) ok(sniffMime(other) === null, `no se acepta: ${other || '(vacío)'}`);

const big = '/9j/' + 'A'.repeat(MAX_BASE64_LENGTH);
assert.throws(() => checkPicked(big, 'grande.jpg'), (e: unknown) => e instanceof DocumentPickError && /3 MB/.test(e.message)); checks++;
assert.throws(() => checkPicked('R0lGODlhAQABAAAAACw=', 'animado.gif'), (e: unknown) => e instanceof DocumentPickError && /JPG o PNG/.test(e.message)); checks++;
const good = checkPicked('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ', 'dni.png');
ok(good.mime === 'image/png' && good.name === 'dni.png', 'una foto válida se acepta con su tipo real');
ok(checkPicked('JVBERi0xLjQK', 'seguro.pdf').mime === 'application/pdf', 'un PDF válido se acepta');

// El tope respeta los dos límites reales: la API (5 MB de archivo, 7 MiB de base64) y los 4,5 MB de cuerpo del alojamiento.
ok(MAX_BASE64_LENGTH + 1024 < 4.5 * 1024 * 1024, 'el cuerpo JSON entra en los 4,5 MB del alojamiento');
ok(MAX_BASE64_LENGTH < 7 * 1024 * 1024 && MAX_FILE_BYTES < 5 * 1024 * 1024, 'y entra en los límites de la API');
ok(MAX_FILE_BYTES === 3_000_000, '3 MB de archivo');

// Los tipos pedidos son exactamente los que acepta la API, sin repetir.
const kinds = REQUIRED_DOCUMENTS.map((d) => d.kind);
assert.deepEqual([...kinds].sort(), ['identity', 'insurance', 'license', 'vehicle']); checks++;
ok(new Set(kinds).size === kinds.length, 'sin tipos repetidos');
ok(REQUIRED_DOCUMENTS.every((d) => d.title && d.hint), 'cada uno tiene título y ayuda');
ok(documentTitle('insurance') === 'Seguro del vehículo' && documentTitle('otro') === 'Documento', 'título por tipo');

// ---------- Reporte de errores ----------
const ctx = { route: '/driver/documents', platform: 'ios', appVersion: '1.0.0' };
const err = new Error('Falló algo');
const body = buildReport(err, 'js_error', true, ctx);
ok(body.kind === 'js_error' && body.fatal === true && body.message === 'Falló algo', 'campos básicos');
ok(body.mode === 'driver' && body.platform === 'ios' && body.appVersion === '1.0.0' && body.route === '/driver/documents', 'modo, plataforma, versión y pantalla');
ok(buildReport(err, 'other', false, { ...ctx, route: '/home' }).mode === 'rider', '/home es modo pasajero');
ok(buildReport(err, 'other', false, { ...ctx, route: '' }).mode === 'unknown' && buildReport(err, 'other', false, { ...ctx, route: '' }).route === undefined, 'sin pantalla: modo desconocido y sin ruta');
ok(buildReport(err, 'other', false, { ...ctx, platform: 'windows' }).platform === 'unknown', 'plataforma fuera de lista: desconocida');
ok(buildReport(err, 'other', false, { ...ctx, appVersion: 'dev' }).appVersion === undefined, 'versión inválida: se omite');
ok(buildReport('texto suelto', 'other', false, ctx).message === 'texto suelto', 'un texto también se reporta');
ok(buildReport({ raro: true }, 'other', false, ctx).message === 'Error desconocido', 'un valor raro no rompe');
const long = new Error('x'.repeat(2000)); long.stack = 's'.repeat(20000);
const cut = buildReport(long, 'js_error', false, { ...ctx, route: '/r'.repeat(300) });
ok(cut.message.length === 900 && cut.stack!.length === 7500 && cut.route!.length === 200, 'se recorta a los máximos que acepta la API');

// El cuerpo tiene exactamente los campos que la API acepta (su esquema es estricto: uno de más da 400).
const allowed = ['appVersion', 'fatal', 'kind', 'message', 'mode', 'platform', 'route', 'stack'];
ok(Object.keys(JSON.parse(JSON.stringify(body))).every((k) => allowed.includes(k)), 'sin campos de más (nada de usuario, sesión ni dispositivo)');
ok(!/token|session|user|device|phone|email/i.test(Object.keys(body).join(',')), 'ningún campo de identidad');

ok(isApiError({ status: 0 }) && isApiError({ status: 404 }) && !isApiError(new Error('x')) && !isApiError(null) && !isApiError('x'), 'los errores de la API se distinguen');

const limiter = new ReportLimiter(3, 25);
const same = { kind: 'js_error' as const, message: 'repetido' };
ok(limiter.allow(same) && limiter.allow(same) && limiter.allow(same), 'el mismo error pasa tres veces');
ok(!limiter.allow(same), 'la cuarta vez no se manda');
ok(limiter.allow({ kind: 'render_error', message: 'repetido' }), 'otro tipo con el mismo mensaje cuenta aparte');
let sent = 0;
for (let i = 0; i < 100; i++) if (limiter.allow({ kind: 'js_error', message: `distinto ${i}` })) sent++;
ok(sent === 25 - 4, `tope total de 25 por sesión (pasaron ${sent} más)`);

// ---------- Contra la API real (opcional) ----------
const api = process.env.API_URL;
if (api) {
  const real = buildReport(new Error(`QA_${Date.now()} prueba de contrato`), 'js_error', false, ctx);
  const res = await fetch(`${api}/v1/client-errors`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(real) });
  const json = (await res.json()) as { ok: boolean; stored: boolean };
  ok(res.status === 202 && json.ok && json.stored, `la API acepta el reporte tal como lo arma la app (${res.status})`);
}

console.log(`Documentos y errores de la app: ${checks} comprobaciones OK${api ? ' (con API real)' : ''}.`);
