// Recorrido visual de MOVI Pasajero (UX-01/UX-02) con Chromium headless de Playwright.
// Escribe en la base de pruebas a través de la API local: crea una cuenta sintética
// (11 0000 0077), pide viajes al simulador y la elimina al final (fase cleanup).
//
// Requisitos (ver docs/UX.md):
//   1. API local contra movi_test (`npm start` en api/) y app web con EXPO_PUBLIC_API_URL
//      apuntando a esa API (config `app-web-ux` de .claude/launch.json, puerto 8083).
//   2. playwright-core 1.60 fuera del repo, por ejemplo:
//        npm i --prefix %TEMP%/movi-ux playwright-core@1.60.0
//        set PLAYWRIGHT_CORE=%TEMP%/movi-ux/node_modules/playwright-core/index.mjs
//   3. node scripts/ux-capture.mjs docs/evidence/pasajero [light lightrest dark compact denied cleanup]
//      Variables opcionales: APP_URL, API_URL, UX_STATE (sesión, fuera del repo), UX_FINDINGS.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ? pathToFileURL(process.env.PLAYWRIGHT_CORE).href : 'playwright-core');

const BASE = process.env.APP_URL ?? 'http://localhost:8083';
const API = process.env.API_URL ?? 'http://localhost:8788';
const OUT = process.argv[2];
if (!OUT) throw new Error('Indicá la carpeta de salida.');
// Solo contra una API local (movi_test): nunca contra producción ni previews compartidos.
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(API) || !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) {
  throw new Error(`APP_URL/API_URL deben ser locales (recibido ${BASE} / ${API}).`);
}
const PHASES = process.argv.slice(3);
const OBERA = { latitude: -27.4862, longitude: -55.1196 };
const PHONE = '1100000077';
// La sesión sintética nunca se guarda dentro del repositorio.
const STATE = process.env.UX_STATE ?? join(tmpdir(), 'movi-ux-session.json');
mkdirSync(OUT, { recursive: true });

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const findings = [];

async function open({ scheme = 'light', w = 390, h = 844, geo = true, logged = false }) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: 1,
    colorScheme: scheme,
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    geolocation: geo ? OBERA : undefined,
    permissions: geo ? ['geolocation'] : [],
    storageState: logged && existsSync(STATE) ? STATE : undefined,
  });
  context.setDefaultTimeout(20000);
  const page = await context.newPage();
  page.on('pageerror', (e) => findings.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && findings.push(`console: ${m.text().slice(0, 200)}`));
  return { browser, context, page };
}

async function shot(page, name, settle = 900) {
  await page.waitForTimeout(settle);
  await page.screenshot({ path: join(OUT, `${name}.jpg`), type: 'jpeg', quality: 82 });
  log('📸', name);
}

// Solo elementos visibles: las pantallas anteriores del stack siguen montadas debajo.
const text = (page, t, timeout = 15000) => page.getByText(t).filter({ visible: true }).first().waitFor({ timeout });
const tap = async (page, locator) => {
  await locator.filter({ visible: true }).first().click();
  await page.waitForTimeout(350);
};

async function goHomeReady(page) {
  await page.goto(`${BASE}/home`);
  await text(page, '¿A dónde vamos?', 30000);
  await page.waitForTimeout(2500); // teselas del mapa
}

async function chooseTerminal(page) {
  await tap(page, page.getByTestId('home-search'));
  await page.getByTestId('search-input').fill('terminal');
  await text(page, 'Terminal de Ómnibus de Oberá', 20000);
  await tap(page, page.getByText('Terminal de Ómnibus de Oberá'));
  await text(page, /de viaje|Falta el punto de partida/, 30000);
}

