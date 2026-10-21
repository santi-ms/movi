// Recorrido de los dos modos de MOVI (pasajero y conductor) en una sola app, con Chromium headless.
// Escribe en la base de pruebas a través de la API local y SIEMPRE limpia lo que crea.
//
// Fases:
//   modes  entrar y salir del modo conductor, sesiones separadas, persistencia del modo, cerrar sesión
//          (cuenta sintética de conductor 11 0000 0066, eliminada por API al final).
//   ride   viaje en curso en modo conductor con la fixture de api/ (conductor 11 0000 0088 y pasajero
//          11 0000 0089): bloqueo del cambio de modo, PIN incorrecto y correcto. Requiere correr
//          `node --import tsx scripts/run-integration.ts driver-ui ...` desde api/ (usa .env.test.local).
//   bridge pasajero verificado -> modo conductor SIN segundo SMS (y de vuelta), con las dos sesiones
//          separadas (cuenta sintética 11 0000 0067, eliminada al final por API).
//   rider-retry
//          pasajero: cancelar mientras busca y volver a pedir con el mismo destino debe crear un viaje NUEVO
//          (la API usa la cotización como clave del pedido y devuelve el mismo viaje si se repite). Cuenta
//          sintética 11 0000 0080-0087 al azar, eliminada al final por API.
//   text
//          pantallas principales de los dos modos con texto grande simulado: levantar la app web con
//          EXPO_PUBLIC_FONT_SCALE=1.4 (o 2) y pasar APP_URL y TEXT_SCALE con el mismo valor (configuraciones
//          `app-web-ux-text14` y `app-web-ux-text20` de .claude/launch.json). Cuenta sintética 11 0000 0080-0087.
//   social
//          ingreso con Google y Apple (R-036 y R-038): formas de ingreso, vinculo con el codigo, error, sin formas externas,
//          cuentas sin celular (pasajero y conductor con celular de contacto), conductor y pantalla chica. Pide la app web con EXPO_PUBLIC_SOCIAL_TEST=1 (configuracion app-web-ux-social,
//          puerto 8086, y APP_URL=http://localhost:8086); los tokens y las respuestas de /v1/auth/social se simulan.
//   report
//          reportar un problema desde el detalle de un viaje (pasajero): elegir qué pasó, contarlo, enviarlo y verlo en la cola de
//          incidentes de operación. Pide una sesión de operador de ensayo (OPS_TOKEN_FILE). Cuenta sintética 11 0000 0080-0087.
//   block
//          bloquear usuarios (R-054) en los dos modos: bloquear desde el detalle de un viaje, ver y desbloquear desde la cuenta, y el efecto
//          de punta a punta (con el bloqueo el conductor conectado no recibe el pedido; al desbloquear sí). Cuentas sintéticas 11 0000 0080-0087.
//   connection
//          mala conexión, actualización obligatoria y sesión vencida (R-055): pantalla "Actualizá MOVI" por configuración o por 426, aviso de
//          sin conexión que se va solo (y que una consulta colgada no enciende), sesión vencida del pasajero y del conductor, pantalla chica y
//          oscura. Cuentas sintéticas 11 0000 0080-0087 al azar.
//   mercadopago
//          cobros con Mercado Pago del conductor (R-062): sin el reparto activado (API real) y con el reparto simulado (sin conectar, conectar,
//          conectada, desconectar y el rechazo con un viaje sin cobrar). Cuentas sintéticas 11 0000 0080-0087 al azar.
//   welcome
//          bienvenida de la app (R-035): registro con los dos caminos (viajar / manejar), inicio de sesión que
//          pregunta con qué modo entrar, "Volver" y "Ver precios sin cuenta". No necesita cuenta ni la API.
//   art
//          arte de design/ integrado (R-020): bienvenida (normal, chica 320x568 y oscura) y el ingreso del
//          conductor, historial vacío y con error de conexión, y "¿Desde dónde salís?" sin ubicación. Cuenta
//          sintética 11 0000 0080-0087 al azar, eliminada al final por API.
//   api-errors
//          errores nuevos de la API (R-019): "Llegué" con la ubicación vencida (409 gps_required, tarda ~1 min),
//          eliminar la cuenta del pasajero con un viaje en curso (409 ride_in_progress) y chat cerrado al terminar
//          el viaje (409 chat_closed: la app deja de consultar). Cuentas sintéticas 11 0000 0050-0059 (conductor)
//          y 0070-0079 (pasajero) al azar, eliminadas al final por API.
//   a11y
//          auditoría de accesibilidad de las pantallas principales de los dos modos (árbol de accesibilidad de la
//          vista web): controles sin nombre, zonas táctiles menores a 44 px, pantallas sin título e imágenes sin
//          descripción. Escribe a11y.json en la carpeta de salida. Cuenta sintética 11 0000 0080-0087 al azar.
//   demo-aviso
//          aviso "DEMO · pedido y ubicación simulados" del conductor (la API solo marca `demo` en el entorno demo para
//          la cuenta de revisión: acá se simula la marca en la sesión guardada y se comprueba que la app la muestra y
//          que sin la marca no aparece). Cuenta sintética 11 0000 0080-0087 al azar.
//   driver-edge
//          casos límite del conductor: pedido rechazado, pedido vencido, el pasajero cancela en camino,
//          el conductor cancela, "No vino" (espera 2 min) y viaje de Mercado Pago. Cuentas sintéticas
//          del rango reservado 11 0000 0050-0059 (conductor) y 0070-0079 (pasajero), elegidas al azar en
//          cada corrida por el límite de códigos por hora; se eliminan al final por API.
//   driver, driver-dark, driver-compact
//          recorrido completo del conductor (registro, conectarse, oferta, en camino, llegada, chat, PIN,
//          viaje, cobro, importes, historial, detalle, cuenta y ayuda) en claro, oscuro y pantalla chica
//          (375x667). El pasajero lo simula el propio guion por API. Pide la API local SIN conductores
//          simulados (configuración `api-ux` de .claude/launch.json, puerto 8788).
//
// Requisitos (ver docs/UX.md): API local contra movi_test, app web con EXPO_PUBLIC_API_URL apuntando a esa
// API (configuración `app-web-ux` de .claude/launch.json, puerto 8083) y playwright-core@1.60 fuera del repo:
//   set PLAYWRIGHT_CORE=%TEMP%/movi-ux/node_modules/playwright-core/index.mjs
//   node scripts/ux-modes.mjs docs/evidence/modos [modes] [ride]
// Variables opcionales: APP_URL, API_URL.
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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

