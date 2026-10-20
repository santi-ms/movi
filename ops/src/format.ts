const TZ = 'America/Argentina/Buenos_Aires';

const peso = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 });
const pesoRound = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
const number = new Intl.NumberFormat('es-AR');
const dateTime = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short', timeZone: TZ });
const dateOnly = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeZone: TZ });

/** Los importes de la API vienen en centavos enteros (a veces como texto, porque la base devuelve bigint). */
export function money(cents: number | string | null | undefined, round = false): string {
  if (cents === null || cents === undefined || cents === '') return '—';
  const value = Number(cents) / 100;
  if (!Number.isFinite(value)) return '—';
  return (round ? pesoRound : peso).format(value);
}

export function count(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  return Number.isFinite(n) ? number.format(n) : '—';
}

export function when(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : dateTime.format(d);
}

export function day(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : dateOnly.format(d);
}

export function seconds(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const s = Math.round(Number(value));
  if (!Number.isFinite(s)) return '—';
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return rest ? `${m} min ${rest} s` : `${m} min`;
}

export function percent(ratio: number | string | null | undefined): string {
  if (ratio === null || ratio === undefined || ratio === '') return '—';
  const n = Number(ratio);
  return Number.isFinite(n) ? `${(n * 100).toFixed(n >= 0.1 ? 0 : 1)} %` : '—';
}

export function km(meters: number | string | null | undefined): string {
  if (meters === null || meters === undefined || meters === '') return '—';
  const n = Number(meters);
  return Number.isFinite(n) ? `${(n / 1000).toFixed(1)} km` : '—';
}

/** Fecha local de Argentina (AAAA-MM-DD), que es lo que esperan los filtros de la API. */
export function isoDay(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  return parts;
}

export function daysAgo(n: number): string {
  return isoDay(new Date(Date.now() - n * 86_400_000));
}

/** Algunos importes (viajes) vienen en pesos con decimales como texto, por ejemplo "4650.00". */
export function pesos(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  return Number.isFinite(n) ? money(Math.round(n * 100)) : '—';
}

export const shortId = (id: string | null | undefined) => (id ? id.slice(0, 8) : '—');
