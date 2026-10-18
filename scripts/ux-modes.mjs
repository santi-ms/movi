// Recorrido de los dos modos de MOVI (pasajero y conductor) en una sola app, con Chromium headless.
// Escribe en la base de pruebas a través de la API local y SIEMPRE limpia lo que crea.
//
// Fases:
//   modes  entrar y salir del modo conductor, sesiones separadas, persistencia del modo, cerrar sesión
//          (cuenta sintética de conductor 11 0000 0066, eliminada por API al final).
//   ride   viaje en curso en modo conductor con la fixture de api/ (conductor 11 0000 0088 y pasajero
//          11 0000 0089): bloqueo del cambio de modo, PIN incorrecto y correcto. Requiere correr
//          `node --import tsx scripts/run-integration.ts driver-ui ...` desde api/ (usa .env.test.local).
//
// Requisitos (ver docs/UX.md): API local contra movi_test, app web con EXPO_PUBLIC_API_URL apuntando a esa
// API (configuración `app-web-ux` de .claude/launch.json, puerto 8083) y playwright-core@1.60 fuera del repo:
//   set PLAYWRIGHT_CORE=%TEMP%/movi-ux/node_modules/playwright-core/index.mjs
//   node scripts/ux-modes.mjs docs/evidence/modos [modes] [ride]
// Variables opcionales: APP_URL, API_URL.
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ? pathToFileURL(process.env.PLAYWRIGHT_CORE).href : 'playwright-core');

const BASE = process.env.APP_URL ?? 'http://localhost:8083';
const API = process.env.API_URL ?? 'http://localhost:8788';
const OUT = process.argv[2];
const PHASES = process.argv.slice(3);
if (!OUT) throw new Error('Indicá la carpeta de salida.');
// Solo contra una API local (movi_test): nunca contra producción ni previews compartidos.
const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
if (!local.test(API) || !local.test(BASE)) throw new Error(`APP_URL/API_URL deben ser locales (recibido ${BASE} / ${API}).`);
const API_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'api');
mkdirSync(OUT, { recursive: true });

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const problems = [];
const json = (r) => r.json();