async function open({ scheme = 'light', viewport = { width: 390, height: 844 }, geo = true } = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, colorScheme: scheme, locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires', ...(geo ? { geolocation: { latitude: -27.4862, longitude: -55.1196 }, permissions: ['geolocation'] } : {}),
  });
  context.setDefaultTimeout(25000);
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text().slice(0, 300)}`));
  const h = {
    page,
    context,
    vis: (t) => page.getByText(t).filter({ visible: true }).first(),
    wait: (t, ms = 30000) => h.vis(t).waitFor({ timeout: ms }),
    tap: async (loc) => { await loc.filter({ visible: true }).first().click(); await page.waitForTimeout(400); },
    shot: async (name, settle = 900) => { await page.waitForTimeout(settle); await page.screenshot({ path: join(OUT, `${name}.jpg`), type: 'jpeg', quality: 82 }); log('📸', name); if (process.env.UX_MEASURE) log('  medida', JSON.stringify(await page.evaluate(() => ({ alto: innerHeight, visual: visualViewport?.height, boton: [...document.querySelectorAll('*')].filter((e) => /^(Desconectarme|Rechazar|Conectarme|Llegué)$/.test(e.textContent ?? '')).slice(-1).map((e) => Math.round(e.getBoundingClientRect().bottom)) })))); },
    path: () => new URL(page.url()).pathname,
    store: (k) => page.evaluate((key) => { const v = localStorage.getItem(key); return v ? JSON.parse(v).state : null; }, k),
    check: (cond, msg) => { log(cond ? '✓' : '✗ FALLA:', msg); if (!cond) problems.push(`check: ${msg}`); },
  };
  return { browser, ...h };
}

/** Pasajero invitado -> cuenta, con "Manejá con MOVI" a la vista. */
async function toDriverWelcome(h) {
  await h.page.goto(BASE);
  await h.wait('Bienvenido', 40000);
  await h.tap(h.page.getByText('Ver precios sin cuenta'));
  await h.tap(h.page.getByTestId('permissions-allow'));
  await h.wait('¿A dónde vamos?', 40000);
  await h.tap(h.page.getByLabel('Tu cuenta'));
  await h.wait('Conductores', 20000);
}

/** Ingreso y registro del conductor con el OTP de desarrollo de la API local. */
async function driverSignup(h, phone, first, last) {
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
    await h.wait('Tu celular, tu cuenta');
    h.check(h.path() === '/driver/auth/phone', `el ingreso del conductor se abre en /driver/auth/phone (${h.path()})`);
    await h.shot('2-conductor-ingreso', 1500);
    await h.tap(h.page.getByLabel('Volver'));
    await h.wait('¿A dónde vamos?');
    h.check(!h.path().startsWith('/driver'), `"Volver" regresa al modo pasajero (${h.path()})`);
    h.check((await h.page.evaluate(() => JSON.parse(localStorage.getItem('movi.prefs')).state.mode)) === 'rider', 'modo guardado = rider');

    await h.tap(h.page.getByLabel('Tu cuenta'));
    await h.wait('Conductores');
    await h.tap(h.page.getByText('Manejá con MOVI'));
    await h.wait('Tu celular, tu cuenta');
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
  // Volver al modo pasajero con verificación reciente abre una sesión de pasajero (sin SMS): también se elimina.
  const riderToken = (await h.store('movi.session').catch(() => null))?.token;
  await h.browser.close();
  // Limpieza por API: la cuenta sintética de conductor y la de pasajero que se haya abierto.
  try {
    const post = (path, body, token) => fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }).then(json);
    const start = await post('/v1/driver/auth/otp/start', { phone: PHONE });
    const verify = await post('/v1/driver/auth/otp/verify', { phone: start.phone, code: start.devCode });
    const del = await fetch(`${API}/v1/driver/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${verify.token}` } });
    log('cuenta sintética de conductor eliminada:', del.status);
    if (riderToken) log('cuenta sintética de pasajero eliminada:', (await fetch(`${API}/v1/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${riderToken}` } })).status);
  } catch (e) { problems.push(`limpieza modes: ${e.message}`); }
}

const fixture = (mode) => execSync(`node --import tsx scripts/run-integration.ts driver-ui ${mode}`, { cwd: API_DIR, encoding: 'utf8', timeout: 120000 });

async function phaseRide() {
  const h = await open();
  try {
    await toDriverWelcome(h);
    await h.tap(h.page.getByText('Manejá con MOVI'));
    await h.wait('Tu celular, tu cuenta');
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


const PLAZA = { lat: -27.4862, lng: -55.1196, title: 'Plaza San Martín' };
const TERMINAL = { lat: -27.4765, lng: -55.1335, title: 'Terminal de Ómnibus' };
const call = async (method, path, body, token) => {
  const r = await fetch(`${API}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status}`);
  return data;
};

/** Recorrido completo del conductor; el pasajero lo simula el guion por API. */
async function phaseDriverFlow(tag, opts) {
  const h = await open(opts);
  const { page } = h;
  const s = (n) => `${tag}-${n}`;
  // Cada tramo registra su falla y sigue, para ver el resto de las pantallas.
  const step = async (name, fn) => {
    try { await fn(); } catch (e) { problems.push(`${tag} ${name}: ${e.message.split('\n')[0]}`); await h.shot(s(`error-${name}`), 100).catch(() => {}); }
  };
  let rider, ride;
  // El GPS simulado del navegador conserva la marca de tiempo del momento en que se fijó y la app descarta
  // posiciones de más de 20 s: se renueva cada 4 s con una variación de ~1 m (un teléfono real lo hace solo).
  let tick = 0;
  const gps = setInterval(() => h.context.setGeolocation({ latitude: PLAZA.lat + (tick++ % 2) * 0.00001, longitude: PLAZA.lng }).catch(() => {}), 4000);
  try {
    await toDriverWelcome(h);
    await h.tap(page.getByText('Manejá con MOVI'));
    await h.wait('Tu celular, tu cuenta');
    await h.shot(s('01-ingreso'), 1500);
    await page.getByLabel('Celular de Argentina').fill('1100000088');
    await h.tap(page.getByText('Recibir código'));
    await h.wait('Revisá tus mensajes');
    const dev = (await page.locator('body').innerText()).match(/código: (\d{6})/)?.[1];
    await h.shot(s('02-codigo'), 300);
    await page.getByLabel('Código de verificación').fill(dev ?? '000000');
    await h.tap(page.getByText('Continuar'));
    await h.wait('Vamos a conocerte');
    await h.shot(s('03-registro'), 600);
    await page.getByLabel('Nombre', { exact: true }).fill('Prueba');
    await page.getByLabel('Apellido', { exact: true }).fill('Interfaz');
    await h.tap(page.getByRole('button', { name: /Auto/ }));
    await page.getByLabel('Marca').fill('Toyota');
    await page.getByLabel('Modelo').fill('Etios');
    await page.getByLabel('Color').fill('Blanco');
    await page.getByLabel('Patente').fill('AB123CD');
    await h.shot(s('04-registro-completo'), 300);
    await h.tap(page.getByText('Enviar registro'));
    await page.waitForURL(/\/driver\/home/, { timeout: 30000 });
    await h.shot(s('05-inicio-desconectado'), 3000);

    await step('conectarse', async () => {
      await h.tap(page.getByText('Conectarme'));
      await h.wait('Desconectarme', 25000);
      await h.shot(s('06-esperando-pedidos'), 1500);
    });

    await step('oferta', async () => {
      const otp = await call('POST', '/v1/auth/otp/start', { phone: '11 0000 0089' });
      rider = (await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode })).token;
      const quote = await call('POST', '/v1/quotes', { origin: PLAZA, destination: TERMINAL }, rider);
      ride = (await call('POST', '/v1/rides', { quoteId: quote.id, rideType: 'auto', paymentMethod: 'cash' }, rider)).ride;
      await page.getByLabel(/Aceptar pedido/).filter({ visible: true }).first().waitFor({ timeout: 40000 });
      await h.shot(s('07-oferta'), 1200);
      await h.tap(page.getByLabel(/Aceptar pedido/));
      await h.wait('Llegué', 25000);
      await h.shot(s('08-en-camino'), 2000);
    });

    await step('llegada', async () => {
      await h.tap(page.getByText('Llegué'));
      await h.wait('Ingresar PIN', 25000);
      await h.shot(s('09-llegada'), 1500);
      await call('POST', `/v1/rides/${ride.id}/messages`, { body: 'Estoy en la entrada de la plaza.' }, rider);
      await page.getByLabel(/^Mensaje, 1/).filter({ visible: true }).first().waitFor({ timeout: 30000 });
      await h.shot(s('10-llegada-con-mensaje'), 600);
    });

    await step('chat', async () => {
      await h.tap(page.getByLabel(/^Mensaje/));
      await h.wait('Estoy en la entrada de la plaza.', 20000);
      await h.shot(s('11-chat'), 800);
      await page.goBack();
      await h.wait('Ingresar PIN', 20000);
    });

    await step('pin', async () => {
      await h.tap(page.getByText('Ingresar PIN'));
      await h.wait('Confirmá el PIN');
      const pin = (await call('GET', `/v1/rides/${ride.id}`, undefined, rider)).ride.pin;
      await h.shot(s('12-pin'), 600);
      await page.getByLabel('PIN del pasajero').fill(pin === '0000' ? '1111' : '0000');
      await h.tap(page.getByText('Iniciar viaje'));
      await page.waitForTimeout(2500);
      await h.shot(s('13-pin-incorrecto'), 300);
      await page.getByLabel('PIN del pasajero').fill(pin);
      await h.tap(page.getByText('Iniciar viaje'));
      await page.waitForURL(/\/driver\/home/, { timeout: 20000 });
      await h.wait('Finalizar viaje', 25000);
      await h.shot(s('14-en-viaje'), 2500);
    });

    await step('cobro', async () => {
      await h.tap(page.getByText('Finalizar viaje'));
      await h.wait('Confirmar finalización', 10000);
      await h.shot(s('15-confirmar-finalizacion'), 400);
      await h.tap(page.getByText('Confirmar finalización'));
      await h.wait('Ya cobré', 25000);
      await h.shot(s('16-cobro'), 1200);
      await h.tap(page.getByText('Ya cobré'));
      await h.wait('Confirmar efectivo recibido', 10000);
      await h.shot(s('17-cobro-confirmar'), 400);
      await h.tap(page.getByText('Confirmar efectivo recibido'));
      await h.wait('Desconectarme', 25000);
      await call('POST', `/v1/rides/${ride.id}/rate`, { rating: 5, tags: ['Amable'], tip: 500 }, rider).catch(() => {});
      await h.shot(s('18-inicio-despues-del-viaje'), 3000);
    });

    await step('importes', async () => {
      await h.tap(page.getByLabel(/Importe/));
      await h.wait('Importes del día', 15000).catch(() => {});
      await h.shot(s('19-importes'), 1500);
      // La propina llegó después del cobro: al volver, el importe del inicio se actualiza solo (refresco al enfocar).
      await page.goBack();
      await page.getByText('$5.150').filter({ visible: true }).first().waitFor({ timeout: 10000 });
      h.check(true, 'el importe de hoy del inicio incluye la propina posterior al cobro ($5.150)');
      await h.shot(s('19b-inicio-con-propina'), 600);
    });

    await step('historial', async () => {
      await page.goto(`${BASE}/driver/history`);
      await h.wait('Tus viajes', 20000);
      await h.shot(s('20-historial'), 1500);
      await h.tap(page.getByText('Terminal de Ómnibus'));
      await page.waitForTimeout(2000);
      await h.shot(s('21-detalle-del-viaje'), 1200);
    });

    await step('cuenta', async () => {
      await page.goto(`${BASE}/driver/account`);
      await h.wait('Tu cuenta', 20000);
      await h.shot(s('22-cuenta'), 1500);
      await page.mouse.wheel(0, 700);
      await h.shot(s('23-cuenta-abajo'), 600);
      await page.goto(`${BASE}/driver/help`);
      await page.waitForTimeout(1500);
      await h.shot(s('24-ayuda'), 1200);
    });
  } catch (e) {
    problems.push(`${tag}: ${e.message.split('\n')[0]}`);
    await h.shot(s('error'), 100).catch(() => {});
  }
  clearInterval(gps);
  await h.browser.close();
  try { log(fixture('cleanup').trim().split('\n').pop()); } catch (e) { problems.push(`limpieza ${tag}: ${String(e.message).split('\n')[0]}`); }
}

/** Un solo SMS para los dos modos: la sesión de pasajero abre la de conductor y al revés. */
async function phaseBridge() {
  const PHONE = '1100000067';
  const h = await open();
  const { page } = h;
  let riderToken, driverToken;
  try {
    // Pasajero verificado recién (la API exige menos de 10 minutos de verificación).
    const otp = await call('POST', '/v1/auth/otp/start', { phone: PHONE });
    const verified = await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode });
    riderToken = verified.token;
    const user = (await call('PATCH', '/v1/me', { firstName: 'Puente' }, riderToken)).user;
    await h.context.addInitScript(([session, prefs]) => {
      if (localStorage.getItem('seeded')) return;
      localStorage.setItem('seeded', '1');
      localStorage.setItem('movi.session', session);
      localStorage.setItem('movi.prefs', prefs);
    }, [
      JSON.stringify({ state: { token: riderToken, user }, version: 0 }),
      JSON.stringify({ state: { seenWelcome: true, askedLocation: true, appearance: 'system', paymentMethod: 'cash', recents: [] }, version: 0 }),
    ]);
    await page.goto(BASE);
    await h.wait('¿A dónde vamos?', 40000);
    await h.tap(page.getByLabel('Tu cuenta'));
    await h.wait('Conductores', 20000);
    await h.tap(page.getByText('Manejá con MOVI'));
    await h.wait('Vamos a conocerte', 25000);
    h.check(h.path() === '/driver/signup', `entra directo al registro de conductor sin pedir otro SMS (${h.path()})`);
    h.check(!(await page.locator('body').innerText()).includes('Tu celular, tu cuenta'), 'no aparece la pantalla de celular del conductor');
    const driver1 = await h.store('movi-conductor.session');
    h.check(Boolean(driver1?.token) && driver1.token !== riderToken, 'sesión de conductor propia, distinta a la de pasajero');
    await h.shot('bridge-1-registro-sin-sms', 600);

    await page.getByLabel('Nombre', { exact: true }).fill('Puente');
    await page.getByLabel('Apellido', { exact: true }).fill('Modos');
    await h.tap(page.getByRole('button', { name: /Auto/ }));
    await page.getByLabel('Marca').fill('Fiat');
    await page.getByLabel('Modelo').fill('Cronos');
    await page.getByLabel('Color').fill('Gris');
    await page.getByLabel('Patente').fill('AC456DE');
    await h.tap(page.getByText('Enviar registro'));
    await page.waitForURL(/\/driver\/(home|pending)/, { timeout: 30000 });
    await page.waitForTimeout(2500);
    driverToken = (await h.store('movi-conductor.session'))?.token;
    h.check(h.path() === '/driver/home', `conductor aprobado en desarrollo (${h.path()})`);

    await h.tap(page.getByLabel('Tu cuenta'));
    await h.wait('Pedir viajes como pasajero', 20000);
    await h.tap(page.getByText('Pedir viajes como pasajero'));
    await h.wait('¿A dónde vamos?', 30000);
    h.check((await h.store('movi.session'))?.token === riderToken, 'la sesión de pasajero se conserva al volver');

    // Al revés: sin sesión de pasajero, volver desde el modo conductor la abre sin SMS.
    await page.evaluate(() => localStorage.setItem('movi.session', JSON.stringify({ state: { token: null, user: null }, version: 0 })));
    await page.reload();
    await h.wait('¿A dónde vamos?', 40000);
    h.check(!(await h.store('movi.session'))?.token, 'pasajero sin sesión (preparación de la prueba inversa)');
    await h.tap(page.getByLabel('Tu cuenta'));
    await h.wait('Conductores', 20000);
    await h.tap(page.getByText('Manejá con MOVI'));
    await page.waitForTimeout(3000);
    h.check(h.path() === '/driver/home', `con sesión de conductor entra directo (${h.path()})`);
    await h.tap(page.getByLabel('Tu cuenta'));
    await h.wait('Pedir viajes como pasajero', 20000);
    await h.tap(page.getByText('Pedir viajes como pasajero'));
    await h.wait('¿A dónde vamos?', 30000);
    await page.waitForTimeout(3000);
    const rider2 = await h.store('movi.session');
    h.check(Boolean(rider2?.token) && rider2.token !== riderToken, 'volver al modo pasajero abre una sesión nueva sin SMS');
    h.check((await h.store('movi-conductor.session'))?.token === driverToken, 'la sesión de conductor no se tocó');
    await h.shot('bridge-2-pasajero-con-sesion', 1200);
    riderToken = rider2?.token ?? riderToken;
  } catch (e) {
    problems.push(`bridge: ${e.message.split('\n')[0]}`);
    await h.shot('error-bridge', 100).catch(() => {});
  }
  await h.browser.close();
  // Limpieza por API: la cuenta de conductor y la de pasajero sintéticas.
  const del = (path, token) => token ? fetch(`${API}${path}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).then((r) => r.status) : 'sin token';
  log('limpieza bridge: conductor', await del('/v1/driver/me', driverToken).catch((e) => e.message), '| pasajero', await del('/v1/me', riderToken).catch((e) => e.message));
}

