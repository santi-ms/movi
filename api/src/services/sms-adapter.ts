import { ApiError } from '../lib/errors.js';

export type SmsConfig = { accountSid: string; authToken: string; from: string; messagingServiceSid?: string;statusCallback?:string };
export const smsConfigured = (config: SmsConfig) => Boolean(config.accountSid && config.authToken && (config.from || config.messagingServiceSid));

/** Aceptado por el proveedor no significa entregado al teléfono. Sin reintento automático. */
export async function sendTwilioSms(config: SmsConfig, phone: string, code: string, appName: string, fetcher: typeof fetch = fetch) {
  await sendTwilioMessage(config,phone,code,appName,fetcher);
  return {provider:'twilio' as const,accepted:true as const};
}
export async function sendTwilioMessage(config: SmsConfig, phone: string, code: string, appName: string, fetcher: typeof fetch = fetch) {
  if (!smsConfigured(config)) throw new ApiError(501, 'sms_not_configured', 'El envío de SMS no está configurado.');
  if (!/^AC[0-9a-f]{32}$/i.test(config.accountSid) || config.from.startsWith('whatsapp:')) throw new ApiError(502, 'sms_provider_error', 'No pudimos enviar el SMS. Contactá a soporte.');
  const body = new URLSearchParams({ To: phone, Body: `Tu codigo de ${appName} es ${code}. No lo compartas con nadie.` });
  if(config.statusCallback)body.set('StatusCallback',config.statusCallback);
  if (config.messagingServiceSid) body.set('MessagingServiceSid', config.messagingServiceSid);
  else body.set('From', config.from);
  try {
    const response = await fetcher(`https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages.json`, {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body,
    });
    if (!response.ok) throw new ApiError(response.status === 429 || response.status >= 500 ? 503 : 502, 'sms_provider_error', 'No pudimos enviar el SMS. Esperá unos segundos e intentá de nuevo.');
    const message = await response.json() as { sid?: string; status?: string };
    if (!/^SM[0-9a-f]{32}$/i.test(message?.sid ?? '') || !['accepted', 'queued', 'sending', 'sent', 'delivered'].includes(message?.status ?? '')) throw new ApiError(502, 'sms_provider_error', 'El proveedor no confirmó el envío. Intentá de nuevo.');
    return { sid:message.sid!,state:message.status! };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name)) throw new ApiError(504, 'sms_timeout', 'El envío tardó demasiado. Esperá unos segundos e intentá de nuevo.');
    throw new ApiError(502, 'sms_unavailable', 'No pudimos contactar al proveedor de SMS. Intentá de nuevo.');
  }
}
