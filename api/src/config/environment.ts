import { parseVersion } from '../lib/app-version.js';

export type EnvironmentSource = Record<string, string | undefined>;
export type MoviEnvironment = "development" | "test" | "demo" | "production";

function flag(value: string | undefined, fallback: boolean, name: string) {
  if (value === undefined || value === "") return fallback;
  if (value === "true" || value === "1") return true;
  if (value === "false" || value === "0") return false;
  throw new Error(`${name} debe ser true o false`);
}

function positive(value: string | undefined, fallback: number, name: string) {
  if (!value) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`${name} debe ser un número positivo`);
  return n;
}

export type OpsIdentity = { provider: 'google'; subject: string; role: 'viewer' | 'reviewer' | 'admin' };

/**
 * Lista exacta de identidades que pueden entrar a operación (OPS_LOGIN_IDENTITIES): proveedor + identificador estable
 * del proveedor + rol. Nunca se deduce un rol del correo ni de lo que mande el cliente. Solo Google (la cuenta de Google
 * aporta la verificación en dos pasos). Entre 1 y 10 entradas, sin repetir.
 */
export function parseOpsIdentities(raw: string): OpsIdentity[] {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error('OPS_LOGIN_IDENTITIES debe ser un JSON válido');
  }
  if (!Array.isArray(value) || value.length < 1 || value.length > 10) throw new Error('OPS_LOGIN_IDENTITIES debe tener entre 1 y 10 identidades');
  const seen = new Set<string>();
  return value.map((entry) => {
    const e = entry as Partial<OpsIdentity> | null;
    if (!e || e.provider !== 'google' || typeof e.subject !== 'string' || !/^[0-9]{5,40}$/.test(e.subject) || !['viewer', 'reviewer', 'admin'].includes(String(e.role))) {
      throw new Error('OPS_LOGIN_IDENTITIES: cada entrada necesita provider "google", subject numérico de Google y role viewer, reviewer o admin');
    }
    if (seen.has(e.subject)) throw new Error('OPS_LOGIN_IDENTITIES tiene una identidad repetida');
    seen.add(e.subject);
    return { provider: 'google', subject: e.subject, role: e.role as OpsIdentity['role'] };
  });
}

function list(value: string | undefined) {
  return (value ?? "").split(",").map((v) => v.trim()).filter(Boolean);
}

