import type { LatLng } from './types';

export function decodePolyline(encoded: string, precision = 5): LatLng[] {
  const factor = 10 ** precision;
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    points.push({ lat: lat / factor, lng: lng / factor });
  }
  return points;
}

export function haversine(a: LatLng, b: LatLng) {
  const R = 6_371_000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Diferencia angular más corta (para rotar el auto sin dar la vuelta entera). */
export function shortestAngle(from: number, to: number) {
  return ((((to - from) % 360) + 540) % 360) - 180;
}

/** Recorta la ruta desde el punto más cercano a `from` (lo que falta recorrer). */
export function remainingPath(path: LatLng[], from: LatLng): LatLng[] {
  if (path.length < 2) return path;
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < path.length; i++) {
    const d = haversine(path[i]!, from);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return [from, ...path.slice(best + 1)];
}

/**
 * Acerca el punto a la calle: lo lleva al punto más cercano de la ruta si está a menos de `maxM` metros.
 * El GPS puede caer dentro de una manzana o un edificio (adentro de una casa, rebotes entre construcciones) y el auto
 * se dibujaría arriba de un edificio; la ruta sale del mapa de calles, así que el punto queda sobre la calle.
 * Más lejos que eso (por ejemplo, el conductor se salió de la ruta) se devuelve el punto original.
 */
export function snapToPath<T extends LatLng>(point: T | null, path: LatLng[], maxM = 60): T | null {
  if (!point || path.length < 2) return point;
  const mPerDegLat = 110_540;
  const mPerDegLng = 111_320 * Math.cos((point.lat * Math.PI) / 180);
  const toXY = (p: LatLng) => ({ x: (p.lng - point.lng) * mPerDegLng, y: (p.lat - point.lat) * mPerDegLat });
  let best: { x: number; y: number; d: number } | null = null;
  for (let i = 0; i < path.length - 1; i++) {
    const a = toXY(path[i]!);
    const b = toXY(path[i + 1]!);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / len2));
    const x = a.x + t * dx;
    const y = a.y + t * dy;
    const d = Math.hypot(x, y);
    if (!best || d < best.d) best = { x, y, d };
  }
  if (!best || best.d > maxM) return point;
  return { ...point, lat: point.lat + best.y / mPerDegLat, lng: point.lng + best.x / mPerDegLng };
}

export const toMapCoord = (p: LatLng) => ({ latitude: p.lat, longitude: p.lng });

/** Normaliza una ruta a un cuadro WxH (para miniaturas en SVG del historial). */
export function sketchPath(points: LatLng[], w: number, h: number, pad = 6) {
  if (points.length === 0) return { d: '', start: { x: 0, y: 0 }, end: { x: 0, y: 0 } };
  const xs = points.map((p) => p.lng * Math.cos((p.lat * Math.PI) / 180));
  const ys = points.map((p) => -p.lat);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const sx = (w - pad * 2) / span;
  const sy = (h - pad * 2) / span;
  const s = Math.min(sx, sy);
  const offX = (w - (maxX - minX) * s) / 2;
  const offY = (h - (maxY - minY) * s) / 2;
  const proj = (i: number) => ({ x: offX + (xs[i]! - minX) * s, y: offY + (ys[i]! - minY) * s });
  const d = points.map((_, i) => `${i === 0 ? 'M' : 'L'}${proj(i).x.toFixed(1)},${proj(i).y.toFixed(1)}`).join(' ');
  return { d, start: proj(0), end: proj(points.length - 1) };
}
