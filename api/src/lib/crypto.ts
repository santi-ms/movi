import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../env.js";

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export const hmac = (value: string) => createHmac("sha256", env.secretKey).update(value).digest("hex");

export const newSessionToken = () => randomBytes(32).toString("base64url");

export const otpCode = () => randomInt(0, 1_000_000).toString().padStart(6, "0");

export const pinCode = () => randomInt(1000, 10_000).toString();

export function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