/** Configuración pura, verificable sin secretos ni conexión a la base. */
export function readEnvironment(source: EnvironmentSource) {
  const hosted = source.VERCEL === "1" || Boolean(source.VERCEL_ENV);
  const productionRuntime = source.NODE_ENV === "production" || source.VERCEL_ENV === "production";
  const mode = source.MOVI_ENV || (productionRuntime || hosted ? "production" : "development");
  if (!["development", "test", "demo", "production"].includes(mode)) throw new Error("MOVI_ENV inválido");
  if ((hosted || productionRuntime) && (mode === "development" || mode === "test")) {
    throw new Error("Un runtime de producción o Vercel requiere MOVI_ENV=production o demo");
  }
  const safeMode = mode === "production";
  const coverage = source.COVERAGE_MODE || (safeMode ? "strict" : "open");
  if (coverage !== "strict" && coverage !== "open") throw new Error("COVERAGE_MODE inválido");
  const config = {
    mode: mode as MoviEnvironment,
    isProduction: safeMode,
    hosted,
    isPreview: source.VERCEL_ENV === "preview",
    previewDatabaseHost: source.PREVIEW_DATABASE_HOST ?? "",
    databaseUrl: source.DATABASE_URL ?? "",
    secretKey: source.SECRET_KEY || (safeMode || hosted ? "" : "movi-dev-secret"),
    port: positive(source.PORT, 8787, "PORT"),
    otpDevMode: flag(source.OTP_DEV_MODE, !safeMode, "OTP_DEV_MODE"),
    reviewPhone: source.REVIEW_PHONE ?? "",
    reviewCode: source.REVIEW_CODE ?? "",
    demoPhones: (source.DEMO_PHONES ?? "").split(",").map((p) => p.trim()).filter(Boolean),
    demoDatabaseHost: source.DEMO_DATABASE_HOST ?? "",
    reviewDriverPhone: source.REVIEW_DRIVER_PHONE ?? "",
    reviewDriverCode: source.REVIEW_DRIVER_CODE ?? "",
    demoReviewRides: flag(source.DEMO_REVIEW_RIDES, false, 'DEMO_REVIEW_RIDES'),
    reviewRidePin: source.REVIEW_RIDE_PIN ?? '',
    twilio: {
      accountSid: source.TWILIO_ACCOUNT_SID ?? "",
      authToken: source.TWILIO_AUTH_TOKEN ?? "",
      from: source.TWILIO_FROM ?? "",
      messagingServiceSid: source.TWILIO_MESSAGING_SERVICE_SID ?? "",
    },
    corsOrigins:list(source.CORS_ORIGINS),
    httpIpPerMinute:positive(source.HTTP_IP_PER_MINUTE,600,'HTTP_IP_PER_MINUTE'),
    httpTokenPerMinute:positive(source.HTTP_TOKEN_PER_MINUTE,300,'HTTP_TOKEN_PER_MINUTE'),
    httpOtpPerMinute:positive(source.HTTP_OTP_PER_MINUTE,60,'HTTP_OTP_PER_MINUTE'),
    httpOpsPerMinute:positive(source.HTTP_OPS_PER_MINUTE,180,'HTTP_OPS_PER_MINUTE'),
    retentionEnabled:flag(source.RETENTION_ENABLED,false,'RETENTION_ENABLED'),
    retentionDays:{otp:positive(source.RETENTION_OTP_DAYS,1,'RETENTION_OTP_DAYS'),sessions:positive(source.RETENTION_SESSION_DAYS,7,'RETENTION_SESSION_DAYS'),quotes:positive(source.RETENTION_QUOTE_DAYS,1,'RETENTION_QUOTE_DAYS'),chat:positive(source.RETENTION_CHAT_DAYS,30,'RETENTION_CHAT_DAYS')},
    mapRequestsPerMinute:positive(source.MAP_REQUESTS_PER_MINUTE,120,'MAP_REQUESTS_PER_MINUTE'),
    googleQueryMicrousd:source.GOOGLE_QUERY_MICROUSD?positive(source.GOOGLE_QUERY_MICROUSD,1,'GOOGLE_QUERY_MICROUSD'):null,
    allowPublicMapFallback:flag(source.ALLOW_PUBLIC_MAP_FALLBACK,false,'ALLOW_PUBLIC_MAP_FALLBACK'),
    smsPhonePerHour:positive(source.SMS_PHONE_PER_HOUR,8,'SMS_PHONE_PER_HOUR'),
    smsPhonePerDay:positive(source.SMS_PHONE_PER_DAY,12,'SMS_PHONE_PER_DAY'),
    smsIpPerHour:positive(source.SMS_IP_PER_HOUR,20,'SMS_IP_PER_HOUR'),
    smsIpPerDay:positive(source.SMS_IP_PER_DAY,50,'SMS_IP_PER_DAY'),
    smsGlobalPerDay:positive(source.SMS_GLOBAL_PER_DAY,100,'SMS_GLOBAL_PER_DAY'),
    googleMapsKey: source.GOOGLE_MAPS_API_KEY ?? "",
    coverageMode: coverage as "open" | "strict",
    simTimeScale: positive(source.SIM_TIME_SCALE, safeMode ? 1 : 4, "SIM_TIME_SCALE"),
    simulatedDrivers: flag(source.SIMULATED_DRIVERS, !safeMode, "SIMULATED_DRIVERS"),
    driverAutoApprove: flag(source.DRIVER_AUTO_APPROVE, !safeMode, "DRIVER_AUTO_APPROVE"),
    mpAccessToken: source.MP_ACCESS_TOKEN ?? "",
    mpWebhookSecret: source.MP_WEBHOOK_SECRET ?? '',
    // Mercado Pago como Marketplace (reparto entre conductor y MOVI, docs/MERCADOPAGO.md): ID y clave de la aplicación de MOVI
    mpAppId: source.MP_APP_ID ?? '',
    mpClientSecret: source.MP_CLIENT_SECRET ?? '',
    publicBaseUrl: source.PUBLIC_BASE_URL ?? "",
    opsTestBootstrap: flag(source.OPS_TEST_BOOTSTRAP, false, 'OPS_TEST_BOOTSTRAP'),
    opsTestIdentities: source.OPS_TEST_IDENTITIES ?? '',
    // Ingreso real de operadores con Google (apagado por defecto; es un mecanismo aparte del de pruebas)
    opsLoginEnabled: flag(source.OPS_LOGIN_ENABLED, false, 'OPS_LOGIN_ENABLED'),
    opsLoginIdentities: source.OPS_LOGIN_IDENTITIES ?? '',
    opsGoogleClientIds: list(source.OPS_GOOGLE_CLIENT_IDS),
    opsSessionMinutes: positive(source.OPS_SESSION_MINUTES, 60, 'OPS_SESSION_MINUTES'),
    // Entrega de avisos push después de responder (apagada por defecto; ver src/middleware/push-drain.ts y docs/PUSH.md)
    pushDeliveryEnabled: flag(source.PUSH_DELIVERY_ENABLED, false, 'PUSH_DELIVERY_ENABLED'),
    // Actualización obligatoria: versión mínima de la app (x.y.z), última disponible y enlace para actualizar. Vacío = no se exige nada (docs/ACTUALIZACION.md)
    appMinVersion: (source.APP_MIN_VERSION ?? '').trim(),
    appLatestVersion: (source.APP_LATEST_VERSION ?? '').trim(),
    appStoreUrl: (source.APP_STORE_URL ?? '').trim(),
    opsAllowInProgressCancel: flag(source.OPS_ALLOW_IN_PROGRESS_CANCEL,false,'OPS_ALLOW_IN_PROGRESS_CANCEL'),
    settlementPeriodDays: positive(source.SETTLEMENT_PERIOD_DAYS,7,'SETTLEMENT_PERIOD_DAYS'),
    // Con false (por defecto) se puede registrar e ingresar solo con Google o Apple, sin celular. Con true la cuenta nueva
    // tiene que verificar un celular por SMS. En demo siempre se exige (solo teléfonos autorizados).
    requireVerifiedPhone: flag(source.REQUIRE_VERIFIED_PHONE, false, "REQUIRE_VERIFIED_PHONE") || mode === "demo",
    // Ingreso con Google y Apple: IDs de cliente aceptados como audiencia del token. Apple usa el Bundle ID de la app.
    social: {
      googleClientIds: list(source.GOOGLE_CLIENT_IDS),
      appleClientIds: source.APPLE_CLIENT_IDS === undefined ? ["ar.movi.app"] : list(source.APPLE_CLIENT_IDS),
      // Solo desarrollo y pruebas: clave pública (PEM en base64) con la que firman los tokens falsos de los tests.
      testPublicKey: source.SOCIAL_TEST_KEY_B64 ? Buffer.from(source.SOCIAL_TEST_KEY_B64, "base64").toString("utf8") : "",
    },
  };
  for(const n of [config.mapRequestsPerMinute,config.smsPhonePerHour,config.smsPhonePerDay,config.smsIpPerHour,config.smsIpPerDay,config.smsGlobalPerDay,config.httpIpPerMinute,config.httpTokenPerMinute,config.httpOtpPerMinute,config.httpOpsPerMinute,...Object.values(config.retentionDays)])if(!Number.isInteger(n)||n>1000000)throw new Error('Límites de proveedor deben ser enteros positivos hasta 1000000');
  if (safeMode && (config.otpDevMode || config.simulatedDrivers || config.driverAutoApprove || config.simTimeScale !== 1)) {
    throw new Error("Producción no admite OTP de desarrollo, simulación, autoaprobación ni tiempo acelerado");
  }
  if (mode === "demo" && config.demoPhones.length === 0) throw new Error("Demo requiere DEMO_PHONES explícitos");
  if(config.opsTestBootstrap&&(mode!=='test'||hosted))throw new Error('OPS_TEST_BOOTSTRAP solo está permitido en pruebas locales');
  if (config.opsGoogleClientIds.some((id) => !/^[0-9]+-[a-z0-9]+[.]apps[.]googleusercontent[.]com$/.test(id))) throw new Error('OPS_GOOGLE_CLIENT_IDS contiene un ID de cliente inválido');
  if (!Number.isInteger(config.opsSessionMinutes) || config.opsSessionMinutes < 15 || config.opsSessionMinutes > 480) throw new Error('OPS_SESSION_MINUTES debe ser un entero entre 15 y 480');
  if (config.opsLoginEnabled) {
    if (mode !== 'production' && mode !== 'test') throw new Error('OPS_LOGIN_ENABLED solo está permitido en producción o pruebas');
    if (!config.opsGoogleClientIds.length) throw new Error('OPS_LOGIN_ENABLED requiere OPS_GOOGLE_CLIENT_IDS (ID de cliente web del panel)');
    parseOpsIdentities(config.opsLoginIdentities);
  }
  if(!Number.isInteger(config.settlementPeriodDays)||config.settlementPeriodDays>31)throw new Error('SETTLEMENT_PERIOD_DAYS debe ser entero entre 1 y 31');
  for (const [name, value] of [['APP_MIN_VERSION', config.appMinVersion], ['APP_LATEST_VERSION', config.appLatestVersion]] as const) {
    if (value && !parseVersion(value)) throw new Error(`${name} debe tener el formato x.y.z`);
  }
  if (config.appStoreUrl && !/^https:\/\/[^\s]+$/.test(config.appStoreUrl)) throw new Error('APP_STORE_URL debe ser un enlace https');
  if (config.social.testPublicKey && (safeMode || mode === "demo" || hosted)) throw new Error("SOCIAL_TEST_KEY_B64 no se admite en producción, demo ni Vercel");
  if ((config.reviewDriverPhone || config.reviewDriverCode) && mode !== 'demo') throw new Error('La revisión de conductor solo está disponible en MOVI_ENV=demo');
  if (mode === 'demo' && config.mpAccessToken) throw new Error('Demo no admite MP_ACCESS_TOKEN');
  if (Boolean(config.mpAppId) !== Boolean(config.mpClientSecret)) throw new Error('MP_APP_ID y MP_CLIENT_SECRET se configuran juntos');
  if (config.mpAppId && !/^[0-9]{5,20}$/.test(config.mpAppId)) throw new Error('MP_APP_ID debe ser el ID numérico de la aplicación de Mercado Pago');
  if (config.mpAppId && mode === 'demo') throw new Error('Demo no admite MP_APP_ID');
  if (config.mpAppId && mode === 'production' && (!config.mpAccessToken || !config.mpWebhookSecret || !config.publicBaseUrl.startsWith('https://'))) throw new Error('MP_APP_ID requiere MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET y un PUBLIC_BASE_URL https');
  if ((config.demoReviewRides || config.reviewRidePin) && mode !== 'demo') throw new Error('Los pedidos de revisión solo están disponibles en demo');
  return config;
}

