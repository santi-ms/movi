import { createHmac, timingSafeEqual } from 'node:crypto';

export function validPaymentSignature(secret: string, signature: string, requestId: string, dataId: string, now = Date.now()) {
  const parts = Object.fromEntries(signature.split(',').map((part) => part.trim().split('=')));
  if (!secret || !requestId || !/^[a-zA-Z0-9_-]+$/.test(dataId) || !/^\d{10,13}$/.test(parts.ts ?? '') || !/^[a-f0-9]{64}$/i.test(parts.v1 ?? '')) return false;
  const ts = Number(parts.ts);
  const timestampMs = ts > 1e12 ? ts : ts * 1000;
  if (Math.abs(now - timestampMs) > 300_000) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${parts.ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest();
  return timingSafeEqual(expected, Buffer.from(parts.v1!, 'hex'));
}