/** Casos límite del conductor; el pasajero lo simula el guion por API. */
async function phaseDriverEdge() {
  const h = await open();
  const { page } = h;
  const s = (n) => `borde-${n}`;
  // La API limita los códigos por hora a cada celular: cada corrida usa números distintos del rango reservado
  // (conductor 11 0000 0050-0059, pasajero 11 0000 0070-0079; ver docs/REPARTO.md).
  const n = Math.floor(Math.random() * 10);
  const driverPhone = `110000005${n}`;
  const riderPhone = `11 0000 007${n}`;
  page.on('dialog', (d) => d.accept()); // confirmAction usa window.confirm en la vista web
  let tick = 0;
  const gps = setInterval(() => h.context.setGeolocation({ latitude: PLAZA.lat + (tick++ % 2) * 0.00001, longitude: PLAZA.lng }).catch(() => {}), 4000);
  let rider, driverToken;
  const rides = [];
  const cancelRide = (id) => call('POST', `/v1/rides/${id}/cancel`, { reason: 'Prueba' }, rider).catch(() => {});
  const request = async (paymentMethod = 'cash') => {
    const quote = await call('POST', '/v1/quotes', { origin: PLAZA, destination: TERMINAL }, rider);
    const ride = (await call('POST', '/v1/rides', { quoteId: quote.id, rideType: 'auto', paymentMethod }, rider)).ride;
    rides.push(ride.id);
    return ride;
  };
  const accept = () => page.getByLabel(/Aceptar pedido/).filter({ visible: true }).first();
  const takeOffer = async (ride) => {
    await accept().waitFor({ timeout: 40000 });
    await h.tap(accept());
    await h.wait('Llegué', 25000);
  };
  const step = async (name, fn) => {
    try { await fn(); } catch (e) { problems.push(`borde ${name}: ${e.message.split('\n')[0]}`); await h.shot(s(`error-${name}`), 100).catch(() => {}); }
  };
  try {
    await toDriverWelcome(h);
    await h.tap(page.getByText('Manejá con MOVI'));
    await h.wait('Tu celular, tu cuenta');
    await driverSignup(h, driverPhone, 'Borde', 'Casos');
    driverToken = (await h.store('movi-conductor.session'))?.token;
    await h.tap(page.getByText('Conectarme'));
    await h.wait('Desconectarme', 25000);
    const otp = await call('POST', '/v1/auth/otp/start', { phone: riderPhone });
    rider = (await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode })).token;

    await step('rechazo', async () => {
      const r = await request();
      await accept().waitFor({ timeout: 40000 });
      await h.tap(page.getByText('Rechazar'));
      await accept().waitFor({ state: 'hidden', timeout: 15000 });
      await h.wait('Desconectarme', 10000);
      await h.shot(s('01-oferta-rechazada'), 1200);
      await cancelRide(r.id);
    });

    await step('vencimiento', async () => {
      const r = await request();
      await accept().waitFor({ timeout: 40000 });
      await page.waitForTimeout(14000);
      await h.shot(s('02-oferta-por-vencer'), 0);
      await accept().waitFor({ state: 'hidden', timeout: 20000 });
      await h.wait('Desconectarme', 10000);
      await h.shot(s('03-oferta-vencida'), 1200);
      await cancelRide(r.id);
    });

    await step('pasajero-cancela', async () => {
      const r = await request();
      await takeOffer(r);
      await cancelRide(r.id);
      await h.wait('El pasajero canceló el viaje', 25000);
      await h.shot(s('04-pasajero-cancelo'), 300);
      await h.wait('Desconectarme', 15000);
      await h.shot(s('05-despues-de-la-cancelacion'), 3500);
    });

    await step('conductor-cancela', async () => {
      const r = await request();
      await takeOffer(r);
      await h.tap(page.getByLabel('Cancelar', { exact: true }));
      await h.wait('Desconectarme', 25000);
      await h.shot(s('06-conductor-cancelo'), 1200);
      const status = (await call('GET', `/v1/rides/${r.id}`, undefined, rider)).ride.status;
      h.check(status === 'canceled', `el pasajero ve el viaje cancelado (${status})`);
    });

    await step('no-vino', async () => {
      const r = await request();
      await takeOffer(r);
      await h.tap(page.getByText('Llegué'));
      await h.wait('Ingresar PIN', 25000);
      await h.shot(s('07-no-vino-bloqueado'), 800);
      await page.getByText(/^No vino$/).first().waitFor({ timeout: 140000 });
      await h.shot(s('08-no-vino-habilitado'), 400);
      await h.tap(page.getByText(/^No vino$/));
      await h.wait('Desconectarme', 25000);
      await h.shot(s('09-no-vino-cancelado'), 1200);
      const status = (await call('GET', `/v1/rides/${r.id}`, undefined, rider)).ride.status;
      h.check(status === 'canceled', `"No vino" cancela el viaje (${status})`);
    });

    await step('mercadopago', async () => {
      const r = await request('mercadopago');
      await takeOffer(r);
      await h.tap(page.getByText('Llegué'));
      await h.wait('Ingresar PIN', 25000);
      const pin = (await call('GET', `/v1/rides/${r.id}`, undefined, rider)).ride.pin;
      await h.tap(page.getByText('Ingresar PIN'));
      await h.wait('Confirmá el PIN');
      await page.getByLabel('PIN del pasajero').fill(pin);
      await h.tap(page.getByText('Iniciar viaje'));
      await page.waitForURL(/\/driver\/home/, { timeout: 20000 });
      await h.wait('Finalizar viaje', 25000);
      await h.shot(s('10-mercadopago-en-viaje'), 1500);
      await h.tap(page.getByText('Finalizar viaje'));
      await h.tap(page.getByText('Confirmar finalización'));
      await h.wait('Desconectarme', 25000);
      h.check((await page.getByText('Ya cobré').count()) === 0, 'un viaje de Mercado Pago no pide cobrar efectivo');
      await h.shot(s('11-mercadopago-terminado'), 1500);
    });
  } catch (e) {
    problems.push(`borde: ${e.message.split('\n')[0]}`);
    await h.shot(s('error'), 100).catch(() => {});
  }
  clearInterval(gps);
  await h.browser.close();
  for (const id of rides) await cancelRide(id);
  const del = async (path, token) => (token ? (await fetch(`${API}${path}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })).status : 'sin token');
  log('limpieza borde: conductor', await del('/v1/driver/me', driverToken).catch((e) => e.message), '| pasajero', await del('/v1/me', rider).catch((e) => e.message));
}

/** Pasajero: cancelar y volver a pedir con el mismo destino crea un viaje nuevo (cotización de un solo uso). */
async function phaseRiderRetry() {
  const h = await open();
  const { page } = h;
  const phone = `11 0000 008${Math.floor(Math.random() * 8)}`;
  let token;
  const active = async () => (await call('GET', '/v1/rides/active', undefined, token)).ride;
  try {
    const otp = await call('POST', '/v1/auth/otp/start', { phone });
    token = (await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode })).token;
    const user = (await call('PATCH', '/v1/me', { firstName: 'Reintento' }, token)).user;
    await h.context.addInitScript(([session, prefs]) => {
      if (localStorage.getItem('seeded')) return;
      localStorage.setItem('seeded', '1');
      localStorage.setItem('movi.session', session);
      localStorage.setItem('movi.prefs', prefs);
    }, [
      JSON.stringify({ state: { token, user }, version: 0 }),
      JSON.stringify({ state: { seenWelcome: true, askedLocation: true, appearance: 'system', paymentMethod: 'cash', recents: [] }, version: 0 }),
    ]);
    await page.goto(`${BASE}/home`);
    await h.wait('¿A dónde vamos?', 40000);
    await page.waitForTimeout(2500);
    await h.tap(page.getByTestId('home-search'));
    await page.getByTestId('search-input').fill('terminal');
    await h.wait('Terminal de Ómnibus de Oberá', 20000);
    await h.tap(page.getByText('Terminal de Ómnibus de Oberá'));
    await h.wait('de viaje', 30000);

    await h.tap(page.getByTestId('options-confirm'));
    await h.wait('Buscando tu conductor', 15000);
    const first = await active();
    h.check(Boolean(first?.id), `primer pedido creado (${first?.status})`);
    await h.shot('retry-1-buscando', 800);

    await h.tap(page.getByLabel('Cancelar'));
        await h.tap(page.getByTestId('cancel-confirm'));
    await h.wait('Viaje cancelado', 15000);
    await page.getByTestId('options-confirm').filter({ visible: true }).first().waitFor({ timeout: 20000 });
    await h.shot('retry-2-destino-guardado', 1200);

    await h.tap(page.getByTestId('options-confirm'));
    await h.wait('Buscando tu conductor', 20000);
    const second = await active();
    h.check(Boolean(second?.id) && second.id !== first.id, `volver a pedir crea un viaje nuevo (${first?.id?.slice(0, 8)} -> ${second?.id?.slice(0, 8)})`);
    h.check(second?.status === 'searching', `el viaje nuevo está buscando conductor (${second?.status})`);
    await h.shot('retry-3-segundo-pedido', 800);
  } catch (e) {
    problems.push(`rider-retry: ${e.message.split('\n')[0]}`);
    await h.shot('error-rider-retry', 100).catch(() => {});
  }
  await h.browser.close();
  const ride = token ? await active().catch(() => null) : null;
  if (ride) await call('POST', `/v1/rides/${ride.id}/cancel`, { reason: 'Prueba' }, token).catch(() => {});
  const status = token ? (await fetch(`${API}/v1/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ status: 'error' }))).status : 'sin token';
  log('limpieza rider-retry: pasajero', status);
}

/** Pantallas principales con texto grande simulado (EXPO_PUBLIC_FONT_SCALE en la app web, ver docs/UX.md). */
async function phaseText() {
  const scale = process.env.TEXT_SCALE ?? '1';
  const tag = `texto${scale.replace('.', '')}`;
  const phone = `11 0000 008${Math.floor(Math.random() * 8)}`;
  const otp = await call('POST', '/v1/auth/otp/start', { phone });
  const riderToken = (await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode })).token;
  const user = (await call('PATCH', '/v1/me', { firstName: 'Texto' }, riderToken)).user;
  const driverToken = (await call('POST', '/v1/driver/auth/from-passenger', {}, riderToken)).token;
  await call('PUT', '/v1/driver/profile', { firstName: 'Texto', lastName: 'Grande', rideType: 'auto', vehicle: { make: 'Fiat', model: 'Cronos', color: 'Gris', colorHex: '#9CA3AF', plate: 'AC456DE' } }, driverToken);
  const me = await call('GET', '/v1/driver/me', undefined, driverToken);
  const sessions = [
    JSON.stringify({ state: { token: riderToken, user }, version: 0 }),
    JSON.stringify({ state: { token: driverToken, account: me.account, driver: me.driver }, version: 0 }),
  ];
  const prefs = (mode) => JSON.stringify({ state: { seenWelcome: true, askedLocation: true, appearance: 'light', paymentMethod: 'cash', recents: [], mode }, version: 0 });
  const seedScript = ([r, d, pf]) => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('movi.session', r);
    localStorage.setItem('movi-conductor.session', d);
    localStorage.setItem('movi.prefs', pf);
  };
  const seedArgs = (mode) => [sessions[0], sessions[1], prefs(mode)];
  const visit = async (h, path, name, ready, settle = 1800) => {
    await h.page.goto(`${BASE}${path}`);
    if (ready) await h.wait(ready, 40000).catch(() => problems.push(`texto ${scale}: no apareció "${ready}" en ${path}`));
    await h.page.waitForTimeout(settle);
    const wide = await h.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 1) problems.push(`texto ${scale}: ${path} se desborda ${wide}px a lo ancho`);
    await h.shot(`${tag}-${name}`, 0);
  };

  // Sin sesión: bienvenida y celular
  const guest = await open();
  try {
    await visit(guest, '/welcome', '01-bienvenida', 'Bienvenido', 2500);
    await visit(guest, '/auth/phone', '02-celular', '¿Cuál es tu celular?');
  } catch (e) { problems.push(`texto invitado: ${e.message.split('\n')[0]}`); }
  await guest.browser.close();

  // Pasajero con sesión
  const rider = await open();
  try {
    await rider.context.addInitScript(seedScript, seedArgs('rider'));
    await visit(rider, '/home', '03-inicio', '¿A dónde vamos?', 3000);
    await visit(rider, '/account', '04-cuenta', 'Conductores');
    await visit(rider, '/payment', '05-pago');
    await visit(rider, '/activity', '06-actividad');
    await visit(rider, '/safety', '07-seguridad');
  } catch (e) { problems.push(`texto pasajero: ${e.message.split('\n')[0]}`); }
  await rider.browser.close();

  // Conductor con sesión, conectado y con una oferta
  const drv = await open();
  let tick = 0;
  const gps = setInterval(() => drv.context.setGeolocation({ latitude: PLAZA.lat + (tick++ % 2) * 0.00001, longitude: PLAZA.lng }).catch(() => {}), 4000);
  let ride;
  try {
    await drv.context.addInitScript(seedScript, seedArgs('driver'));
    await visit(drv, '/driver/home', '08-conductor-desconectado', 'Conectarme', 3000);
    await drv.tap(drv.page.getByText('Conectarme'));
    await drv.wait('Desconectarme', 25000);
    await drv.page.waitForTimeout(1500);
    await drv.shot(`${tag}-09-conductor-en-linea`, 0);
    const quote = await call('POST', '/v1/quotes', { origin: PLAZA, destination: TERMINAL }, riderToken);
    ride = (await call('POST', '/v1/rides', { quoteId: quote.id, rideType: 'auto', paymentMethod: 'cash' }, riderToken)).ride;
    await drv.page.getByLabel(/Aceptar pedido/).filter({ visible: true }).first().waitFor({ timeout: 40000 });
    await drv.shot(`${tag}-10-conductor-oferta`, 1200);
    await drv.tap(drv.page.getByText('Rechazar'));
    await drv.page.getByLabel(/Aceptar pedido/).first().waitFor({ state: 'hidden', timeout: 15000 });
    await visit(drv, '/driver/account', '11-conductor-cuenta', 'Pedir viajes como pasajero');
    await visit(drv, '/driver/earnings', '12-conductor-actividad', 'Tu actividad');
    await visit(drv, '/driver/help', '13-conductor-ayuda');
  } catch (e) { problems.push(`texto conductor: ${e.message.split('\n')[0]}`); await drv.shot(`${tag}-error`, 100).catch(() => {}); }
  clearInterval(gps);
  await drv.browser.close();
  if (ride) await call('POST', `/v1/rides/${ride.id}/cancel`, { reason: 'Prueba' }, riderToken).catch(() => {});
  const del = async (path, token) => (await fetch(`${API}${path}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })).status;
  log('limpieza texto: conductor', await del('/v1/driver/me', driverToken).catch((e) => e.message), '| pasajero', await del('/v1/me', riderToken).catch((e) => e.message));
}

/** Arte de design/ integrado: bienvenida, estados vacíos, error de conexión y sin ubicación. */
async function phaseArt() {
  const phone = `11 0000 008${Math.floor(Math.random() * 8)}`;
  const otp = await call('POST', '/v1/auth/otp/start', { phone });
  const token = (await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode })).token;
  const user = (await call('PATCH', '/v1/me', { firstName: 'Arte' }, token)).user;
  const seedScript = ([r, pf]) => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('movi.session', r);
    localStorage.setItem('movi.prefs', pf);
  };
  const seedArgs = [
    JSON.stringify({ state: { token, user }, version: 0 }),
    JSON.stringify({ state: { seenWelcome: true, askedLocation: true, appearance: 'system', paymentMethod: 'cash', recents: [] }, version: 0 }),
  ];
  const wide = async (h, path) => {
    const over = await h.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 1) problems.push(`arte: ${path} se desborda ${over}px a lo ancho`);
  };

  // Bienvenida sin sesión: normal, chica y oscura; y la del conductor
  for (const [tag, opts] of [['claro', {}], ['chico', { viewport: { width: 320, height: 568 } }], ['oscuro', { scheme: 'dark' }]]) {
    const h = await open(opts);
    try {
      await h.page.goto(`${BASE}/welcome`);
      await h.wait('Bienvenido', 40000);
      await h.page.waitForTimeout(2500);
      await wide(h, `/welcome ${tag}`);
      await h.shot(`arte-1-bienvenida-${tag}`, 0);
      if (tag === 'claro') {
        await h.page.goto(`${BASE}/driver/auth/phone`);
        await h.wait('Tu celular, tu cuenta', 30000);
        await h.shot('arte-2-ingreso-conductor', 1500);
      }
    } catch (e) { problems.push(`arte bienvenida ${tag}: ${e.message.split('\n')[0]}`); await h.shot(`arte-error-${tag}`, 100).catch(() => {}); }
    await h.browser.close();
  }

  // Historial vacío y con error de conexión (se corta /v1/rides)
  for (const [tag, scheme, offline] of [['vacio', 'light', false], ['vacio-oscuro', 'dark', false], ['sin-conexion', 'light', true]]) {
    const h = await open({ scheme });
    try {
      await h.context.addInitScript(seedScript, seedArgs);
      if (offline) await h.context.route('**/v1/rides?*', (route) => route.abort());
      if (offline) await h.context.route('**/v1/rides', (route) => route.abort());
      await h.page.goto(`${BASE}/activity`);
      await h.wait(offline ? 'No pudimos cargar tus viajes' : 'Todavía no viajaste', 40000);
      await h.shot(`arte-3-historial-${tag}`, 1200);
    } catch (e) { problems.push(`arte historial ${tag}: ${e.message.split('\n')[0]}`); await h.shot(`arte-error-historial-${tag}`, 100).catch(() => {}); }
    await h.browser.close();
  }

  // Sin ubicación: "¿Desde dónde salís?"
  const nog = await open({ geo: false });
  try {
    await nog.context.addInitScript(seedScript, seedArgs);
    await nog.page.goto(`${BASE}/home`);
    await nog.wait('¿A dónde vamos?', 40000);
    await nog.page.waitForTimeout(2500);
    await nog.shot('arte-4-inicio-sin-ubicacion', 0);
    await nog.tap(nog.page.getByTestId('home-search'));
    await nog.page.getByTestId('search-input').fill('terminal');
    await nog.wait('Terminal de Ómnibus de Oberá', 20000);
    await nog.tap(nog.page.getByText('Terminal de Ómnibus de Oberá'));
    await nog.wait('¿Desde dónde salís?', 30000);
    await nog.shot('arte-5-desde-donde-salis', 1200);
  } catch (e) { problems.push(`arte sin ubicación: ${e.message.split('\n')[0]}`); await nog.shot('arte-error-ubicacion', 100).catch(() => {}); }
  await nog.browser.close();

  const status = (await fetch(`${API}/v1/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })).status;
  log('limpieza arte: pasajero', status);
}

