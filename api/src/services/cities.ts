import { db } from "../db.js";
import { env } from "../env.js";
import { haversine, type LatLng } from "../lib/geo.js";

export type City = { id: string; name: string; province: string; covered: boolean };

type CityRow = {
  id: string;
  name: string;
  province: string;
  center_lat: number;
  center_lng: number;
  radius_km: string;
  is_fallback: boolean;
};



async function activeCities() {
  const rows = (await db()`
    select c.id,c.name,c.province,v.center_lat,v.center_lng,v.radius_km,c.is_fallback from cities c
    join lateral(select * from coverage_versions cv where cv.city_id=c.id and cv.effective_at<=clock_timestamp() order by cv.effective_at desc limit 1) v on true where c.is_active and v.enabled
  `) as CityRow[];
  return rows;
}

/**
 * Ciudad que atiende un punto. Con COVERAGE_MODE=open, fuera de cobertura se
 * usan las tarifas generales para no bloquear pruebas; en strict devuelve null.
 */
export async function resolveCity(point: LatLng): Promise<City | null> {
  const rows = await activeCities();
  let best: CityRow | null = null;
  let bestDistance = Infinity;
  for (const row of rows) {
    if (row.is_fallback) continue;
    const d = haversine(point, { lat: row.center_lat, lng: row.center_lng });
    if (d <= Number(row.radius_km) * 1000 && d < bestDistance) {
      best = row;
      bestDistance = d;
    }
  }
  if (best) return { id: best.id, name: best.name, province: best.province, covered: true };
  if (env.coverageMode === "strict") return null;
  const fallback = rows.find((r) => r.is_fallback);
  return fallback ? { id: fallback.id, name: fallback.name, province: fallback.province, covered: false } : null;
}