async function open() {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: 'light', locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires', geolocation: { latitude: -27.4862, longitude: -55.1196 }, permissions: ['geolocation'],
  });
  context.setDefaultTimeout(25000);
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text().slice(0, 300)}`));
  const h = {
    page,
    vis: (t) => page.getByText(t).filter({ visible: true }).first(),
    wait: (t, ms = 30000) => h.vis(t).waitFor({ timeout: ms }),
    tap: async (loc) => { await loc.filter({ visible: true }).first().click(); await page.waitForTimeout(400); },
    shot: async (name, settle = 900) => { await page.waitForTimeout(settle); await page.screenshot({ path: join(OUT, `${name}.jpg`), type: 'jpeg', quality: 82 }); log('📸', name); },
    path: () => new URL(page.url()).pathname,
    store: (k) => page.evaluate((key) => { const v = localStorage.getItem(key); return v ? JSON.parse(v).state : null; }, k),
    check: (cond, msg) => { log(cond ? '✓' : '✗ FALLA:', msg); if (!cond) problems.push(`check: ${msg}`); },
  };
  return { browser, ...h };
}

/** Pasajero invitado -> cuenta -> "Manejá con MOVI" -> bienvenida del conductor. */
async function toDriverWelcome(h) {
  await h.page.goto(BASE);
  await h.wait('Tu ciudad', 40000);
  await h.tap(h.page.getByText('Ver precios sin cuenta'));
  await h.tap(h.page.getByTestId('permissions-allow'));
  await h.wait('¿A dónde vamos?', 40000);
  await h.tap(h.page.getByLabel('Tu cuenta'));
  await h.wait('Conductores', 20000);
}

/** Ingreso y registro del conductor con el OTP de desarrollo de la API local. */
async function driverSignup(h, phone, first, last) {
  await h.tap(h.page.getByText('Empezar'));
  await h.wait('Tu celular, tu cuenta');
  await h.page.getByLabel('Celular de Argentina').fill(phone);
  await h.tap(h.page.getByText('Recibir código'));
  await h.wait('Revisá tus mensajes');
  const dev = (await h.page.locator('body').innerText()).match(/código: (\d{6})/)?.[1];
  h.check(Boolean(dev), 'la API local entrega código de desarrollo');
  await h.page.getByLabel('Código de verificación').fill(dev ?? '000000');
  await h.tap(h.page.getByText('Continuar'));
  await h.wait('Vamos a conocerte');
  await h.page.getByLabel('Nombre', { exact: true }).fill(first);
  await h.page.getByLabel('Apellido', { exact: true }).fill(last);
  await h.tap(h.page.getByRole('button', { name: /Auto/ }));
  await h.page.getByLabel('Marca').fill('Toyota');
  await h.page.getByLabel('Modelo').fill('Etios');
  await h.page.getByLabel('Color').fill('Blanco');
  await h.page.getByLabel('Patente').fill('AB123CD');
  await h.tap(h.page.getByText('Enviar registro'));
  await h.page.waitForURL(/\/driver\/(home|pending)/, { timeout: 30000 });
  await h.page.waitForTimeout(2500);
}

async function phaseModes() {
  const PHONE = '1100000066';
  const h = await open();
  try {
    await toDriverWelcome(h);
    await h.shot('1-cuenta-pasajero-con-modo-conductor');
    await h.tap(h.page.getByText('Manejá con MOVI'));
    await h.wait('Empezar');
    h.check(h.path() === '/driver/welcome', `bienvenida del conductor en /driver/welcome (${h.path()})`);
    await h.shot('2-conductor-bienvenida', 1500);
    await h.tap(h.page.getByText('Ahora no'));
    await h.wait('¿A dónde vamos?');
    h.check(!h.path().startsWith('/driver'), `"Ahora no" vuelve al modo pasajero (${h.path()})`);
    h.check((await h.page.evaluate(() => JSON.parse(localStorage.getItem('movi.prefs')).state.mode)) === 'rider', 'modo guardado = rider');

    await h.tap(h.page.getByLabel('Tu cuenta'));
    await h.wait('Conductores');
    await h.tap(h.page.getByText('Manejá con MOVI'));
    await h.wait('Empezar');
    await driverSignup(h, PHONE, 'Conductor', 'Prueba');
    h.check(h.path() === '/driver/home', `cuenta aprobada en desarrollo -> /driver/home (${h.path()})`);
    await h.shot('3-conductor-inicio', 2500);
    h.check(!(await h.store('movi.session'))?.token && Boolean((await h.store('movi-conductor.session'))?.token), 'sesión de conductor creada y de pasajero vacía (independientes)');

    await h.page.reload();
    await h.page.waitForTimeout(6000);
    h.check(h.path().startsWith('/driver'), `al recargar vuelve al modo conductor (${h.path()})`);

    await h.tap(h.page.getByLabel('Tu cuenta'));
    await h.wait('Pedir viajes como pasajero');
    await h.shot('4-conductor-cuenta', 1000);
    await h.tap(h.page.getByText('Pedir viajes como pasajero'));
    await h.wait('¿A dónde vamos?', 30000);
    h.check(!h.path().startsWith('/driver'), `vuelve al modo pasajero (${h.path()})`);
    await h.page.reload();
    await h.page.waitForTimeout(6000);
    h.check(!h.path().startsWith('/driver'), `al recargar sigue en modo pasajero (${h.path()})`);

    await h.tap(h.page.getByLabel('Tu cuenta'));
    await h.wait('Conductores');
    await h.tap(h.page.getByText('Manejá con MOVI'));
    await h.page.waitForTimeout(4000);
    h.check(h.path() === '/driver/home', `con sesión de conductor entra directo a /driver/home (${h.path()})`);
    await h.tap(h.page.getByLabel('Tu cuenta'));
    await h.wait('Cerrar sesión');
    await h.tap(h.page.getByText('Cerrar sesión'));
    await h.wait('¿A dónde vamos?', 30000);
    h.check(!h.path().startsWith('/driver'), `cerrar sesión de conductor vuelve al pasajero (${h.path()})`);
    h.check(!(await h.store('movi-conductor.session'))?.token, 'sesión de conductor vacía tras cerrar sesión');
  } catch (e) {
    problems.push(`modes: ${e.message.split('\n')[0]}`);
    await h.shot('error-modes', 100).catch(() => {});
  }
  await h.browser.close();
  // Limpieza por API: la cuenta sintética de conductor.
  try {
    const post = (path, body, token) => fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }).then(json);
    const start = await post('/v1/driver/auth/otp/start', { phone: PHONE });
    const verify = await post('/v1/driver/auth/otp/verify', { phone: start.phone, code: start.devCode });
    const del = await fetch(`${API}/v1/driver/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${verify.token}` } });
    log('cuenta sintética de conductor eliminada:', del.status);
  } catch (e) { problems.push(`limpieza modes: ${e.message}`); }
}

const fixture = (mode) => execSync(`node --import tsx scripts/run-integration.ts driver-ui ${mode}`, { cwd: API_DIR, encoding: 'utf8', timeout: 120000 });

async function phaseRide() {
  const h = await open();
  try {
    await toDriverWelcome(h);
    await h.tap(h.page.getByText('Manejá con MOVI'));
    await h.wait('Empezar');
    await driverSignup(h, '1100000088', 'Prueba', 'Interfaz');
    log(fixture('ride').trim().split('\n').pop());
    await h.page.reload();
    await h.wait('Ingresar PIN', 40000);
    h.check(h.path() === '/driver/home', `viaje en llegada recuperado en /driver/home (${h.path()})`);
    await h.shot('5-conductor-viaje-llegada', 2500);

    await h.tap(h.page.getByLabel('Tu cuenta'));
    await h.wait('Pedir viajes como pasajero');
    await h.tap(h.page.getByText('Pedir viajes como pasajero'));
    await h.wait('Tenés un viaje en curso', 15000);
    h.check(h.path() === '/driver/account', `cambio de modo bloqueado con viaje activo (${h.path()})`);
    await h.shot('6-conductor-cambio-de-modo-bloqueado', 600);
    await h.page.goBack();
    await h.wait('Ingresar PIN', 20000);

    await h.tap(h.page.getByText('Ingresar PIN'));
    await h.wait('Confirmá el PIN');
    const pin = fixture('pin').match(/PIN de fixture aislada: (\d{4})/)?.[1];
    h.check(Boolean(pin), 'la fixture entrega el PIN del viaje');
    await h.page.getByLabel('PIN del pasajero').fill(pin === '0000' ? '1111' : '0000');
    await h.tap(h.page.getByText('Iniciar viaje'));
    await h.page.waitForTimeout(2500);
    await h.shot('7-conductor-pin-incorrecto', 300);
    await h.page.getByLabel('PIN del pasajero').fill(pin);
    await h.tap(h.page.getByText('Iniciar viaje'));
    await h.page.waitForURL(/\/driver\/home/, { timeout: 20000 });
    await h.wait('Finalizar viaje', 20000);
    h.check(true, 'PIN correcto: el viaje queda en curso en /driver/home');
    await h.shot('8-conductor-viaje-en-curso', 2500);
  } catch (e) {
    problems.push(`ride: ${e.message.split('\n')[0]}`);
    await h.shot('error-ride', 100).catch(() => {});
  }
  await h.browser.close();
  try { log(fixture('cleanup').trim().split('\n').pop()); } catch (e) { problems.push(`limpieza ride: ${String(e.message).split('\n')[0]}`); }
}

const run = { modes: phaseModes, ride: phaseRide };
for (const p of PHASES.length ? PHASES : ['modes', 'ride']) {
  if (!run[p]) throw new Error(`Fase desconocida: ${p} (modes, ride).`);
  log('== fase', p);
  await run[p]();
}
log(problems.length ? `PROBLEMAS (${problems.length}):` : 'SIN PROBLEMAS');
for (const p of problems) log('  -', p);
// El 400 del PIN incorrecto es esperado: es la prueba negativa.
process.exitCode = problems.some((p) => !p.includes('400 (Bad Request)')) ? 1 : 0;