/** Errores nuevos de la API en la interfaz: GPS vencido al llegar, borrar cuenta en viaje y chat cerrado. */
async function phaseApiErrors() {
  const n = Math.floor(Math.random() * 10);
  const driverPhone = `110000005${n}`;
  const riderPhone = `11 0000 007${n}`;
  const h = await open();
  const { page } = h;
  page.on('dialog', (d) => d.accept());
  let tick = 0;
  let gps;
  const startGps = () => {
    clearInterval(gps);
    gps = setInterval(() => h.context.setGeolocation({ latitude: PLAZA.lat + (tick++ % 2) * 0.00001, longitude: PLAZA.lng }).catch(() => {}), 4000);
  };
  startGps();
  let riderToken, driverToken, ride;
  try {
    const otp = await call('POST', '/v1/auth/otp/start', { phone: riderPhone });
    riderToken = (await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode })).token;
    const user = (await call('PATCH', '/v1/me', { firstName: 'Errores' }, riderToken)).user;

    await toDriverWelcome(h);
    await h.tap(page.getByText('Manejá con MOVI'));
    await h.wait('Tu celular, tu cuenta');
    await driverSignup(h, driverPhone, 'Borde', 'Errores');
    driverToken = (await h.store('movi-conductor.session'))?.token;
    await h.tap(page.getByText('Conectarme'));
    await h.wait('Desconectarme', 25000);

    const quote = await call('POST', '/v1/quotes', { origin: PLAZA, destination: TERMINAL }, riderToken);
    ride = (await call('POST', '/v1/rides', { quoteId: quote.id, rideType: 'auto', paymentMethod: 'cash' }, riderToken)).ride;
    await page.getByLabel(/Aceptar pedido/).filter({ visible: true }).first().waitFor({ timeout: 40000 });
    await h.tap(page.getByLabel(/Aceptar pedido/));
    await h.wait('Llegué', 25000);

    // 1) "Llegué" con la ubicación vencida: la API pide actualizarla (45 s) y la app muestra el motivo
    clearInterval(gps);
    // La app web sigue mandando la ubicación sola: se cortan los envíos para que la del servidor venza (45 s).
    await h.context.route('**/v1/driver/location', (route) => route.abort());
    await page.waitForTimeout(52000);
    await h.tap(page.getByText('Llegué'));
    await h.wait('Actualizá tu ubicación antes de marcar que llegaste.', 15000);
    h.check(true, '"Llegué" con la ubicación vencida muestra el motivo (gps_required)');
    await h.shot('errores-1-gps-vencido', 300);
    await h.context.unroute('**/v1/driver/location');
    startGps();
    await page.waitForTimeout(9000);
    await h.tap(page.getByText('Llegué'));
    await h.wait('Ingresar PIN', 25000);
    h.check(true, 'con la ubicación al día, "Llegué" funciona');

    // Viaje en curso para las dos pruebas siguientes
    const pin = (await call('GET', `/v1/rides/${ride.id}`, undefined, riderToken)).ride.pin;
    await h.tap(page.getByText('Ingresar PIN'));
    await h.wait('Confirmá el PIN');
    await page.getByLabel('PIN del pasajero').fill(pin);
    await h.tap(page.getByText('Iniciar viaje'));
    await page.waitForURL(/\/driver\/home/, { timeout: 20000 });
    await h.wait('Finalizar viaje', 25000);

    // 2) El pasajero intenta eliminar la cuenta con el viaje en curso
    const rider = await open();
    try {
      await rider.context.addInitScript(([session, prefs]) => {
        if (localStorage.getItem('seeded')) return;
        localStorage.setItem('seeded', '1');
        localStorage.setItem('movi.session', session);
        localStorage.setItem('movi.prefs', prefs);
      }, [
        JSON.stringify({ state: { token: riderToken, user }, version: 0 }),
        JSON.stringify({ state: { seenWelcome: true, askedLocation: true, appearance: 'system', paymentMethod: 'cash', recents: [] }, version: 0 }),
      ]);
      rider.page.on('dialog', (d) => d.accept());
      await rider.page.goto(`${BASE}/account`);
      await rider.wait('Conductores', 40000);
      await rider.tap(rider.page.getByText('Eliminar cuenta'));
      await rider.wait('Terminá el viaje antes de eliminar tu cuenta.', 15000);
      h.check(true, 'eliminar la cuenta con un viaje en curso muestra el motivo (ride_in_progress)');
      await rider.shot('errores-2-borrar-con-viaje', 300);
      const me = await fetch(`${API}/v1/me`, { headers: { Authorization: `Bearer ${riderToken}` } });
      h.check(me.status === 200, `la cuenta del pasajero sigue existiendo (${me.status})`);

      // 3) Terminar el viaje: el chat se cierra y la app deja de consultarlo
      await h.tap(page.getByText('Finalizar viaje'));
      await h.tap(page.getByText('Confirmar finalización'));
      await h.wait('Ya cobré', 25000);
      let requests = 0;
      rider.page.on('request', (r) => { if (r.url().includes('/messages')) requests += 1; });
      await rider.page.goto(`${BASE}/chat?rideId=${ride.id}`);
      await rider.page.waitForTimeout(9000);
      h.check(requests <= 2, `chat cerrado: la app no insiste (${requests} consultas en 9 s; sin el arreglo serían ~4)`);
      await rider.shot('errores-3-chat-cerrado', 300);
    } finally {
      await rider.browser.close();
    }
  } catch (e) {
    problems.push(`api-errors: ${e.message.split('\n')[0]}`);
    await h.shot('error-api-errors', 100).catch(() => {});
  }
  clearInterval(gps);
  await h.browser.close();
  const del = async (path, token) => (token ? (await fetch(`${API}${path}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })).status : 'sin token');
  if (ride && riderToken) await call('POST', `/v1/rides/${ride.id}/cancel`, { reason: 'Prueba' }, riderToken).catch(() => {});
  log('limpieza api-errors: conductor', await del('/v1/driver/me', driverToken).catch((e) => e.message), '| pasajero', await del('/v1/me', riderToken).catch((e) => e.message));
}

/** Auditoría de accesibilidad sobre el árbol de la vista web (los roles y nombres de React Native Web). */
async function phaseA11y() {
  const phone = `11 0000 008${Math.floor(Math.random() * 8)}`;
  const otp = await call('POST', '/v1/auth/otp/start', { phone });
  const riderToken = (await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode })).token;
  const user = (await call('PATCH', '/v1/me', { firstName: 'Accesible' }, riderToken)).user;
  const driverToken = (await call('POST', '/v1/driver/auth/from-passenger', {}, riderToken)).token;
  await call('PUT', '/v1/driver/profile', { firstName: 'Accesible', lastName: 'Prueba', rideType: 'auto', vehicle: { make: 'Fiat', model: 'Cronos', color: 'Gris', colorHex: '#9CA3AF', plate: 'AC456DE' } }, driverToken);
  const me = await call('GET', '/v1/driver/me', undefined, driverToken);
  const sessions = [
    JSON.stringify({ state: { token: riderToken, user }, version: 0 }),
    JSON.stringify({ state: { token: driverToken, account: me.account, driver: me.driver }, version: 0 }),
  ];
  const prefs = (mode) => JSON.stringify({ state: { seenWelcome: true, askedLocation: true, appearance: 'light', paymentMethod: 'cash', recents: [], mode }, version: 0 });
  const seedScript = ([r, d, pf]) => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('movi.session', r);
    localStorage.setItem('movi-conductor.session', d);
    localStorage.setItem('movi.prefs', pf);
  };
  const seedArgs = (mode) => [sessions[0], sessions[1], prefs(mode)];

  const audit = (page) => page.evaluate(() => {
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[aria-hidden="true"]');
    };
    const nameOf = (el) => {
      const label = el.getAttribute('aria-label');
      if (label && label.trim()) return label.trim();
      const by = el.getAttribute('aria-labelledby');
      if (by) {
        const text = by.split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim();
        if (text) return text;
      }
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        const lab = el.id ? document.querySelector('label[for="' + el.id + '"]') : null;
        if (lab && lab.textContent && lab.textContent.trim()) return lab.textContent.trim();
        if (el.getAttribute('placeholder')) return el.getAttribute('placeholder');
      }
      const text = (el.innerText || el.textContent || '').trim();
      if (text) return text;
      return (el.getAttribute('title') || '').trim();
    };
    const selector = '[role="button"],[role="link"],[role="switch"],[role="checkbox"],[role="radio"],[role="tab"],[role="menuitem"],button,a[href],input,textarea,select,[tabindex="0"]';
    const items = [...document.querySelectorAll(selector)].filter(visible);
    const nameless = [];
    const small = [];
    for (const el of items) {
      const r = el.getBoundingClientRect();
      const name = nameOf(el);
      const role = el.getAttribute('role');
      const desc = el.tagName.toLowerCase() + (role ? '[' + role + ']' : '') + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' en ' + Math.round(r.left) + ',' + Math.round(r.top);
      if (!name) nameless.push(desc);
      const inlineLink = role === 'link' && getComputedStyle(el).display === 'inline';
      if ((r.width < 44 || r.height < 44) && !inlineLink) small.push(desc + ' "' + name.slice(0, 32) + '"');
    }
    const headings = [...document.querySelectorAll('[role="heading"],h1,h2,h3,h4,h5,h6')].filter(visible).map((h) => (h.textContent || '').trim().slice(0, 40));
    const images = [...document.querySelectorAll('img,[role="img"]')]
      .filter(visible)
      .filter((i) => i.getAttribute('alt') === null && !i.getAttribute('aria-label'))
      .map((i) => i.tagName.toLowerCase() + ' ' + Math.round(i.getBoundingClientRect().width) + 'x' + Math.round(i.getBoundingClientRect().height));
    return { interactive: items.length, nameless, small, headings, images };
  });

  const report = [];
  const visit = async (h, path, name, ready, settle = 1800) => {
    await h.page.goto(`${BASE}${path}`);
    if (ready) await h.wait(ready, 40000).catch(() => problems.push(`a11y: no apareció "${ready}" en ${path}`));
    await h.page.waitForTimeout(settle);
    const result = await audit(h.page);
    report.push({ pantalla: name, ruta: path, ...result });
    log(`${name}: ${result.interactive} controles, ${result.nameless.length} sin nombre, ${result.small.length} menores a 44 px, ${result.headings.length} títulos, ${result.images.length} imágenes sin descripción`);
    return result;
  };

  const guest = await open();
  try {
    await visit(guest, '/welcome', 'Bienvenida', 'Bienvenido', 2500);
    await visit(guest, '/auth/phone', 'Celular', '¿Cuál es tu celular?');
    await visit(guest, '/driver/auth/phone', 'Ingreso del conductor', 'Tu celular, tu cuenta');
  } catch (e) { problems.push(`a11y invitado: ${e.message.split('\n')[0]}`); }
  await guest.browser.close();

  const rider = await open();
  try {
    await rider.context.addInitScript(seedScript, seedArgs('rider'));
    await visit(rider, '/home', 'Inicio del pasajero', '¿A dónde vamos?', 3000);
    await visit(rider, '/account', 'Cuenta del pasajero', 'Conductores');
    await visit(rider, '/account/profile', 'Datos personales');
    await visit(rider, '/payment', 'Forma de pago');
    await visit(rider, '/activity', 'Actividad del pasajero');
    await visit(rider, '/safety', 'Centro de seguridad');
  } catch (e) { problems.push(`a11y pasajero: ${e.message.split('\n')[0]}`); }
  await rider.browser.close();

  const drv = await open();
  let tick = 0;
  const gps = setInterval(() => drv.context.setGeolocation({ latitude: PLAZA.lat + (tick++ % 2) * 0.00001, longitude: PLAZA.lng }).catch(() => {}), 4000);
  let ride;
  try {
    await drv.context.addInitScript(seedScript, seedArgs('driver'));
    await visit(drv, '/driver/home', 'Inicio del conductor (desconectado)', 'Conectarme', 3000);
    await drv.tap(drv.page.getByText('Conectarme'));
    await drv.wait('Desconectarme', 25000);
    await drv.page.waitForTimeout(1500);
    report.push({ pantalla: 'Inicio del conductor (en línea)', ruta: '/driver/home', ...(await audit(drv.page)) });
    const quote = await call('POST', '/v1/quotes', { origin: PLAZA, destination: TERMINAL }, riderToken);
    ride = (await call('POST', '/v1/rides', { quoteId: quote.id, rideType: 'auto', paymentMethod: 'cash' }, riderToken)).ride;
    await drv.page.getByLabel(/Aceptar pedido/).filter({ visible: true }).first().waitFor({ timeout: 40000 });
    await drv.page.waitForTimeout(1200);
    const offer = await audit(drv.page);
    report.push({ pantalla: 'Oferta de viaje', ruta: '/driver/home', ...offer });
    log(`Oferta de viaje: ${offer.interactive} controles, ${offer.nameless.length} sin nombre, ${offer.small.length} menores a 44 px`);
    await drv.tap(drv.page.getByText('Rechazar'));
    await drv.page.getByLabel(/Aceptar pedido/).first().waitFor({ state: 'hidden', timeout: 15000 });
    await visit(drv, '/driver/account', 'Cuenta del conductor', 'Pedir viajes como pasajero');
    await visit(drv, '/driver/earnings', 'Actividad del conductor', 'Tu actividad');
    await visit(drv, '/driver/help', 'Ayuda y privacidad');
  } catch (e) { problems.push(`a11y conductor: ${e.message.split('\n')[0]}`); }
  clearInterval(gps);
  await drv.browser.close();
  if (ride) await call('POST', `/v1/rides/${ride.id}/cancel`, { reason: 'Prueba' }, riderToken).catch(() => {});

  writeFileSync(join(OUT, 'a11y.json'), JSON.stringify(report, null, 2));
  const total = (k) => report.reduce((n, r) => n + r[k].length, 0);
  log(`TOTAL: ${report.length} pantallas, ${total('nameless')} controles sin nombre, ${total('small')} zonas menores a 44 px, ${total('images')} imágenes sin descripción, ${report.filter((r) => !r.headings.length).length} pantallas sin título`);
  const del = async (path, token) => (await fetch(`${API}${path}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })).status;
  log('limpieza a11y: conductor', await del('/v1/driver/me', driverToken).catch((e) => e.message), '| pasajero', await del('/v1/me', riderToken).catch((e) => e.message));
}

