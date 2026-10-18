// Formatos en castellano rioplatense, sin depender de Intl (consistente en todos los motores).

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const thousands = (n: number) => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** 4.012 */
export const count = (n: number) => thousands(n);
/** "1 viaje" / "2 viajes" */
export const plural = (n: number, one: string, many: string) => `${thousands(n)} ${n === 1 ? one : many}`;

/** $4.650 */
export const money = (n: number) => `${n < 0 ? '-' : ''}$${thousands(n)}`;

/** 2,3 km · 850 m */
export function distance(m: number) {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(m < 10_000 ? 1 : 0).replace('.', ',')} km`;
}

/** 7 min · 1 h 05 min */
export function duration(s: number) {
  const min = Math.max(1, Math.round(s / 60));
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

/** Minutos redondeados hacia arriba para ETAs ("Llega en 3 min"). */
export const etaMinutes = (s: number) => Math.max(1, Math.ceil(s / 60));

const pad = (n: number) => String(n).padStart(2, '0');

/** 18:42 */
export const clock = (d: Date | string) => {
  const date = typeof d === 'string' ? new Date(d) : d;
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** 17 oct · 18:42 */
export function shortDateTime(iso: string) {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]!.slice(0, 3)} · ${clock(d)}`;
}

/** Sábado 17 de octubre */
export function longDate(iso: string) {
  const d = new Date(iso);
  const day = DAYS[d.getDay()]!;
  return `${day[0]!.toUpperCase()}${day.slice(1)} ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

/** Octubre 2026 (o "Este mes") para agrupar el historial. */
export function monthLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) return 'Este mes';
  const m = MONTHS[d.getMonth()]!;
  return `${m[0]!.toUpperCase()}${m.slice(1)} ${d.getFullYear()}`;
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 6) return 'Buenas noches';
  if (h < 13) return 'Buen día';
  if (h < 20) return 'Buenas tardes';
  return 'Buenas noches';
}

// Códigos de área de 3 dígitos de las ciudades más grandes; el resto del país usa 4.
const AREA_3 = new Set(
  '221 223 230 236 237 249 260 261 263 264 266 280 291 294 297 299 336 341 342 343 345 348 351 353 358 362 364 370 376 379 380 381 383 385 387 388'.split(' '),
);

/** +54 9 3755 12-3456 a partir de E.164. */
export function prettyPhone(e164: string) {
  const d = e164.replace(/\D/g, '').replace(/^549/, '');
  if (d.length !== 10) return e164;
  const areaLen = d.startsWith('11') ? 2 : AREA_3.has(d.slice(0, 3)) ? 3 : 4;
  const area = d.slice(0, areaLen);
  const rest = d.slice(areaLen);
  return `+54 9 ${area} ${rest.slice(0, rest.length - 4)}-${rest.slice(-4)}`;
}

/** Formatea lo que el usuario escribe: "3764 123456". */
export function typingPhone(digits: string) {
  const d = digits.replace(/\D/g, '').slice(0, 10);
  if (d.length <= 4) return d;
  return `${d.slice(0, 4)} ${d.slice(4)}`;
}

export const initials = (first?: string | null, last?: string | null) =>
  `${(first ?? '').trim()[0] ?? ''}${(last ?? '').trim()[0] ?? ''}`.toUpperCase() || 'M';

export const fullName = (first?: string | null, last?: string | null) => [first, last].filter(Boolean).join(' ');