export function validateEnvironment(config: ReturnType<typeof readEnvironment>) {
  if (!config.databaseUrl) throw new Error("Falta DATABASE_URL");
  let database: URL;
  try { database = new URL(config.databaseUrl); } catch { throw new Error("DATABASE_URL inválida"); }
  if (!["postgres:", "postgresql:"].includes(database.protocol)) throw new Error("DATABASE_URL debe ser Postgres");
  if (config.isPreview && (!config.previewDatabaseHost || database.hostname.replace(/-pooler(?=\.)/, "") !== config.previewDatabaseHost)) {
    throw new Error("Preview requiere una base aislada que coincida con PREVIEW_DATABASE_HOST");
  }
  if (config.mode === 'demo' && (!config.demoDatabaseHost || database.hostname.replace(/-pooler(?=\.)/, '') !== config.demoDatabaseHost)) throw new Error('Demo requiere una base aislada que coincida con DEMO_DATABASE_HOST');
  if (Boolean(config.reviewDriverPhone) !== Boolean(config.reviewDriverCode) || (config.reviewDriverCode && !/^\d{6}$/.test(config.reviewDriverCode))) throw new Error('REVIEW_DRIVER_PHONE y REVIEW_DRIVER_CODE de seis dígitos deben configurarse juntos');
  if (config.reviewDriverPhone && (!/^\+549\d{10}$/.test(config.reviewDriverPhone) || !config.demoPhones.includes(config.reviewDriverPhone))) throw new Error('REVIEW_DRIVER_PHONE debe estar en DEMO_PHONES y usar formato +549');
  if (config.demoReviewRides && (!config.reviewDriverPhone || !/^\d{4}$/.test(config.reviewRidePin))) throw new Error('Pedidos de revisión requieren cuenta privada y REVIEW_RIDE_PIN de cuatro dígitos');
  if (config.social.googleClientIds.some((id) => !/^[0-9]+-[a-z0-9]+[.]apps[.]googleusercontent[.]com$/.test(id))) throw new Error("GOOGLE_CLIENT_IDS contiene un ID de cliente inválido");
  if (config.social.appleClientIds.some((id) => !/^[A-Za-z0-9.-]{3,155}$/.test(id))) throw new Error("APPLE_CLIENT_IDS contiene un identificador inválido");
  if (!config.secretKey || ((config.isProduction || config.hosted) && config.secretKey.length < 32)) {
    throw new Error("SECRET_KEY requiere al menos 32 caracteres en producción o Vercel");
  }
  if (Boolean(config.reviewPhone) !== Boolean(config.reviewCode) || (config.reviewCode && !/^\d{6}$/.test(config.reviewCode))) {
    throw new Error("REVIEW_PHONE y REVIEW_CODE de seis dígitos deben configurarse juntos");
  }
  if ([config.reviewPhone, ...config.demoPhones].filter(Boolean).some((phone) => !/^\+549\d{10}$/.test(phone))) {
    throw new Error("Los teléfonos de revisión/demo deben usar formato +549 y diez dígitos");
  }
}