/** El aviso de modo demostración aparece solo con la marca `demo` de la cuenta. */
async function phaseDemoNotice() {
  const phone = `11 0000 008${Math.floor(Math.random() * 8)}`;
  const otp = await call('POST', '/v1/auth/otp/start', { phone });
  const riderToken = (await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode })).token;
  await call('PATCH', '/v1/me', { firstName: 'Demo' }, riderToken);
  const driverToken = (await call('POST', '/v1/driver/auth/from-passenger', {}, riderToken)).token;
  await call('PUT', '/v1/driver/profile', { firstName: 'Demo', lastName: 'Aviso', rideType: 'auto', vehicle: { make: 'Fiat', model: 'Cronos', color: 'Gris', colorHex: '#9CA3AF', plate: 'AC456DE' } }, driverToken);
  const me = await call('GET', '/v1/driver/me', undefined, driverToken);
  const notice = 'DEMO · pedido y ubicación simulados';
  for (const marked of [false, true]) {
    const h = await open();
    try {
      const account = marked ? { ...me.account, demo: true } : me.account;
      // La app vuelve a pedir la cuenta a la API y reemplaza la sesión guardada: se simula también esa respuesta.
      await h.context.route('**/v1/driver/me', async (route) => {
        const res = await route.fetch();
        const body = await res.json();
        await route.fulfill({ response: res, json: marked ? { ...body, account: { ...body.account, demo: true } } : body });
      });
      await h.context.addInitScript(([session, prefs]) => {
        if (localStorage.getItem('seeded')) return;
        localStorage.setItem('seeded', '1');
        localStorage.setItem('movi-conductor.session', session);
        localStorage.setItem('movi.prefs', prefs);
      }, [
        JSON.stringify({ state: { token: driverToken, account, driver: me.driver }, version: 0 }),
        JSON.stringify({ state: { seenWelcome: true, askedLocation: true, appearance: 'light', paymentMethod: 'cash', recents: [], mode: 'driver' }, version: 0 }),
      ]);
      await h.page.goto(`${BASE}/driver/home`);
      await h.wait('Conectarme', 40000);
      await h.page.waitForTimeout(1500);
      const shown = (await h.page.getByText(notice).filter({ visible: true }).count()) > 0;
      h.check(shown === marked, marked ? 'con la marca demo, el aviso se muestra' : 'sin la marca demo, el aviso no aparece');
      if (marked) await h.shot('demo-aviso-conductor', 300);
    } catch (e) {
      problems.push(`demo-aviso (${marked ? 'con' : 'sin'} marca): ${e.message.split('\n')[0]}`);
    }
    await h.browser.close();
  }
  const del = async (path, token) => (await fetch(`${API}${path}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })).status;
  log('limpieza demo-aviso: conductor', await del('/v1/driver/me', driverToken).catch((e) => e.message), '| pasajero', await del('/v1/me', riderToken).catch((e) => e.message));
}

/** Bienvenida de la app: registro con los dos caminos, inicio de sesión y vista sin cuenta (sin API ni cuentas). */
async function phaseWelcome() {
  const h = await open();
  const stored = (key) => h.page.evaluate((k) => JSON.parse(localStorage.getItem('movi.prefs')).state[k], key);
  try {
    await h.page.goto(`${BASE}/welcome`);
    await h.wait('Bienvenido', 40000);
    for (const label of ['Quiero viajar', 'Quiero manejar', 'Iniciar sesión', 'Ver precios sin cuenta']) {
      h.check((await h.page.getByText(label, { exact: true }).count()) > 0, `la bienvenida ofrece "${label}"`);
    }
    await h.shot('welcome-1-inicio', 800);

    // Pasajero: registro y volver
    await h.tap(h.page.getByTestId('welcome-rider'));
    await h.wait('¿Cuál es tu celular?');
    h.check(h.path() === '/auth/phone', `"Quiero viajar" abre el celular del pasajero (${h.path()})`);
    await h.tap(h.page.getByLabel('Volver'));
    await h.wait('Bienvenido');
    h.check(h.path() === '/welcome', `"Volver" regresa a la bienvenida (${h.path()})`);

    // Iniciar sesión: pregunta con qué modo
    await h.tap(h.page.getByTestId('welcome-login'));
    await h.wait('¿Con qué cuenta querés entrar?');
    await h.shot('welcome-2-iniciar-sesion', 500);
    await h.tap(h.page.getByTestId('welcome-back'));
    await h.wait('Bienvenido');
    await h.tap(h.page.getByTestId('welcome-login'));
    await h.wait('¿Con qué cuenta querés entrar?');
    await h.tap(h.page.getByTestId('welcome-login-rider'));
    await h.wait('¿Cuál es tu celular?');
    h.check(h.path() === '/auth/phone', `"Entrar como pasajero" abre el celular del pasajero (${h.path()})`);
    await h.tap(h.page.getByLabel('Volver'));
    // Al volver se recuerda que se estaba eligiendo con qué cuenta entrar
    await h.wait('¿Con qué cuenta querés entrar?');
    await h.tap(h.page.getByTestId('welcome-back'));
    await h.wait('Bienvenido');

    // Conductor: registro y volver (no hay sesión de conductor: el modo vuelve a pasajero)
    await h.tap(h.page.getByTestId('welcome-driver'));
    await h.wait('Tu celular, tu cuenta');
    h.check(h.path() === '/driver/auth/phone', `"Quiero manejar" abre el ingreso del conductor (${h.path()})`);
    h.check((await stored('mode')) === 'driver', 'modo guardado = driver mientras ingresa');
    await h.tap(h.page.getByLabel('Volver'));
    await h.wait('Bienvenido');
    h.check(h.path() === '/welcome', `desde el ingreso del conductor, "Volver" regresa a la bienvenida (${h.path()})`);
    h.check((await stored('mode')) === 'rider', 'modo guardado = rider al volver');

    // Iniciar sesión como conductor
    await h.tap(h.page.getByTestId('welcome-login'));
    await h.tap(h.page.getByTestId('welcome-login-driver'));
    await h.wait('Tu celular, tu cuenta');
    h.check(h.path() === '/driver/auth/phone', `"Entrar como conductor" abre el ingreso del conductor (${h.path()})`);
    await h.tap(h.page.getByLabel('Volver'));
    await h.wait('Bienvenido');

    // Dejar el registro a medias no da la bienvenida por vista
    h.check((await stored('seenWelcome')) === false, 'sin registrarse ni mirar precios, la bienvenida no se da por vista');

    // Ver precios sin cuenta
    await h.tap(h.page.getByTestId('welcome-guest'));
    await h.wait('Activá tu ubicación');
    h.check(h.path() === '/permissions', `"Ver precios sin cuenta" sigue a la ubicación (${h.path()})`);
    h.check((await stored('seenWelcome')) === true, 'la bienvenida se da por vista al mirar precios');
  } catch (e) {
    problems.push(`welcome: ${e.message.split('\n')[0]}`);
    await h.shot('welcome-error', 100).catch(() => {});
  }
  await h.browser.close();
}

/**
 * Reportar un problema desde la app del pasajero: desde el detalle de un viaje, elegir qué pasó, contarlo y enviarlo; el
 * incidente llega a la cola de operación. Pide una sesión de operador de solo lectura de ensayo en OPS_TOKEN_FILE
 * (por defecto .claude/api-snapshot/api/.env.ops-viewer.local, creada con prepare-operator). Cuenta sintética 11 0000 0080-0087.
 */
async function phaseReport() {
  const tokenFile = process.env.OPS_TOKEN_FILE ?? join(dirname(fileURLToPath(import.meta.url)), '..', '.claude', 'api-snapshot', 'api', '.env.ops-viewer.local');
  const opsToken = readFileSync(tokenFile, 'utf8').match(/OPERATION_TOKEN=(.+)/)?.[1]?.trim();
  if (!opsToken) throw new Error(`No hay sesión de operador de ensayo en ${tokenFile}.`);
  const h = await open();
  const { page } = h;
  let riderToken = null;
  try {
    const phone = `11 0000 008${Math.floor(Math.random() * 8)}`;
    const otp = await call('POST', '/v1/auth/otp/start', { phone });
    riderToken = (await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode })).token;
    const user = (await call('PATCH', '/v1/me', { firstName: 'Reporte' }, riderToken)).user;
    const quote = await call('POST', '/v1/quotes', { origin: { lat: -27.4862, lng: -55.1196, title: 'Plaza San Martín', address: null }, destination: { lat: -27.48, lng: -55.115, title: 'Terminal', address: null } }, riderToken);
    const rideId = (await call('POST', '/v1/rides', { quoteId: quote.id, rideType: 'auto', paymentMethod: 'cash' }, riderToken)).ride.id;
    await call('POST', `/v1/rides/${rideId}/cancel`, { reason: 'Prueba de la interfaz' }, riderToken);
    await h.context.addInitScript(([session, prefs]) => {
      if (localStorage.getItem('seeded')) return;
      localStorage.setItem('seeded', '1');
      localStorage.setItem('movi.session', session);
      localStorage.setItem('movi.prefs', prefs);
    }, [
      JSON.stringify({ state: { token: riderToken, user }, version: 0 }),
      JSON.stringify({ state: { seenWelcome: true, askedLocation: true, appearance: 'system', paymentMethod: 'cash', recents: [] }, version: 0 }),
    ]);
    await page.goto(`${BASE}/activity/${rideId}`);
    await h.wait('Reportar un problema', 40000);
    await h.shot('report-1-detalle-del-viaje', 500);
    await h.tap(page.getByText('Reportar un problema').first());
    await h.wait('Contanos qué pasó con este viaje.', 15000);
    const send = page.getByRole('button', { name: 'Enviar reporte' });
    h.check((await send.getAttribute('aria-disabled')) === 'true' || (await send.isDisabled()), 'sin elegir qué pasó no se puede enviar');
    await h.shot('report-2-formulario', 500);
    await h.tap(page.getByRole('radio', { name: /Seguridad/ }));
    h.check((await page.getByText(/llamá al 911/).count()) > 0, 'si es de seguridad, avisa que ante un peligro se llama al 911');
    await page.getByLabel('Contanos qué pasó (opcional)').fill('corto');
    h.check((await page.getByText('Escribí al menos 10 letras o dejalo vacío.').count()) > 0, 'un texto muy corto avisa en lugar de enviarse');
    await page.getByLabel('Contanos qué pasó (opcional)').fill('Prueba de la interfaz: el conductor manejó rápido.');
    await h.shot('report-3-seguridad', 500);
    await h.tap(send);
    await h.wait('Reporte enviado', 15000);
    h.check(h.path().startsWith('/activity/'), `al enviar vuelve al detalle del viaje (${h.path()})`);
    await h.shot('report-4-enviado', 600);
    const queue = await call('GET', '/v1/ops/incidents?status=open&limit=100', undefined, opsToken);
    const mine = (queue.items ?? []).find((i) => i.ride_id === rideId);
    h.check(Boolean(mine) && mine.type === 'safety' && mine.reporter_mode === 'rider' && mine.severity === 'high', `el incidente llega a operación (tipo ${mine?.type}, reportó ${mine?.reporter_mode}, gravedad ${mine?.severity})`);
    const [one] = [mine].filter(Boolean);
    if (one) {
      const notes = await call('GET', `/v1/ops/incidents/${one.id}/notes`, undefined, opsToken);
      h.check((notes.items ?? []).some((n) => n.body.includes('el conductor manejó rápido')), 'la nota del pasajero queda como primera nota interna');
    }
    await page.goto(`${BASE}/activity/${rideId}`);
    await h.wait('Reportar un problema', 20000);
    h.check(true, 'se puede volver a reportar el mismo viaje (hasta el límite por viaje)');
  } catch (e) {
    problems.push(`report: ${e.message.split('\n')[0]}`);
    await h.shot('report-error', 100).catch(() => {});
  }
  if (riderToken) log('limpieza report: pasajero', (await fetch(`${API}/v1/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${riderToken}` } }).catch(() => ({ status: 'error' }))).status);
  await h.browser.close();
}

/**
 * Bloquear usuarios (R-054) en los dos modos: el pasajero bloquea al conductor desde el detalle de un viaje y lo desbloquea
 * desde Tu cuenta; el conductor bloquea al pasajero desde el detalle de un viaje y lo desbloquea desde su cuenta. Además se
 * comprueba el efecto de punta a punta: con el bloqueo puesto el conductor conectado NO recibe el pedido de esa persona y al
 * desbloquear sí. El viaje con conductor se arma por API (el conductor se conecta y acepta, el pasajero cancela).
 * Cuentas sintéticas 11 0000 0080-0087 al azar, eliminadas al final por API.
 */
async function phaseBlock() {
  const pick = Math.floor(Math.random() * 8);
  const phones = [`11 0000 008${pick}`, `11 0000 008${(pick + 1) % 8}`];
  const tokens = { rider: null, driverAsRider: null, driver: null };
  const del = async (path, token) => (await fetch(`${API}${path}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ status: 'error' }))).status;
  const login = async (phone, firstName) => {
    const otp = await call('POST', '/v1/auth/otp/start', { phone });
    const token = (await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode })).token;
    const user = (await call('PATCH', '/v1/me', { firstName }, token)).user;
    return { token, user };
  };
  try {
  const rider = await login(phones[0], 'Bloqueo');
  tokens.rider = rider.token;
  const asRider = await login(phones[1], 'Chofer');
  tokens.driverAsRider = asRider.token;
  tokens.driver = (await call('POST', '/v1/driver/auth/from-passenger', {}, asRider.token)).token;
  await call('PUT', '/v1/driver/profile', { firstName: 'Chofer', lastName: 'Bloqueable', rideType: 'auto', vehicle: { make: 'Fiat', model: 'Cronos', color: 'Gris', colorHex: '#9CA3AF', plate: 'AC456DE' } }, tokens.driver);
  const me = await call('GET', '/v1/driver/me', undefined, tokens.driver);
  const fix = { lat: PLAZA.lat, lng: PLAZA.lng, heading: null, speed: null, accuracy: 10 };
  await call('POST', '/v1/driver/online', fix, tokens.driver);
  const requestRide = async () => {
    const quote = await call('POST', '/v1/quotes', { origin: PLAZA, destination: TERMINAL }, tokens.rider);
    return (await call('POST', '/v1/rides', { quoteId: quote.id, rideType: 'auto', paymentMethod: 'cash' }, tokens.rider)).ride.id;
  };
  const cancel = (id) => call('POST', `/v1/rides/${id}/cancel`, { reason: 'Prueba de la interfaz' }, tokens.rider).catch(() => {});
  /** ¿Le llega una oferta al conductor conectado? Mantiene fresca su ubicación mientras mira. */
  const sees = async (seconds) => {
    for (let i = 0; i < Math.ceil(seconds / 1.5); i++) {
      const st = await call('POST', '/v1/driver/location', fix, tokens.driver);
      if (st.state?.offer) return true;
      await new Promise((r) => setTimeout(r, 1500));
    }
    return false;
  };

  // Viaje con conductor: se pide, el conductor acepta y el pasajero cancela (el viaje queda con su conductor).
  const rideId = await requestRide();
  let offered = await sees(30);
  if (!offered) throw new Error('block: el conductor conectado no recibió el pedido de preparación');
  await call('POST', `/v1/driver/offers/${rideId}/accept`, undefined, tokens.driver);
  await cancel(rideId);

  const seed = async (h, session, key, mode) => {
    await h.context.addInitScript(([s, k, prefs]) => {
      if (localStorage.getItem('seeded')) return;
      localStorage.setItem('seeded', '1');
      localStorage.setItem(k, s);
      localStorage.setItem('movi.prefs', prefs);
    }, [
      JSON.stringify({ state: session, version: 0 }), key,
      JSON.stringify({ state: { seenWelcome: true, askedLocation: true, appearance: 'system', paymentMethod: 'cash', recents: [], ...(mode ? { mode } : {}) }, version: 0 }),
    ]);
  };

  // A. Pasajero
  {
    const h = await open();
    const { page } = h;
    page.on('dialog', (d) => d.accept()); // confirmAction usa window.confirm en la vista web
    try {
      await seed(h, { token: tokens.rider, user: rider.user }, 'movi.session');
      await page.goto(`${BASE}/activity/${rideId}`);
      await h.wait('Bloquear a Chofer', 40000);
      await h.shot('block-1-detalle-del-viaje', 500);
      await h.tap(page.getByText('Bloquear a Chofer'));
      await h.wait('¿Bloquear a Chofer?', 15000);
      h.check((await page.getByText('No se entera de que lo bloqueaste.').count()) > 0, 'explica que la otra persona no se entera');
      await h.shot('block-2-confirmar', 500);
      await h.tap(page.getByRole('button', { name: 'Bloquear a Chofer' }));
      await h.wait('Conductor bloqueado', 15000);
      h.check(h.path().startsWith('/activity/'), `al confirmar vuelve al detalle del viaje (${h.path()})`);
      await h.shot('block-3-bloqueado', 300);
      const mine = await call('GET', '/v1/blocks', undefined, tokens.rider);
      h.check(mine.blocks.length === 1 && mine.blocks[0].driver.firstName === 'Chofer', `el bloqueo queda en el servidor (${mine.blocks.length})`);

      // Efecto: con el bloqueo puesto, el conductor conectado no recibe el pedido de esta persona
      const blockedRide = await requestRide();
      h.check(!(await sees(9)), 'bloqueado: el conductor conectado no recibe el pedido de quien lo bloqueó');
      await cancel(blockedRide);

      await page.goto(`${BASE}/account`);
      await h.wait('Personas bloqueadas', 30000);
      await h.tap(page.getByText('Personas bloqueadas'));
      await h.wait('Conductores que no querés volver a ver.', 15000);
      await h.wait('Fiat Cronos', 15000);
      h.check((await page.getByText('AC 456 DE').count()) > 0, 'la lista muestra la patente completa para reconocer al conductor');
      await h.shot('block-4-lista', 500);
      await h.tap(page.getByRole('button', { name: 'Desbloquear' }));
      await h.wait('No bloqueaste a nadie.', 15000);
      const none = await call('GET', '/v1/blocks', undefined, tokens.rider);
      h.check(none.blocks.length === 0, 'desbloquear lo quita del servidor');
      await h.shot('block-5-lista-vacia', 400);

      // Efecto inverso: desbloqueado, el conductor vuelve a recibir el pedido
      const freeRide = await requestRide();
      h.check(await sees(30), 'desbloqueado: el conductor vuelve a recibir el pedido');
      await cancel(freeRide);
    } catch (e) {
      problems.push(`block pasajero: ${e.message.split('\n')[0]}`);
      await h.shot('block-error-pasajero', 100).catch(() => {});
    }
    await h.browser.close();
  }

  // B. Conductor
  {
    const h = await open();
    const { page } = h;
    page.on('dialog', (d) => d.accept());
    try {
      await seed(h, { token: tokens.driver, account: me.account, driver: me.driver }, 'movi-conductor.session', 'driver');
      await page.goto(`${BASE}/driver/history/${rideId}`);
      await h.wait('Bloquear a Bloqueo', 40000);
      await h.shot('block-6-conductor-detalle', 500);
      await h.tap(page.getByRole('button', { name: 'Bloquear a Bloqueo' }));
      await h.wait('¿Bloquear a Bloqueo?', 15000);
      h.check((await page.getByText('Podés deshacerlo cuando quieras desde Tu cuenta, en Pasajeros bloqueados.').count()) > 0, 'explica dónde se deshace el bloqueo');
      await h.shot('block-7-conductor-confirmar', 500);
      await h.tap(page.getByRole('button', { name: 'Bloquear a Bloqueo' }));
      await h.wait('Pasajero bloqueado', 15000);
      const mine = await call('GET', '/v1/driver/blocks', undefined, tokens.driver);
      h.check(mine.blocks.length === 1 && mine.blocks[0].rider.firstName === 'Bloqueo', `el bloqueo del conductor queda en el servidor (${mine.blocks.length})`);

      const blockedRide = await requestRide();
      h.check(!(await sees(9)), 'bloqueado por el conductor: no le llega el pedido de ese pasajero');
      await cancel(blockedRide);

      await page.goto(`${BASE}/driver/account/blocked`);
      await h.wait('Personas que no querés volver a llevar.', 30000);
      await h.shot('block-8-conductor-lista', 500);
      await h.tap(page.getByRole('button', { name: 'Desbloquear' }));
      await h.wait('No bloqueaste a nadie.', 15000);
      const none = await call('GET', '/v1/driver/blocks', undefined, tokens.driver);
      h.check(none.blocks.length === 0, 'el conductor desbloquea y se quita del servidor');
    } catch (e) {
      problems.push(`block conductor: ${e.message.split('\n')[0]}`);
      await h.shot('block-error-conductor', 100).catch(() => {});
    }
    await h.browser.close();
  }

  } finally {
  log('limpieza block: conductor', await del('/v1/driver/me', tokens.driver), '| pasajeros', await del('/v1/me', tokens.rider), await del('/v1/me', tokens.driverAsRider));
  }
}