let lastPage = null;
async function rideToEnd(page, suffix, { extras = false } = {}) {
  lastPage = page;
  await tap(page, page.getByTestId('options-confirm'));
  await text(page, 'Buscando tu conductor', 15000);
  await shot(page, `searching-${suffix}`, 700);
  await text(page, /Llega en|Tu conductor llegó/, 40000);
  await shot(page, `driver-${suffix}`, 2500);
  if (extras) {
    await tap(page, page.getByLabel(/^Mensaje/));
    await text(page, /Por tu seguridad/);
    await shot(page, `chat-${suffix}`);
    await tap(page, page.getByText('Ya bajo'));
    await page.waitForTimeout(4500);
    await shot(page, `chat-reply-${suffix}`, 300);
    await tap(page, page.getByLabel('Cerrar chat'));
    await tap(page, page.getByLabel('Seguridad'));
    await text(page, 'Centro de seguridad');
    await shot(page, `safety-${suffix}`);
    await page.goBack();
    await page.waitForTimeout(800);
    await tap(page, page.getByLabel('Cancelar'));
    await text(page, /Cancelar el viaje|Cancelar el pedido/);
    await shot(page, `cancel-sheet-${suffix}`);
    await tap(page, page.getByText(/No, seguir con el viaje|Seguir buscando/));
    await page.waitForTimeout(800);
  }
  await text(page, 'Tu conductor llegó', 240000);
  await shot(page, `arrived-${suffix}`, 1500);
  await text(page, /llegada ·/, 120000);
  await shot(page, `trip-${suffix}`, 3000);
  await text(page, '¡Llegaste!', 300000);
  await shot(page, `rate-${suffix}`, 2500);
}

async function phaseLight() {
  const { browser, context, page } = await open({});
  await page.goto(BASE);
  await text(page, 'Tu ciudad', 40000);
  await shot(page, 'welcome-light', 2500);
  await tap(page, page.getByText('Ver precios sin cuenta'));
  await text(page, 'Activá tu ubicación');
  await shot(page, 'permissions-light');
  await tap(page, page.getByTestId('permissions-allow'));
  await text(page, '¿A dónde vamos?', 30000);
  await page.waitForTimeout(3000);
  await shot(page, 'home-guest-light');

  await tap(page, page.getByTestId('home-search'));
  await shot(page, 'search-empty-light');
  await page.getByTestId('search-input').fill('terminal');
  await text(page, 'Terminal de Ómnibus de Oberá', 20000);
  await shot(page, 'search-results-light');
  await page.getByTestId('search-input').fill('zzqxw yy');
  await page.waitForTimeout(2500);
  await shot(page, 'search-empty-results-light');
  await page.getByTestId('search-input').fill('terminal');
  await text(page, 'Terminal de Ómnibus de Oberá', 20000);
  await tap(page, page.getByText('Terminal de Ómnibus de Oberá'));
  await text(page, 'de viaje', 30000);
  await shot(page, 'options-light', 2000);
  await tap(page, page.getByTestId('option-remis'));
  await shot(page, 'options-remis-light');

  // Invitado → ingreso
  await tap(page, page.getByTestId('options-confirm'));
  await text(page, '¿Cuál es tu celular?');
  await shot(page, 'phone-empty-light', 400);
  await page.getByTestId('phone-input').fill('3755');
  await shot(page, 'phone-incomplete-light', 300);
  await page.getByTestId('phone-input').fill(PHONE);
  await shot(page, 'phone-valid-light', 300);
  await tap(page, page.getByTestId('phone-submit'));
  await text(page, 'Ingresá el código');
  await shot(page, 'code-dev-light');
  await page.getByTestId('code-input').fill('000000');
  await page.waitForTimeout(2500);
  await shot(page, 'code-error-light', 200);
  await tap(page, page.getByText(/Modo desarrollo/));
  await page.waitForTimeout(3000);
  if (await page.getByText('¿Cómo te llamás?').count()) {
    await shot(page, 'name-light');
    await page.getByTestId('name-first').fill('Prueba');
    await tap(page, page.getByTestId('name-submit'));
  }
  await text(page, 'de viaje', 30000);
  await shot(page, 'options-logged-light', 1500);
  await context.storageState({ path: STATE });

  await rideToEnd(page, 'light', { extras: true });
  await tap(page, page.getByLabel('5 estrellas: Excelente'));
  await tap(page, page.getByText('Amable'));
  await tap(page, page.getByText('$500'));
  await shot(page, 'rate-filled-light', 600);
  await tap(page, page.getByTestId('rate-submit'));
  await text(page, '¿A dónde vamos?', 20000);
  await shot(page, 'home-after-light', 1500);

  await browser.close();
}

