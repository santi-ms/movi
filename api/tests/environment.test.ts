import assert from "node:assert/strict";
import { test } from "node:test";
import { readEnvironment, validateEnvironment } from "../src/config/environment.js";

test("producción tiene defaults seguros, incluso preview Vercel", () => {
  for (const source of [{ NODE_ENV: "production" }, { VERCEL_ENV: "preview" }]) {
    const env = readEnvironment(source);
    assert.equal(env.mode, "production");
    assert.equal(env.otpDevMode, false);
    assert.equal(env.simulatedDrivers, false);
    assert.equal(env.driverAutoApprove, false);
    assert.equal(env.simTimeScale, 1);
    assert.equal(env.coverageMode, "strict");
    assert.equal(env.secretKey, "");
  }
});
test("producción rechaza cada bandera de desarrollo y velocidad alterada", () => {
  for (const key of ["OTP_DEV_MODE", "SIMULATED_DRIVERS", "DRIVER_AUTO_APPROVE"]) {
    assert.throws(() => readEnvironment({ MOVI_ENV: "production", [key]: "true" }));
  }
  assert.throws(() => readEnvironment({ MOVI_ENV: "production", SIM_TIME_SCALE: "4" }));
});
test("Vercel y runtime production no pueden etiquetarse como desarrollo o test", () => {
  for (const mode of ["development", "test"]) {
    assert.throws(() => readEnvironment({ MOVI_ENV: mode, VERCEL_ENV: "preview" }));
    assert.throws(() => readEnvironment({ MOVI_ENV: mode, NODE_ENV: "production" }));
  }
});
test("valores inválidos no se interpretan silenciosamente", () => {
  for (const source of [{ MOVI_ENV: "prod" }, { OTP_DEV_MODE: "treu" }, { COVERAGE_MODE: "all" }, { SIM_TIME_SCALE: "zero" }]) {
    assert.throws(() => readEnvironment(source));
  }
});
test("demo es explícito y requiere teléfonos permitidos", () => {
  assert.throws(() => readEnvironment({ MOVI_ENV: "demo" }));
  assert.equal(readEnvironment({ MOVI_ENV: "demo", DEMO_PHONES: "+5491100000000" }).mode, "demo");
});
test("validación de arranque exige conexión, secreto fuerte y revisión coherente", () => {
  const valid = { MOVI_ENV: "production", DATABASE_URL: "postgres://user:pass@db.example/movi", SECRET_KEY: "a".repeat(32) };
  assert.doesNotThrow(() => validateEnvironment(readEnvironment(valid)));
  for (const override of [{ DATABASE_URL: "" }, { DATABASE_URL: "https://db.example" }, { SECRET_KEY: "short" }, { REVIEW_PHONE: "+5491100000000" }, { REVIEW_PHONE: "+5491100000000", REVIEW_CODE: "12" }]) {
    assert.throws(() => validateEnvironment(readEnvironment({ ...valid, ...override })));
  }
});
test("preview no arranca sin base aislada explícita o si el host difiere", () => {
  const source = { VERCEL_ENV: "preview", DATABASE_URL: "postgres://u:p@ep-test-pooler.example/movi_test", SECRET_KEY: "a".repeat(32) };
  assert.throws(() => validateEnvironment(readEnvironment(source)));
  assert.throws(() => validateEnvironment(readEnvironment({ ...source, PREVIEW_DATABASE_HOST: "ep-main.example" })));
  assert.doesNotThrow(() => validateEnvironment(readEnvironment({ ...source, PREVIEW_DATABASE_HOST: "ep-test.example" })));
});