/**
 * Mala conexión, actualización obligatoria y sesión vencida (R-055), en la vista web contra la API local:
 *   A. la configuración pública exige una versión mayor: pantalla "Actualizá MOVI" que tapa la app y se va al corregirse;
 *   B. un 426 sin la configuración: la pantalla aparece igual, con el texto general;
 *   C. sin conexión: aviso arriba, y desaparece solo al volver; una consulta colgada NO lo enciende;
 *   D. sesión vencida del pasajero y del conductor: la app avisa, cierra la sesión y no deja la pantalla rota;
 *   E. pantalla chica y modo oscuro de la pantalla de actualización.
 * Las respuestas 426 y la configuración se simulan; la regla real de la API se prueba en api/scripts/test-app-version.ts.
 * Cuentas sintéticas 11 0000 0080-0087 al azar, eliminadas al final por API.
 */
async function phaseConnection() {
  const pick = Math.floor(Math.random() * 8);
  const phones = [`11 0000 008${pick}`, `11 0000 008${(pick + 1) % 8}`, `11 0000 008${(pick + 2) % 8}`];
  const tokens = { rider: null, driverAsRider: null, driver: null };
  const del = async (path, token) => (await fetch(`${API}${path}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ status: 'error' }))).status;
  const verify = async (phone) => {
    const otp = await call('POST', '/v1/auth/otp/start', { phone });
    return (await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode })).token;
  };
  const seed = async (h, session, key, mode) => {
    await h.context.addInitScript(([s, k, prefs]) => {
      if (localStorage.getItem('seeded')) return;
      localStorage.setItem('seeded', '1');
      localStorage.setItem(k, s);
      localStorage.setItem('movi.prefs', prefs);
    }, [
      JSON.stringify({ state: session, version: 0 }), key,
      JSON.stringify({ state: { seenWelcome: true, askedLocation: true, appearance: 'system', paymentMethod: 'cash', recents: [], ...(mode ? { mode } : {}) }, version: 0 }),
    ]);
  };
  const config = (json, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(json) });
  const banner = (page) => page.getByTestId('connection-banner');
  try {
    tokens.rider = await verify(phones[0]);
    const user = (await call('PATCH', '/v1/me', { firstName: 'Conexión' }, tokens.rider)).user;
    tokens.driverAsRider = await verify(phones[1]);
    await call('PATCH', '/v1/me', { firstName: 'Chofer' }, tokens.driverAsRider);
    tokens.driver = (await call('POST', '/v1/driver/auth/from-passenger', {}, tokens.driverAsRider)).token;
    await call('PUT', '/v1/driver/profile', { firstName: 'Chofer', lastName: 'Conexión', rideType: 'auto', vehicle: { make: 'Fiat', model: 'Cronos', color: 'Gris', colorHex: '#9CA3AF', plate: 'AC456DE' } }, tokens.driver);
    const me = await call('GET', '/v1/driver/me', undefined, tokens.driver);
    // Sesiones que ya no sirven (lo que pasa cuando una sesión vence o se revoca): se abren aparte y se cierran por API.
    const expiredRider = await verify(phones[2]);
    await call('DELETE', '/v1/me', undefined, expiredRider); // cuenta eliminada: su sesión deja de servir
    const expiredDriver = (await call('POST', '/v1/driver/auth/from-passenger', {}, tokens.driverAsRider)).token;
    await call('POST', '/v1/driver/auth/logout', {}, expiredDriver);
    const riderSession = { token: tokens.rider, user };

    // A. La configuración pública exige una versión mayor
    {
      const h = await open();
      const { page } = h;
      try {
        await h.context.route('**/v1/app/config', (route) => route.fulfill(config({ minVersion: '9.0.0', latestVersion: '9.0.0', storeUrl: 'https://apps.apple.com/ar/app/id1' })));
        await seed(h, riderSession, 'movi.session');
        await page.goto(`${BASE}/home`);
        await h.wait('Actualizá MOVI', 40000);
        h.check((await page.getByText(/Necesitás la 9\.0\.0/).count()) > 0, 'dice qué versión hace falta');
        h.check((await page.getByRole('button', { name: /Actualizar ahora/ }).count()) > 0, 'ofrece el botón para actualizar');
        const covers = await page.evaluate(() => { const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return Boolean(el?.closest('[data-testid="update-required"]')); });
        h.check(covers, 'la pantalla tapa la app: lo que está abajo no se puede tocar');
        await h.shot('conn-1-actualizar', 400);
        await h.tap(page.getByRole('button', { name: 'Ya actualicé' }));
        await page.waitForTimeout(1200);
        h.check((await page.getByText('Actualizá MOVI').filter({ visible: true }).count()) > 0, 'si la exigencia sigue, "Ya actualicé" no la saca');
        await h.context.unroute('**/v1/app/config');
        await h.context.route('**/v1/app/config', (route) => route.fulfill(config({ minVersion: null, latestVersion: null, storeUrl: null })));
        await h.tap(page.getByRole('button', { name: 'Ya actualicé' }));
        await page.getByText('Actualizá MOVI').first().waitFor({ state: 'hidden', timeout: 15000 });
        h.check(true, 'cuando la exigencia se quita, "Ya actualicé" devuelve la app');
      } catch (e) {
        problems.push(`connection A: ${e.message.split('\n')[0]}`);
        await h.shot('conn-error-A', 100).catch(() => {});
      }
      await h.browser.close();
    }

    // B. Un 426 sin la configuración
    {
      const h = await open();
      const { page } = h;
      try {
        await h.context.route('**/v1/app/config', (route) => route.fulfill(config({ error: { code: 'internal', message: 'x' } }, 500)));
        await h.context.route('**/v1/me', (route) => route.fulfill(config({ error: { code: 'upgrade_required', message: 'Hay una versión nueva de MOVI. Actualizá la app para seguir usándola.' } }, 426)));
        await seed(h, riderSession, 'movi.session');
        await page.goto(`${BASE}/home`);
        await h.wait('Actualizá MOVI', 40000);
        h.check((await page.getByText(/ya no se puede usar/).count()) > 0, 'sin la configuración muestra el texto general');
        h.check((await page.getByText(/Buscá MOVI en la App Store/).count()) > 0, 'sin enlace pide buscar la app en la tienda');
        await h.shot('conn-2-actualizar-sin-configuracion', 400);
      } catch (e) {
        problems.push(`connection B: ${e.message.split('\n')[0]}`);
        await h.shot('conn-error-B', 100).catch(() => {});
      }
      await h.browser.close();
    }

    // C. Sin conexión, y una consulta colgada
    {
      const h = await open();
      const { page } = h;
      try {
        await seed(h, riderSession, 'movi.session');
        await page.goto(`${BASE}/home`);
        await h.wait('¿A dónde vamos?', 40000);
        await page.waitForTimeout(2000);
        h.check((await banner(page).count()) === 0, 'con conexión no hay aviso');
        await h.context.setOffline(true);
        await banner(page).waitFor({ timeout: 25000 });
        h.check((await banner(page).innerText()).includes('Sin conexión'), 'sin conexión aparece el aviso');
        await h.shot('conn-3-sin-conexion', 400);
        await h.context.setOffline(false);
        await banner(page).waitFor({ state: 'hidden', timeout: 25000 });
        h.check(true, 'al volver la conexión el aviso se va solo');
      } catch (e) {
        problems.push(`connection C: ${e.message.split('\n')[0]}`);
        await h.shot('conn-error-C', 100).catch(() => {});
      }
      await h.browser.close();
    }
    {
      const h = await open();
      const { page } = h;
      try {
        let hung = 0;
        await h.context.route('**/v1/me', () => { hung++; }); // la consulta no responde nunca
        await seed(h, riderSession, 'movi.session');
        await page.goto(`${BASE}/home`);
        await h.wait('¿A dónde vamos?', 40000);
        await page.waitForTimeout(19000); // la consulta se corta a los 15 s
        h.check(hung >= 1, 'la consulta colgada se hizo');
        h.check((await banner(page).count()) === 0, 'una consulta colgada con el resto funcionando no enciende "sin conexión"');
        h.check((await page.getByText('¿A dónde vamos?').filter({ visible: true }).count()) > 0, 'y la app sigue usable');
      } catch (e) {
        problems.push(`connection C2: ${e.message.split('\n')[0]}`);
        await h.shot('conn-error-C2', 100).catch(() => {});
      }
      await h.browser.close();
    }

    // D. Sesión vencida: pasajero y conductor
    {
      const h = await open();
      const { page } = h;
      try {
        await seed(h, { token: expiredRider, user }, 'movi.session');
        await page.goto(`${BASE}/home`);
        await h.wait('Tu sesión venció', 40000);
        await h.shot('conn-4-sesion-vencida-pasajero', 300);
        await page.waitForTimeout(500);
        h.check(!(await h.store('movi.session'))?.token, 'la sesión vencida del pasajero se cerró');
        await h.tap(page.getByLabel('Tu cuenta'));
        await h.wait('Entrá con tu celular', 20000);
        h.check(true, 'queda como invitado y puede volver a ingresar');
      } catch (e) {
        problems.push(`connection D pasajero: ${e.message.split('\n')[0]}`);
        await h.shot('conn-error-D1', 100).catch(() => {});
      }
      await h.browser.close();
    }
    {
      const h = await open();
      const { page } = h;
      try {
        await seed(h, { token: expiredDriver, account: me.account, driver: me.driver }, 'movi-conductor.session', 'driver');
        await page.goto(`${BASE}/driver/home`);
        await h.wait('Tu sesión venció', 40000);
        await page.waitForTimeout(1500);
        h.check(!(await h.store('movi-conductor.session'))?.token, 'la sesión vencida del conductor se cerró');
        h.check(!h.path().startsWith('/driver/home'), `el conductor sale de su pantalla y vuelve al ingreso (${h.path()})`);
        await h.shot('conn-5-sesion-vencida-conductor', 400);
      } catch (e) {
        problems.push(`connection D conductor: ${e.message.split('\n')[0]}`);
        await h.shot('conn-error-D2', 100).catch(() => {});
      }
      await h.browser.close();
    }

    // E. Pantalla chica y modo oscuro
    {
      const h = await open({ viewport: { width: 320, height: 568 }, scheme: 'dark' });
      const { page } = h;
      try {
        await h.context.route('**/v1/app/config', (route) => route.fulfill(config({ minVersion: '9.0.0', latestVersion: '9.0.0', storeUrl: 'https://apps.apple.com/ar/app/id1' })));
        await seed(h, riderSession, 'movi.session');
        await page.goto(`${BASE}/home`);
        await h.wait('Actualizá MOVI', 40000);
        await page.waitForTimeout(500);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        h.check(over <= 1, `pantalla de actualización a 320x568 sin desborde horizontal (${over}px)`);
        const box = await page.getByRole('button', { name: /Actualizar ahora/ }).first().boundingBox();
        h.check(Boolean(box) && box.y + box.height <= 568, 'el botón queda dentro de la pantalla chica');
        await h.shot('conn-6-actualizar-chico-oscuro', 300);
      } catch (e) {
        problems.push(`connection E: ${e.message.split('\n')[0]}`);
        await h.shot('conn-error-E', 100).catch(() => {});
      }
      await h.browser.close();
    }
  } finally {
    log('limpieza connection: conductor', await del('/v1/driver/me', tokens.driver).catch((e) => e.message), '| pasajeros', await del('/v1/me', tokens.rider).catch((e) => e.message), await del('/v1/me', tokens.driverAsRider).catch((e) => e.message));
  }
}

/**
 * Cobros con Mercado Pago del conductor (R-062), en la vista web: la pantalla sin el reparto activado (API real), y con el reparto
 * activado simulado: sin conectar, conectar (abre la autorización de Mercado Pago), conectada, desconectar y el rechazo por un viaje
 * sin cobrar. Las respuestas de /v1/driver/mp se simulan; la API real se prueba en api/scripts/test-mp-split.ts.
 * Cuentas sintéticas 11 0000 0080-0087 al azar, eliminadas al final por API.
 */
async function phaseMercadoPago() {
  const pick = Math.floor(Math.random() * 8);
  const phone = `11 0000 008${pick}`;
  const del = async (path, token) => (await fetch(`${API}${path}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ status: 'error' }))).status;
  const otp = await call('POST', '/v1/auth/otp/start', { phone });
  const riderToken = (await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode })).token;
  await call('PATCH', '/v1/me', { firstName: 'Cobros' }, riderToken);
  const driverToken = (await call('POST', '/v1/driver/auth/from-passenger', {}, riderToken)).token;
  await call('PUT', '/v1/driver/profile', { firstName: 'Cobros', lastName: 'Conductor', rideType: 'auto', vehicle: { make: 'Fiat', model: 'Cronos', color: 'Gris', colorHex: '#9CA3AF', plate: 'AC456DE' } }, driverToken);
  const me = await call('GET', '/v1/driver/me', undefined, driverToken);
  const h = await open();
  const { page } = h;
  page.on('dialog', (d) => d.accept());
  const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
  try {
    await h.context.addInitScript(([session, prefs]) => {
      if (localStorage.getItem('seeded')) return;
      localStorage.setItem('seeded', '1');
      localStorage.setItem('movi-conductor.session', session);
      localStorage.setItem('movi.prefs', prefs);
    }, [
      JSON.stringify({ state: { token: driverToken, account: me.account, driver: me.driver }, version: 0 }),
      JSON.stringify({ state: { seenWelcome: true, askedLocation: true, appearance: 'system', paymentMethod: 'cash', recents: [], mode: 'driver' }, version: 0 }),
    ]);

    // A. Con la API real (reparto apagado)
    await page.goto(`${BASE}/driver/account`);
    await h.wait('Cobros con Mercado Pago', 40000);
    h.check(true, 'la cuenta del conductor tiene el acceso "Cobros con Mercado Pago"');
    await h.tap(page.getByText('Cobros con Mercado Pago').first());
    await h.wait('Todavía no está disponible', 20000);
    h.check((await page.getByRole('button', { name: /Conectar Mercado Pago/ }).count()) === 0, 'sin el reparto activado no se ofrece conectar');
    await h.shot('mp-1-no-disponible', 400);

    // B. Con el reparto activado (simulado): sin conectar
    let state = { configured: true, connected: false, connectedAt: null, account: null };
    let deleteStatus = 200;
    await h.context.route('**/v1/driver/mp/status', (route) => route.fulfill(json(state)));
    await h.context.route('**/v1/driver/mp/oauth/url', (route) => route.fulfill(json({ url: 'https://auth.mercadopago.com.ar/authorization?client_id=1234567890&response_type=code&platform_id=mp&state=prueba' })));
    await h.context.route('**/v1/driver/mp', (route) => {
      if (route.request().method() !== 'DELETE') return route.fallback();
      if (deleteStatus === 200) state = { configured: true, connected: false, connectedAt: null, account: null };
      return route.fulfill(deleteStatus === 200 ? json({ ok: true }) : json({ error: { code: 'mp_ride_pending', message: 'Tenés un viaje con Mercado Pago en curso o sin cobrar. Esperá a que termine para desconectar tu cuenta.' } }, 409));
    });
    await page.goto(`${BASE}/driver/account/mercadopago`);
    await h.wait('Cuenta sin conectar', 30000);
    h.check((await page.getByText(/Mercado Pago descuenta su propio costo/).count()) > 0, 'explica que Mercado Pago descuenta su costo al conductor');
    h.check((await page.getByText(/La propina es toda tuya/).count()) > 0, 'explica que la propina es del conductor');
    await h.shot('mp-2-sin-conectar', 400);

    // C. Conectar: abre la autorización de Mercado Pago y al volver el estado cambia
    // La autorización real no se carga en las pruebas: se atiende acá para ver solo a dónde va la app.
    await h.context.route('https://auth.mercadopago.com.ar/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Autorización simulada</p>' }));
    const popup = h.context.waitForEvent('page', { timeout: 15000 }).catch(() => null);
    await h.tap(page.getByRole('button', { name: /Conectar Mercado Pago/ }));
    const opened = await popup;
    h.check(Boolean(opened) && opened.url().startsWith('https://auth.mercadopago.com.ar/authorization'), `se abre la autorización de Mercado Pago (${opened?.url().slice(0, 55) ?? 'no se abrió'})`);
    if (opened) await opened.close().catch(() => {});
    state = { configured: true, connected: true, connectedAt: new Date().toISOString(), account: '…7001' };
    await page.bringToFront();
    await page.reload();
    await h.wait('Cuenta conectada', 30000);
    h.check((await page.getByText(/…7001/).count()) > 0, 'la cuenta conectada muestra los últimos 4 dígitos y nunca un token');
    await h.shot('mp-3-conectada', 400);

    // D. Desconectar con un viaje sin cobrar: se rechaza y avisa
    deleteStatus = 409;
    await h.tap(page.getByRole('button', { name: 'Desconectar' }));
    await h.wait('No pudimos desconectarlo', 15000);
    h.check((await page.getByText('Cuenta conectada').filter({ visible: true }).count()) > 0, 'si hay un viaje sin cobrar sigue conectada');
    await h.shot('mp-4-no-se-puede-desconectar', 400);

    // E. Desconectar cuando se puede
    deleteStatus = 200;
    await h.tap(page.getByRole('button', { name: 'Desconectar' }));
    await h.wait('Cuenta sin conectar', 15000);
    h.check(true, 'desconectar deja la cuenta sin conectar');
  } catch (e) {
    problems.push(`mercadopago: ${e.message.split('\n')[0]}`);
    await h.shot('mp-error', 100).catch(() => {});
  }
  await h.browser.close();
  log('limpieza mercadopago: conductor', await del('/v1/driver/me', driverToken), '| pasajero', await del('/v1/me', riderToken));
}