async function phaseLightRest() {
  const { browser, page } = await open({ logged: true });
  await goHomeReady(page);
  await tap(page, page.getByLabel('Tus viajes'));
  await text(page, 'Tus viajes');
  await shot(page, 'activity-light', 1500);
  await tap(page, page.getByRole('button', { name: /^Terminal de Ómnibus de Oberá, \d/ }));
  await text(page, /Compartir recibo|Ayuda con este viaje/, 20000);
  await shot(page, 'activity-detail-light', 1200);
  await page.goto(`${BASE}/account`);
  await text(page, 'Tu cuenta', 20000);
  await shot(page, 'account-light');
  await tap(page, page.getByText('Datos personales'));
  await text(page, 'Guardar cambios');
  await shot(page, 'profile-light');
  await page.goto(`${BASE}/account/places`);
  await text(page, 'Lugares guardados');
  await shot(page, 'places-light', 1500);
  await page.goto(`${BASE}/payment`);
  await text(page, '¿Cómo pagás?');
  await shot(page, 'payment-light');
  await page.goto(`${BASE}/note`);
  await text(page, 'Nota para el conductor');
  await shot(page, 'note-light');

  // Fallos de red simulados (la API sigue sana; se corta solo en el navegador)
  await page.route(/\/v1\/rides(\?.*)?$/, (r) => r.abort());
  await page.goto(`${BASE}/activity`);
  await page.waitForTimeout(6000);
  await shot(page, 'activity-network-error-light', 200);
  await page.unroute(/\/v1\/rides(\?.*)?$/);
  await page.route(/\/v1\/quotes/, (r) => r.abort());
  await goHomeReady(page);
  await chooseTerminal(page).catch(() => {});
  await page.waitForTimeout(6000);
  await shot(page, 'options-network-error-light', 200);
  await page.unroute(/\/v1\/quotes/);
  await page.goto(`${BASE}/home`);
  await page.waitForTimeout(1500);
  if (await page.getByLabel('Cambiar destino').count()) await tap(page, page.getByLabel('Cambiar destino'));

  await browser.close();
}

async function phaseDark() {
  const { browser, page } = await open({ scheme: 'dark', logged: true });
  await goHomeReady(page);
  await shot(page, 'home-dark');
  await chooseTerminal(page);
  await shot(page, 'options-dark', 2000);
  await rideToEnd(page, 'dark');
  await tap(page, page.getByLabel('4 estrellas: Bueno'));
  await shot(page, 'rate-filled-dark', 600);
  await tap(page, page.getByTestId('rate-submit'));
  await text(page, '¿A dónde vamos?', 20000);
  await page.goto(`${BASE}/activity`);
  await text(page, 'Tus viajes');
  await shot(page, 'activity-dark', 1500);
  await page.goto(`${BASE}/account`);
  await text(page, 'Tu cuenta', 20000);
  await shot(page, 'account-dark');
  await browser.close();
}

async function phaseCompact() {
  const fresh = await open({ w: 320, h: 568 });
  await fresh.page.goto(BASE);
  await text(fresh.page, 'Tu ciudad', 40000);
  await shot(fresh.page, 'welcome-compact', 2500);
  await tap(fresh.page, fresh.page.getByText('Continuar con mi celular'));
  await text(fresh.page, '¿Cuál es tu celular?');
  await fresh.page.getByTestId('phone-input').fill(PHONE);
  await shot(fresh.page, 'phone-compact');
  await fresh.browser.close();

  const { browser, page } = await open({ w: 320, h: 568, logged: true });
  await goHomeReady(page);
  await shot(page, 'home-compact');
  await chooseTerminal(page);
  await shot(page, 'options-compact', 2000);
  await tap(page, page.getByTestId('options-confirm'));
  await text(page, /Llega en|Tu conductor llegó/, 40000);
  await shot(page, 'driver-compact', 2500);
  await tap(page, page.getByLabel('Cancelar'));
  await tap(page, page.getByText('Cambié de planes'));
  await tap(page, page.getByTestId('cancel-confirm'));
  await text(page, 'Viaje cancelado', 15000);
  await shot(page, 'canceled-compact', 300);
  await browser.close();
}

