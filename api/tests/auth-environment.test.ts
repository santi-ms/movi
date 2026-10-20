import assert from "node:assert/strict";
import { test } from "node:test";

// Un host inexistente garantiza que estas respuestas se resuelven antes de consultar SQL.
process.env.MOVI_ENV = "demo";
process.env.DEMO_PHONES = "+5491100000000";
process.env.DATABASE_URL = "postgres://test:test@unreachable.invalid/movi";
process.env.DEMO_DATABASE_HOST = 'unreachable.invalid';
process.env.SECRET_KEY = "test-key-with-at-least-thirty-two-characters";
process.env.TWILIO_ACCOUNT_SID = "";
process.env.TWILIO_AUTH_TOKEN = "";
process.env.TWILIO_FROM = "";
delete process.env.REVIEW_PHONE;
delete process.env.REVIEW_CODE;
const {setLimitConsumerForTests}=await import('../src/services/usage.js');
setLimitConsumerForTests(async()=>{}); // Auth unit tests replace only the quota dependency; distributed limits have their own integration test.
const { app } = await import("../src/api.js");
const { env } = await import("../src/env.js");

test("demo rechaza ingreso y verificación de números ajenos en ambas apps antes de SQL", async () => {
  for (const prefix of ["/v1/auth", "/v1/driver/auth"]) {
    for (const route of ["start", "verify"]) {
      const response = await app.request(`${prefix}/otp/${route}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: "11 2222 2222", code: "123456" }),
      });
      assert.equal(response.status, 403);
      const body = await response.json();
      assert.equal(body.error.code, "demo_phone_required");
      assert.equal(body.devCode, undefined);
    }
  }
});
test("producción sin SMS devuelve error configurado, sin crear OTP ni devolver código", async () => {
  env.mode = "production";
  env.otpDevMode = false;
  try {
    for (const prefix of ["/v1/auth", "/v1/driver/auth"]) {
      const response = await app.request(`${prefix}/otp/start`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone: "11 2222 2222" }),
      });
      assert.equal(response.status, 501);
      const body = await response.json();
      assert.equal(body.error.code, "sms_not_configured");
      assert.equal(body.devCode, undefined);
    }
  } finally { env.mode = "demo"; env.otpDevMode = true; }
});
