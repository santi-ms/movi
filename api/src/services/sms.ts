import { env } from '../env.js';
import { sendTwilioSms, smsConfigured } from './sms-adapter.js';

export const smsEnabled = () => smsConfigured(env.twilio);
export const sendOtpSms = (phone: string, code: string, appName = 'MOVI') => sendTwilioSms(env.twilio, phone, code, appName);
