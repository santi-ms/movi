import { db } from "../db.js";
import { env } from "../env.js";
import { hmac, otpCode, safeEqual } from "../lib/crypto.js";
import { ApiError, badRequest } from "../lib/errors.js";
import { normalizeArPhone } from "../lib/phone.js";
import { sendOtpSms, smsEnabled } from "./sms.js";

/**
 * Login por celular compartido por las dos apps (pasajero y conductor): el
 * código es del número, no de la app, así que una misma persona puede usar ambas.
 */
const OTP_TTL_MIN = 5;
const OTP_MAX_ATTEMPTS = 5;
const OTP_MAX_PER_10_MIN = 4;
const RESEND_AFTER_S = 30;

export async function startOtp(rawPhone: string, appName = "MOVI") {
  const phone = normalizeArPhone(rawPhone);
  const isReview = Boolean(env.reviewPhone) && phone === env.reviewPhone;

  if (env.mode === "demo" && !env.demoPhones.includes(phone)) {
    throw new ApiError(403, "demo_phone_required", "Este entorno solo admite cuentas de prueba autorizadas.");
  }
  if (!isReview && !smsEnabled() && !env.otpDevMode) {
    throw new ApiError(501, "sms_not_configured", "El envío de SMS no está configurado.");
  }

  const [recent] = (await db()`
    select count(*)::int as n, max(created_at) as last from otp_codes
    where phone = ${phone} and created_at > now() - interval '10 minutes'
  `) as { n: number; last: string | null }[];
  if (recent && recent.n >= OTP_MAX_PER_10_MIN) {
    throw new ApiError(429, "too_many_codes", "Pediste muchos códigos. Probá de nuevo en unos minutos.");
  }
  if (recent?.last && Date.now() - new Date(recent.last).getTime() < RESEND_AFTER_S * 1000) {
    throw new ApiError(429, "resend_too_soon", `Esperá ${RESEND_AFTER_S} segundos para pedir otro código.`);
  }

  const code = isReview ? env.reviewCode : otpCode();
  await db()`insert into otp_codes (phone, code_hash, expires_at)
    values (${phone}, ${hmac(`${phone}:${code}`)}, now() + ${`${OTP_TTL_MIN} minutes`}::interval)`;

  let channel: "sms" | "dev" | "review" = "dev";
  if (isReview) channel = "review";
  else if (smsEnabled()) {
    await sendOtpSms(phone, code, appName);
    channel = "sms";
  } else if (!env.otpDevMode) {
    throw new ApiError(501, "sms_not_configured", "El envío de SMS no está configurado.");
  }

  return {
    phone,
    channel,
    resendAfterS: RESEND_AFTER_S,
    expiresInS: OTP_TTL_MIN * 60,
    // Solo en desarrollo, para poder entrar sin SMS reales.
    devCode: channel === "dev" ? code : undefined,
  };
}

/** Valida y consume el código. Devuelve el celular normalizado (E.164). */
export async function consumeOtp(rawPhone: string, code: string): Promise<string> {
  const phone = normalizeArPhone(rawPhone);
  if (env.mode === "demo" && !env.demoPhones.includes(phone)) {
    throw new ApiError(403, "demo_phone_required", "Este entorno solo admite cuentas de prueba autorizadas.");
  }
  const [otp] = (await db()`
    select id, code_hash, attempts from otp_codes
    where phone = ${phone} and consumed_at is null and expires_at > now()
    order by created_at desc limit 1
  `) as { id: string; code_hash: string; attempts: number }[];
  if (!otp) throw badRequest("El código venció. Pedí uno nuevo.", "otp_expired");
  if (otp.attempts >= OTP_MAX_ATTEMPTS) throw new ApiError(429, "otp_locked", "Demasiados intentos. Pedí un código nuevo.");

  if (!safeEqual(otp.code_hash, hmac(`${phone}:${code}`))) {
    await db()`update otp_codes set attempts = attempts + 1 where id = ${otp.id}`;
    throw badRequest("El código no es correcto.", "otp_invalid");
  }
  await db()`update otp_codes set consumed_at = now() where id = ${otp.id}`;
  return phone;
}