test("ingreso con Google y Apple: Apple usa el Bundle ID por defecto y Google solo si se configura", () => {
  const env = readEnvironment({ NODE_ENV: "production" });
  assert.deepEqual(env.social.appleClientIds, ["ar.movi.app"]);
  assert.deepEqual(env.social.googleClientIds, []);
  const set = readEnvironment({ NODE_ENV: "production", GOOGLE_CLIENT_IDS: "1-a.apps.googleusercontent.com, 2-b.apps.googleusercontent.com", APPLE_CLIENT_IDS: "ar.movi.app" });
  assert.deepEqual(set.social.googleClientIds, ["1-a.apps.googleusercontent.com", "2-b.apps.googleusercontent.com"]);
});
test("los IDs de cliente con formato raro se rechazan al validar", () => {
  const base = { MOVI_ENV: "development", DATABASE_URL: "postgres://u:p@ep-x.example/movi" };
  assert.doesNotThrow(() => validateEnvironment(readEnvironment({ ...base, GOOGLE_CLIENT_IDS: "123-abc.apps.googleusercontent.com" })));
  assert.throws(() => validateEnvironment(readEnvironment({ ...base, GOOGLE_CLIENT_IDS: "cualquier-cosa" })));
  assert.throws(() => validateEnvironment(readEnvironment({ ...base, APPLE_CLIENT_IDS: "ar movi app" })));
});
test("la clave de pruebas del ingreso social no existe en produccion, demo ni Vercel", () => {
  const key = Buffer.from("-----BEGIN PUBLIC KEY-----").toString("base64");
  assert.ok(readEnvironment({ MOVI_ENV: "development", SOCIAL_TEST_KEY_B64: key }).social.testPublicKey.startsWith("-----BEGIN"));
  assert.throws(() => readEnvironment({ MOVI_ENV: "production", SOCIAL_TEST_KEY_B64: key }));
  assert.throws(() => readEnvironment({ MOVI_ENV: "demo", DEMO_PHONES: "+5491100000090", SOCIAL_TEST_KEY_B64: key }));
  assert.throws(() => readEnvironment({ VERCEL_ENV: "preview", MOVI_ENV: "production", SOCIAL_TEST_KEY_B64: key }));
});

test("el celular verificado se exige solo si se pide, y siempre en demo", () => {
  assert.equal(readEnvironment({ NODE_ENV: "production" }).requireVerifiedPhone, false);
  assert.equal(readEnvironment({ NODE_ENV: "production", REQUIRE_VERIFIED_PHONE: "true" }).requireVerifiedPhone, true);
  assert.equal(readEnvironment({ MOVI_ENV: "demo", DEMO_PHONES: "+5491100000090" }).requireVerifiedPhone, true);
  assert.throws(() => readEnvironment({ NODE_ENV: "production", REQUIRE_VERIFIED_PHONE: "si" }));
});

test("el ingreso real de operadores está apagado y se valida de forma estricta", () => {
  const good = { NODE_ENV: "production", OPS_LOGIN_ENABLED: "true", OPS_GOOGLE_CLIENT_IDS: "111111111111-panel.apps.googleusercontent.com", OPS_LOGIN_IDENTITIES: JSON.stringify([{ provider: "google", subject: "123456789012345678901", role: "admin" }]) };
  assert.equal(readEnvironment({ NODE_ENV: "production" }).opsLoginEnabled, false);
  assert.equal(readEnvironment({ NODE_ENV: "production" }).opsSessionMinutes, 60);
  assert.equal(readEnvironment(good).opsLoginEnabled, true);
  assert.throws(() => readEnvironment({ ...good, OPS_GOOGLE_CLIENT_IDS: "" }));
  assert.throws(() => readEnvironment({ ...good, OPS_LOGIN_IDENTITIES: "[]" }));
  assert.throws(() => readEnvironment({ MOVI_ENV: "development", OPS_LOGIN_ENABLED: "true", OPS_GOOGLE_CLIENT_IDS: good.OPS_GOOGLE_CLIENT_IDS, OPS_LOGIN_IDENTITIES: good.OPS_LOGIN_IDENTITIES }));
  assert.throws(() => readEnvironment({ ...good, OPS_SESSION_MINUTES: "2000" }));
  assert.throws(() => readEnvironment({ ...good, OPS_LOGIN_ENABLED: "si" }));
});
