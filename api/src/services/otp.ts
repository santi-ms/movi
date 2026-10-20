import {consumeLimits,privateScope} from './usage.js';
import { db } from "../db.js";
import { env } from "../env.js";
import { hmac, otpCode } from "../lib/crypto.js";
import { ApiError, badRequest } from "../lib/errors.js";
import { normalizeArPhone } from "../lib/phone.js";
import { sendOtpSms, smsEnabled } from "./sms.js";
import { isDriverReviewPhone } from './review.js';

/**
 * Login por celular compartido por las dos apps (pasajero y conductor): el
 * código es del número, no de la app, así que una misma persona puede usar ambas.
 */
const OTP_TTL_MIN = 5;
const OTP_MAX_ATTEMPTS = 5;
const OTP_MAX_PER_10_MIN = 4;
const RESEND_AFTER_S = 30;

export async function startOtp(rawPhone: string, appName = "MOVI",ip?:string) {
  const phone = normalizeArPhone(rawPhone);
  const driverReview = isDriverReviewPhone(phone);
  const isReview = driverReview || (Boolean(env.reviewPhone) && phone === env.reviewPhone);

  if (env.mode === "demo" && !env.demoPhones.includes(phone)) {
    throw new ApiError(403, "demo_phone_required", "Este entorno solo admite cuentas de prueba autorizadas.");
  }
  if (!isReview && !smsEnabled() && !env.otpDevMode) {
    throw new ApiError(501, "sms_not_configured", "El envío de SMS no está configurado.");
  }

  if(!isReview&&smsEnabled())await consumeLimits([
    {key:privateScope('sms:phone',phone),seconds:3600,maximum:env.smsPhonePerHour},
    {key:privateScope('sms:phone',phone),seconds:86400,maximum:env.smsPhonePerDay},
    {key:privateScope('sms:ip',ip??'unknown'),seconds:3600,maximum:env.smsIpPerHour},
    {key:privateScope('sms:ip',ip??'unknown'),seconds:86400,maximum:env.smsIpPerDay},
    {key:'sms:global',seconds:86400,maximum:env.smsGlobalPerDay}]);
  const code = driverReview ? env.reviewDriverCode : isReview ? env.reviewCode : otpCode();
  // El bloqueo vive en la transacción, también cuando todavía no hay ninguna fila.
  // La segunda sentencia obtiene un snapshot nuevo después de esperar el bloqueo.
  const [, reservation] = await db().transaction((sql) => [
    sql`select pg_advisory_xact_lock(hashtextextended(${'otp:' + phone}, 0))`,
    sql`with at as (select clock_timestamp() as now), recent as (
      select count(*)::int as n, max(created_at) as last from otp_codes, at
      where phone = ${phone} and created_at > at.now - interval '10 minutes'
    ), inserted as (
      insert into otp_codes (phone, code_hash, expires_at, created_at)
      select ${phone}, ${hmac(`${phone}:${code}`)}, at.now + ${`${OTP_TTL_MIN} minutes`}::interval, at.now
      from recent, at where recent.n < ${OTP_MAX_PER_10_MIN}
        and (recent.last is null or recent.last <= at.now - ${`${RESEND_AFTER_S} seconds`}::interval)
      returning id
    ) select (select id from inserted) as id,
      case when n >= ${OTP_MAX_PER_10_MIN} then 'limit' else 'cooldown' end as blocked from recent`,
  ]);
  const reserved = reservation?.[0] as { id: string | null; blocked: string } | undefined;
  if (!reserved) throw new ApiError(500, 'otp_reservation_failed', 'No pudimos preparar el código. Intentá de nuevo.');
  if (!reserved.id && reserved.blocked === 'limit') {
    throw new ApiError(429, "too_many_codes", "Pediste muchos códigos. Probá de nuevo en unos minutos.");
  }
  if (!reserved.id) {
    throw new ApiError(429, "resend_too_soon", `Esperá ${RESEND_AFTER_S} segundos para pedir otro código.`);
  }

  let channel: "sms" | "dev" | "review" = "dev";
  if (isReview) channel = "review";
  else if (smsEnabled()) {
    try {
      await sendOtpSms(phone, code, appName,reserved.id);
    } catch (error) {
      await db()`update otp_codes set consumed_at = clock_timestamp() where id = ${reserved.id}`;
      throw error;
    }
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
  const hash = hmac(`${phone}:${code}`);
  const [, checked] = await db().transaction((sql) => [
    sql`select pg_advisory_xact_lock(hashtextextended(${'otp:' + phone}, 0))`,
    sql`with latest as (
      select id, code_hash, attempts, consumed_at, expires_at from otp_codes
      where phone = ${phone} order by created_at desc, id desc limit 1
    ), checked as (
      update otp_codes o set attempts = o.attempts + case when o.code_hash <> ${hash} then 1 else 0 end,
        consumed_at = case when o.code_hash = ${hash} then clock_timestamp() else o.consumed_at end
      from latest l where o.id = l.id and l.consumed_at is null and l.expires_at > clock_timestamp()
        and l.attempts < ${OTP_MAX_ATTEMPTS}
      returning o.code_hash
    ) select case
      when not exists (select 1 from latest where consumed_at is null and expires_at > clock_timestamp()) then 'expired'
      when (select attempts from latest) >= ${OTP_MAX_ATTEMPTS} then 'locked'
      when exists (select 1 from checked where code_hash = ${hash}) then 'ok'
      else 'invalid' end as outcome`,
  ]);
  const outcome = checked?.[0]?.outcome;
  if (!outcome) throw new ApiError(500, 'otp_verification_failed', 'No pudimos verificar el código. Intentá de nuevo.');
  if (outcome === 'expired') throw badRequest("El código venció. Pedí uno nuevo.", "otp_expired");
  if (outcome === 'locked') throw new ApiError(429, "otp_locked", "Demasiados intentos. Pedí un código nuevo.");
  if (outcome !== 'ok') {
    throw badRequest("El código no es correcto.", "otp_invalid");
  }
  return phone;
}
