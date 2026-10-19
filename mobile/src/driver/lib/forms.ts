import type { ProfileInput } from './types';

export function argentinaPhone(input: string) {
  const digits = input.replace(/\D/g, '');
  const local = digits.startsWith('549') && digits.length === 13 ? digits.slice(3) : digits;
  return /^\d{10}$/.test(local) ? `+549${local}` : null;
}

export function profileError(form: ProfileInput, needsPhone = false): string | null {
  if (!form.firstName.trim() || !form.lastName.trim()) return 'Completá tu nombre y apellido.';
  if (needsPhone && !argentinaPhone(form.phone ?? '')) return 'Ingresá un celular de contacto válido: código de área y número, sin 0 ni 15.';
  if (!form.vehicle.make.trim() || !form.vehicle.model.trim() || !form.vehicle.color.trim()) return 'Completá la marca, el modelo y el color del vehículo.';
  const plate = form.vehicle.plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^([A-Z]{2}\d{3}[A-Z]{2}|[A-Z]{3}\d{3}|[A-Z]\d{3}[A-Z]{3}|\d{3}[A-Z]{3})$/.test(plate)) return 'Revisá la patente. Por ejemplo: AB 123 CD, ABC 123 o A123BCD.';
  return null;
}

/** Día operativo en Argentina, independiente de la zona horaria del teléfono. */
export function argentinaDay(offset = 0, now = new Date()) {
  const at = new Date(now.getTime() - 3 * 3600_000 + offset * 86400_000);
  return at.toISOString().slice(0, 10);
}