/**
 * Ingreso con Google y Apple (R-036), con la app web en modo de prueba (EXPO_PUBLIC_SOCIAL_TEST=1: configuración
 * `app-web-ux-social`, puerto 8086; pasar APP_URL). Los botones devuelven un token que deja puesto el guion y las
 * respuestas de /v1/auth/social se simulan: acá se prueba la interfaz y lo que la app le manda a la API. La verificación
 * real de tokens y del vínculo se prueba en api/ (tests/social.test.ts y scripts/test-social.ts).
 */
async function phaseSocial() {
  const LINK = 'l1.prueba-de-interfaz.firma';
  const profile = { firstName: 'Pia', lastName: 'Lopez', email: 'pia@example.com' };
  const providers = (both = true, extra = {}) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ google: both, apple: both, phone: true, phoneRequired: true, ...extra }) });
  const setup = async (h, { available = true, social, providers: extra = {} } = {}) => {
    await h.context.addInitScript(() => {
      globalThis.__MOVI_SOCIAL_TEST__ = { google: { idToken: 'g'.repeat(40) }, apple: { idToken: 'a'.repeat(40), firstName: 'Ana', lastName: 'Gomez' } };
    });
    await h.context.route('**/v1/auth/providers', (route) => route.fulfill(providers(available, extra)));
    const sent = { social: [], verify: [], driverSocial: [], driverVerify: [] };
    const body = (route) => { try { return JSON.parse(route.request().postData() ?? '{}'); } catch { return {}; } };
    await h.context.route('**/v1/auth/social', (route) => { sent.social.push(body(route)); return social ? route.fulfill({ status: social.status ?? 200, contentType: 'application/json', body: JSON.stringify(social.body) }) : route.abort(); });
    await h.context.route('**/v1/driver/auth/social', (route) => { sent.driverSocial.push(body(route)); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'phone_required', linkToken: LINK, profile }) }); });
    // El vínculo de la prueba no está firmado por la API: se anota lo que manda la app y el código se verifica de verdad sin él.
    const verifyWithoutLink = (list) => (route) => { const sentBody = body(route); list.push(sentBody); const { linkToken: _link, ...rest } = sentBody; return route.continue({ postData: JSON.stringify(rest) }); };
    await h.context.route('**/v1/auth/otp/verify', verifyWithoutLink(sent.verify));
    await h.context.route('**/v1/driver/auth/otp/verify', verifyWithoutLink(sent.driverVerify));
    return sent;
  };
  const phoneNumber = () => `11 0000 008${Math.floor(Math.random() * 8)}`;
  const cleanup = async (h) => {
    const token = (await h.store('movi.session'))?.token;
    if (token) log('limpieza social: pasajero', (await fetch(`${API}/v1/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ status: 'error' }))).status);
  };

  // A. Pasajero con una identidad nueva de Google: pide verificar el celular y el vínculo viaja con el código
  {
    const h = await open();
    try {
      const sent = await setup(h, { social: { body: { status: 'phone_required', linkToken: LINK, profile } } });
      await h.page.goto(`${BASE}/welcome`);
      await h.wait('Bienvenido', 40000);
      await h.tap(h.page.getByTestId('welcome-rider'));
      await h.wait('¿Cómo querés', 15000);
      h.check(h.path() === '/auth/methods', `"Quiero viajar" abre las formas de ingreso (${h.path()})`);
      for (const label of ['Continuar con Apple', 'Continuar con Google', 'Continuar con mi celular']) {
        h.check((await h.page.getByLabel(label, { exact: true }).count()) + (await h.page.getByText(label, { exact: true }).count()) > 0, `se ofrece "${label}"`);
      }
      h.check((await h.page.getByText('Si elegís Apple o Google, te pedimos verificar tu celular una sola vez.').count()) > 0, 'se explica que el celular se verifica una vez');
      await h.shot('social-1-formas-de-ingreso', 600);
      await h.tap(h.page.getByTestId('social-google'));
      await h.wait('Falta verificar tu celular', 15000);
      h.check(h.path() === '/auth/phone', `con una identidad nueva sigue al celular (${h.path()})`);
      h.check((await h.page.getByText(/Entraste con Google, Pia/).count()) > 0, 'el celular explica con qué cuenta entró y saluda por el nombre');
      h.check(sent.social.length === 1 && sent.social[0].provider === 'google' && sent.social[0].idToken.length === 40 && Boolean(sent.social[0].nonce), 'la app manda proveedor, token y nonce a /v1/auth/social');
      await h.shot('social-2-verificar-celular', 600);
      await h.page.getByTestId('phone-input').fill(phoneNumber());
      await h.tap(h.page.getByTestId('phone-submit'));
      await h.wait('Ingresá el código', 20000);
      await h.tap(h.page.getByText(/Modo desarrollo/));
      await h.page.waitForTimeout(3500);
      h.check(sent.verify.length >= 1 && sent.verify[0].linkToken === LINK, 'el código se verifica junto con el vínculo firmado');
      h.check(h.path() === '/auth/name', `cuenta nueva sigue al nombre (${h.path()})`);
      await cleanup(h);
    } catch (e) {
      problems.push(`social A: ${e.message.split('\n')[0]}`);
      await h.shot('social-error-A', 100).catch(() => {});
      await cleanup(h).catch(() => {});
    }
    await h.browser.close();
  }

  // B. Pasajero con una identidad ya vinculada: entra directo, sin celular ni código
  {
    const h = await open();
    let riderToken = null;
    try {
      const otp = await call('POST', '/v1/auth/otp/start', { phone: phoneNumber() });
      const verified = await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode });
      riderToken = verified.token;
      await call('PATCH', '/v1/me', { firstName: 'Pia' }, riderToken);
      const me = await call('GET', '/v1/me', undefined, riderToken);
      const sent = await setup(h, { social: { body: { status: 'signed_in', token: riderToken, isNew: false, user: me.user } } });
      await h.context.addInitScript(() => localStorage.setItem('movi.prefs', JSON.stringify({ state: { seenWelcome: false, askedLocation: true, appearance: 'light', paymentMethod: 'cash', recents: [] }, version: 0 })));
      await h.page.goto(`${BASE}/welcome`);
      await h.wait('Bienvenido', 40000);
      await h.tap(h.page.getByTestId('welcome-login'));
      await h.tap(h.page.getByTestId('welcome-login-rider'));
      await h.wait('¿Cómo querés', 15000);
      await h.tap(h.page.getByTestId('social-apple'));
      await h.page.waitForTimeout(4000);
      h.check(sent.social[0]?.provider === 'apple' && sent.social[0]?.firstName === 'Ana', 'con Apple la app manda el nombre que entregó Apple');
      h.check((await h.store('movi.session'))?.token === riderToken, 'la sesión queda guardada sin pedir celular ni código');
      h.check(!h.path().startsWith('/auth'), `entra a la app (${h.path()})`);
      await h.shot('social-3-entra-directo', 800);
    } catch (e) {
      problems.push(`social B: ${e.message.split('\n')[0]}`);
      await h.shot('social-error-B', 100).catch(() => {});
    }
    if (riderToken) log('limpieza social B: pasajero', (await fetch(`${API}/v1/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${riderToken}` } }).catch(() => ({ status: 'error' }))).status);
    await h.browser.close();
  }

  // C. Error del proveedor: se muestra el mensaje y se puede seguir con el celular
  {
    const h = await open();
    try {
      await setup(h, { social: { status: 401, body: { error: { code: 'social_token_invalid', message: 'No pudimos verificar tu cuenta. Probá de nuevo.' } } } });
      await h.page.goto(`${BASE}/auth/methods?mode=rider`);
      await h.wait('¿Cómo querés', 40000);
      await h.tap(h.page.getByTestId('social-google'));
      await h.wait('No pudimos verificar tu cuenta', 10000);
      h.check(h.path() === '/auth/methods', 'ante un error se queda en la pantalla y avisa');
      await h.shot('social-4-error', 300);
      await h.tap(h.page.getByTestId('methods-phone'));
      await h.wait('¿Cuál es tu celular?', 15000);
      h.check(h.path() === '/auth/phone' && (await h.page.getByText('Falta verificar tu celular').count()) === 0, 'seguir con el celular no arrastra nada del intento fallido');
    } catch (e) {
      problems.push(`social C: ${e.message.split('\n')[0]}`);
      await h.shot('social-error-C', 100).catch(() => {});
    }
    await h.browser.close();
  }

  // D. Sin Apple ni Google disponibles no hay nada que elegir: va directo al celular
  {
    const h = await open();
    try {
      await setup(h, { available: false });
      await h.page.goto(`${BASE}/welcome`);
      await h.wait('Bienvenido', 40000);
      await h.tap(h.page.getByTestId('welcome-rider'));
      await h.wait('¿Cuál es tu celular?', 15000);
      h.check(h.path() === '/auth/phone', `sin formas externas "Quiero viajar" va directo al celular (${h.path()})`);
      await h.tap(h.page.getByLabel('Volver'));
      await h.wait('Bienvenido', 15000);
      h.check(h.path() === '/welcome', `y "Volver" regresa a la bienvenida (${h.path()})`);
    } catch (e) {
      problems.push(`social D: ${e.message.split('\n')[0]}`);
      await h.shot('social-error-D', 100).catch(() => {});
    }
    await h.browser.close();
  }

  // E. Conductor con una identidad nueva: sigue al celular del conductor; al volver y elegir el celular no queda rastro
  {
    const h = await open();
    try {
      const sent = await setup(h);
      await h.page.goto(`${BASE}/welcome`);
      await h.wait('Bienvenido', 40000);
      await h.tap(h.page.getByTestId('welcome-driver'));
      await h.wait('Para manejar con MOVI.', 15000);
      await h.shot('social-5-conductor-formas', 500);
      await h.tap(h.page.getByTestId('social-google'));
      await h.wait('Falta verificar tu celular', 15000);
      h.check(h.path() === '/driver/auth/phone', `el conductor con identidad nueva sigue a su celular (${h.path()})`);
      h.check(sent.driverSocial.length === 1 && sent.driverSocial[0].provider === 'google', 'usa /v1/driver/auth/social');
      await h.shot('social-6-conductor-verificar-celular', 500);
      await h.tap(h.page.getByLabel('Volver'));
      await h.wait('Bienvenido', 15000);
      await h.tap(h.page.getByTestId('welcome-driver'));
      await h.wait('Para manejar con MOVI.', 15000);
      await h.tap(h.page.getByTestId('methods-phone'));
      await h.wait('Tu celular, tu cuenta', 15000);
      h.check((await h.page.getByText('Falta verificar tu celular').count()) === 0, 'elegir el celular después de volver no arrastra el ingreso anterior');
    } catch (e) {
      problems.push(`social E: ${e.message.split('\n')[0]}`);
      await h.shot('social-error-E', 100).catch(() => {});
    }
    await h.browser.close();
  }

  // G. Sin celular obligatorio: se entra con Google y listo (sin celular ni código); el celular ni se ofrece si no funciona
  {
    const h = await open();
    let riderToken = null;
    try {
      const otp = await call('POST', '/v1/auth/otp/start', { phone: phoneNumber() });
      riderToken = (await call('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode })).token;
      const me = (await call('GET', '/v1/me', undefined, riderToken)).user;
      const sent = await setup(h, {
        providers: { phone: false, phoneRequired: false },
        social: { body: { status: 'signed_in', token: riderToken, isNew: true, user: { ...me, phone: null, firstName: null } } },
      });
      await h.page.goto(`${BASE}/welcome`);
      await h.wait('Bienvenido', 40000);
      await h.tap(h.page.getByTestId('welcome-rider'));
      await h.wait('¿Cómo querés', 15000);
      h.check((await h.page.getByTestId('methods-phone').count()) === 0, 'si el ingreso por celular no funciona, no se ofrece');
      h.check((await h.page.getByText('verificar tu celular una sola vez').count()) === 0, 'y no se pide verificar el celular');
      await h.shot('social-8-sin-celular', 500);
      await h.tap(h.page.getByTestId('social-google'));
      await h.wait('¿Cómo te llamás?', 15000);
      h.check(h.path() === '/auth/name' && sent.verify.length === 0, 'la cuenta nueva sigue al nombre, sin pasar por celular ni código');
      h.check((await h.store('movi.session'))?.token === riderToken, 'la sesión queda guardada');
    } catch (e) {
      problems.push(`social G: ${e.message.split('\n')[0]}`);
      await h.shot('social-error-G', 100).catch(() => {});
    }
    if (riderToken) log('limpieza social G: pasajero', (await fetch(`${API}/v1/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${riderToken}` } }).catch(() => ({ status: 'error' }))).status);
    await h.browser.close();
  }

  // H. Conductor que entró con Google sin celular: el registro pide un celular de contacto
  {
    const h = await open();
    let driverToken = null;
    try {
      const otp = await call('POST', '/v1/driver/auth/otp/start', { phone: phoneNumber() });
      const verified = await call('POST', '/v1/driver/auth/otp/verify', { phone: otp.phone, code: otp.devCode });
      driverToken = verified.token;
      const account = { ...verified.account, phone: null };
      await setup(h, { providers: { phone: false, phoneRequired: false } });
      await h.context.route('**/v1/driver/auth/social', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'signed_in', token: driverToken, isNew: true, account, driver: null }) }));
      await h.context.route('**/v1/driver/me', async (route) => {
        const res = await route.fetch();
        const body = await res.json();
        await route.fulfill({ response: res, json: { ...body, account: { ...body.account, phone: null } } });
      });
      await h.page.goto(`${BASE}/welcome`);
      await h.wait('Bienvenido', 40000);
      await h.tap(h.page.getByTestId('welcome-driver'));
      await h.wait('Para manejar con MOVI.', 15000);
      h.check((await h.page.getByTestId('methods-phone').count()) === 0, 'el conductor tampoco ve el celular si no funciona');
      await h.tap(h.page.getByTestId('social-google'));
      await h.wait('Celular de contacto', 20000);
      h.check(h.path() === '/driver/signup', `el conductor nuevo sigue a su registro (${h.path()})`);
      await h.shot('social-9-conductor-registro', 600);
      await h.page.getByLabel('Nombre', { exact: true }).fill('Prueba');
      await h.page.getByLabel('Apellido', { exact: true }).fill('Social');
      await h.tap(h.page.getByRole('button', { name: /Auto/ }));
      await h.page.getByLabel('Marca').fill('Toyota');
      await h.page.getByLabel('Modelo').fill('Etios');
      await h.page.getByLabel('Color').fill('Blanco');
      await h.page.getByLabel('Patente').fill('AB123CD');
      await h.tap(h.page.getByText('Enviar registro'));
      await h.wait('Ingresá un celular de contacto válido', 10000);
      h.check(true, 'sin celular de contacto el registro avisa y no se envía');
    } catch (e) {
      problems.push(`social H: ${e.message.split('\n')[0]}`);
      await h.shot('social-error-H', 100).catch(() => {});
    }
    if (driverToken) log('limpieza social H: conductor', (await fetch(`${API}/v1/driver/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${driverToken}` } }).catch(() => ({ status: 'error' }))).status);
    await h.browser.close();
  }

  // F. Pantalla chica: sin desborde horizontal
  {
    const h = await open({ viewport: { width: 320, height: 568 } });
    try {
      await setup(h);
      await h.page.goto(`${BASE}/auth/methods?mode=rider`);
      await h.wait('¿Cómo querés', 40000);
      await h.page.waitForTimeout(800);
      const over = await h.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      h.check(over <= 1, `formas de ingreso a 320x568 sin desborde horizontal (${over}px)`);
      await h.shot('social-7-chico', 300);
    } catch (e) {
      problems.push(`social F: ${e.message.split('\n')[0]}`);
    }
    await h.browser.close();
  }
}

const run = {
  report: phaseReport,
  block: phaseBlock,
  connection: phaseConnection,
  mercadopago: phaseMercadoPago,
  social: phaseSocial,
  welcome: phaseWelcome,
  'demo-aviso': phaseDemoNotice,
  a11y: phaseA11y,
  'api-errors': phaseApiErrors,
  art: phaseArt,
  text: phaseText,
  'rider-retry': phaseRiderRetry,
  'driver-edge': phaseDriverEdge,
  bridge: phaseBridge,
  modes: phaseModes,
  ride: phaseRide,
  driver: () => phaseDriverFlow('claro', {}),
  'driver-dark': () => phaseDriverFlow('oscuro', { scheme: 'dark' }),
  'driver-compact': () => phaseDriverFlow('chico', { viewport: { width: 375, height: 667 } }),
};
for (const p of PHASES.length ? PHASES : ['modes', 'ride']) {
  if (!run[p]) throw new Error(`Fase desconocida: ${p} (${Object.keys(run).join(', ')}).`);
  log('== fase', p);
  await run[p]();
}
log(problems.length ? `PROBLEMAS (${problems.length}):` : 'SIN PROBLEMAS');
for (const p of problems) log('  -', p);
// El 400 del PIN incorrecto es esperado: es la prueba negativa.
// Esperados: el 400 del PIN incorrecto, los 409 de api-errors y los cortes de red provocados a propósito.
process.exitCode = problems.some((p) => !/400 \(Bad Request\)|409 \(Conflict\)|ERR_FAILED/.test(p) && !(PHASES.includes('social') && p.includes('401 (Unauthorized)')) && !(PHASES.includes('connection') && /401 \(Unauthorized\)|426|500 \(Internal|ERR_INTERNET_DISCONNECTED/.test(p))) ? 1 : 0;