async function phaseDenied() {
  const { browser, page } = await open({ geo: false, logged: true });
  await goHomeReady(page);
  await shot(page, 'home-location-denied-light');
  await chooseTerminal(page).catch(() => {});
  await text(page, '¿Desde dónde salís?', 15000);
  await shot(page, 'options-needs-origin-light', 1200);
  await tap(page, page.getByTestId('options-choose-origin'));
  await page.getByTestId('search-input').filter({ visible: true }).first().waitFor();
  await page.getByLabel('Punto de partida').filter({ visible: true }).first().fill('plaza san martin');
  await text(page, /Plaza San Martín/, 20000);
  await tap(page, page.getByText(/Plaza San Martín/));
  await text(page, 'de viaje', 30000);
  await shot(page, 'options-origin-chosen-light', 2000);
  await browser.close();
}

// Inicia sesión con la cuenta sintética usando el OTP de desarrollo de la API local
// y guarda una sesión de navegador (para correr dark/compact/denied sin la fase light).
async function phaseLogin() {
  const start = await (await fetch(`${API}/v1/auth/otp/start`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: PHONE }) })).json();
  if (!start.devCode) throw new Error('La API no devolvió código de desarrollo: ¿es la API local de movi_test?');
  const verify = await (await fetch(`${API}/v1/auth/otp/verify`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: start.phone, code: start.devCode }) })).json();
  let user = verify.user;
  if (!user.firstName) {
    const res = await fetch(`${API}/v1/me`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${verify.token}` }, body: JSON.stringify({ firstName: 'Prueba' }) });
    user = (await res.json()).user;
  }
  const origin = new URL(BASE).origin;
  const prefs = { state: { seenWelcome: true, askedLocation: true, appearance: 'system', paymentMethod: 'cash', recents: [] }, version: 0 };
  writeFileSync(STATE, JSON.stringify({ cookies: [], origins: [{ origin, localStorage: [
    { name: 'movi.session', value: JSON.stringify({ state: { token: verify.token, user }, version: 0 }) },
    { name: 'movi.prefs', value: JSON.stringify(prefs) },
  ] }] }));
  log('sesión sintética lista');
}

// Solo las pantallas de inicio (invitado, con sesión clara/oscura): rápido, sin viajes.
async function phaseHomes() {
  const guest = await open({});
  await guest.page.goto(`${BASE}/permissions`);
  await tap(guest.page, guest.page.getByTestId('permissions-allow'));
  await text(guest.page, '¿A dónde vamos?', 30000);
  await shot(guest.page, 'home-guest-light', 3000);
  await guest.browser.close();
  for (const scheme of ['light', 'dark']) {
    const { browser, page } = await open({ scheme, logged: true });
    await goHomeReady(page);
    await shot(page, scheme === 'light' ? 'home-after-light' : 'home-dark');
    await browser.close();
  }
}

async function phaseCleanup() {
  if (!existsSync(STATE)) return log('sin sesión que limpiar');
  const state = JSON.parse(readFileSync(STATE, 'utf8'));
  const raw = state.origins.flatMap((o) => o.localStorage).find((e) => e.name === 'movi.session')?.value;
  const token = raw ? JSON.parse(raw).state?.token : null;
  if (!token) return log('sin token');
  const res = await fetch(`${API}/v1/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
  log('cuenta sintética eliminada:', res.status);
}

const run = { login: phaseLogin, homes: phaseHomes, light: phaseLight, lightrest: phaseLightRest, dark: phaseDark, compact: phaseCompact, denied: phaseDenied, cleanup: phaseCleanup };
for (const p of PHASES.length ? PHASES : ['light', 'lightrest', 'dark', 'compact', 'denied', 'cleanup']) {
  log('== fase', p);
  try {
    await run[p]();
  } catch (e) {
    findings.push(`fase ${p} falló: ${e.message.split('\n')[0]}`);
    log('ERROR', p, e.message.split('\n')[0]);
  }
}
writeFileSync(join(OUT, '..', 'ux-findings.txt'), findings.join('\n'));
log('hallazgos de consola/errores:', findings.length);
for (const f of findings) log('  -', f);
