import { badRequest } from "./errors.js";

/**
 * Normaliza un celular argentino a E.164 móvil (+549 + 10 dígitos).
 * Acepta "3764 123456", "0376 15 412-3456", "+54 9 376 412 3456", etc.
 * Regla local: código de área sin 0 y número sin 15 suman siempre 10 dígitos.
 */
export function normalizeArPhone(input: string): string {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("549")) digits = digits.slice(3);
  else if (digits.startsWith("54")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);

  if (digits.length === 12) {
    // Formato con "15" después del código de área (2, 3 o 4 dígitos).
    for (const areaLen of [2, 3, 4]) {
      if (digits.slice(areaLen, areaLen + 2) === "15") {
        digits = digits.slice(0, areaLen) + digits.slice(areaLen + 2);
        break;
      }
    }
  }
  if (digits.length === 11 && digits.startsWith("9")) digits = digits.slice(1);

  if (digits.length !== 10) {
    throw badRequest("Revisá el número: código de área sin 0 y número sin 15 (10 dígitos).", "invalid_phone");
  }
  return `+549${digits}`;
}
