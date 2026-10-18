import { env } from "../env.js";

export const smsEnabled = () => Boolean(env.twilio.accountSid && env.twilio.authToken && env.twilio.from);

/** Envía el código por SMS con Twilio. Para WhatsApp, usá TWILIO_FROM="whatsapp:+1..." */
export async function sendOtpSms(phone: string, code: string, appName = "MOVI") {
  const { accountSid, authToken, from } = env.twilio;
  const to = from.startsWith("whatsapp:") ? `whatsapp:${phone}` : phone;
  const body = new URLSearchParams({
    To: to,
    From: from,
    Body: `Tu código de ${appName} es ${code}. No lo compartas con nadie.`,
  });
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  if (!res.ok) throw new Error(`Twilio respondió ${res.status}`);
}
