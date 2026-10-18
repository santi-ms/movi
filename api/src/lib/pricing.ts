export type RideTypeRow = {
  id: string;
  name: string;
  tagline: string;
  seats: number;
  base_fare: string | number;
  per_km: string | number;
  per_min: string | number;
  min_fare: string | number;
  booking_fee: string | number;
};

/**
 * Precio cerrado: el pasajero ve y paga este monto, sin tarifa dinámica.
 * Se redondea a múltiplos de $50 para que sea fácil pagar en efectivo.
 */
export function priceFor(type: RideTypeRow, distanceM: number, durationS: number) {
  const km = distanceM / 1000;
  const min = durationS / 60;
  const raw = Number(type.base_fare) + Number(type.per_km) * km + Number(type.per_min) * min;
  const total = Math.max(Number(type.min_fare), raw) + Number(type.booking_fee);
  return Math.round(total / 50) * 50;
}

/** Minutos estimados hasta que llega un conductor, por tipo (simulado). */
export function pickupEtaMinutes(rideTypeId: string, seed: number) {
  const base = { moto: 2, auto: 3, remis: 4, xl: 6 }[rideTypeId] ?? 4;
  return base + (seed % 3);
}
