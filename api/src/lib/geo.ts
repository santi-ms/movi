export type LatLng = { lat: number; lng: number };

const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export function haversine(a: LatLng, b: LatLng) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function bearing(a: LatLng, b: LatLng) {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

/** Punto a `distance` metros de `origin` en dirección `bearingDeg`. */
export function offset(origin: LatLng, distance: number, bearingDeg: number): LatLng {
  const d = distance / R;
  const b = rad(bearingDeg);
  const lat1 = rad(origin.lat);
  const lng1 = rad(origin.lng);
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b));
  const lng2 = lng1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
  return { lat: deg(lat2), lng: deg(lng2) };
}

/** Posición y rumbo a una fracción (0..1) del recorrido, medida por distancia. */
export function pointAlong(path: LatLng[], fraction: number): { point: LatLng; heading: number } {
  const first = path[0];
  if (!first) throw new Error("Ruta vacía");
  if (path.length === 1) return { point: first, heading: 0 };

  const f = Math.min(1, Math.max(0, fraction));
  const segments: number[] = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const len = haversine(path[i - 1]!, path[i]!);
    segments.push(len);
    total += len;
  }

  let target = total * f;
  for (let i = 0; i < segments.length; i++) {
    const len = segments[i]!;
    const a = path[i]!;
    const b = path[i + 1]!;
    if (target <= len || i === segments.length - 1) {
      const t = len === 0 ? 0 : Math.min(1, target / len);
      return {
        point: { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t },
        heading: bearing(a, b),
      };
    }
    target -= len;
  }
  const last = path[path.length - 1]!;
  return { point: last, heading: bearing(path[path.length - 2]!, last) };
}

/**
 * Cuánto falta recorrer de `path` estando en `at`: proyecta la posición sobre el
 * tramo más cercano y suma lo que queda desde ahí (más el desvío hasta la ruta).
 */
export function remainingAlong(path: LatLng[], at: LatLng): { remainingM: number; totalM: number } {
  if (path.length < 2) {
    const d = path[0] ? haversine(at, path[0]) : 0;
    return { remainingM: d, totalM: d };
  }
  const k = Math.cos(rad(at.lat));
  const xy = (p: LatLng) => ({ x: rad(p.lng) * k * R, y: rad(p.lat) * R });
  const lens: number[] = [];
  for (let i = 1; i < path.length; i++) lens.push(haversine(path[i - 1]!, path[i]!));
  const totalM = lens.reduce((a, b) => a + b, 0);

  const p = xy(at);
  let best = { dist: Infinity, seg: 0, t: 0 };
  for (let i = 0; i < lens.length; i++) {
    const a = xy(path[i]!);
    const b = xy(path[i + 1]!);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    const dist = Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
    if (dist < best.dist) best = { dist, seg: i, t };
  }
  let remainingM = lens[best.seg]! * (1 - best.t) + best.dist;
  for (let i = best.seg + 1; i < lens.length; i++) remainingM += lens[i]!;
  return { remainingM, totalM };
}

export function decodePolyline(encoded: string, precision = 5): LatLng[] {
  const factor = 10 ** precision;
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    for (const axis of ["lat", "lng"] as const) {
      let result = 0;
      let shift = 0;
      let byte: number;
      do {
        byte = encoded.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === "lat") lat += delta;
      else lng += delta;
    }
    points.push({ lat: lat / factor, lng: lng / factor });
  }
  return points;
}

export function encodePolyline(points: LatLng[], precision = 5): string {
  const factor = 10 ** precision;
  let out = "";
  let prevLat = 0;
  let prevLng = 0;
  const encode = (value: number) => {
    let v = value < 0 ? ~(value << 1) : value << 1;
    let chunk = "";
    while (v >= 0x20) {
      chunk += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
      v >>= 5;
    }
    return chunk + String.fromCharCode(v + 63);
  };
  for (const p of points) {
    const lat = Math.round(p.lat * factor);
    const lng = Math.round(p.lng * factor);
    out += encode(lat - prevLat) + encode(lng - prevLng);
    prevLat = lat;
    prevLng = lng;
  }
  return out;
}

/** Generador pseudoaleatorio reproducible (mulberry32). */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
