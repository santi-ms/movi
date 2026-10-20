import {mapFetch,publicMapFallback} from './map-transport.js';
import { env } from "../env.js";
import { encodePolyline, haversine, type LatLng } from "../lib/geo.js";

export type Route = { polyline: string; distanceM: number; durationS: number; source: "google" | "osrm" | "estimate" };

/**
 * Ruta por calles. Orden de preferencia:
 *  1. Google Routes API (tráfico real, la mejor cobertura en ciudades chicas)
 *  2. OSRM sobre OpenStreetMap (servidor de demostración: solo desarrollo)
 *  3. Estimación en línea recta, para que nunca falle una cotización
 */
export async function computeRoute(from: LatLng, to: LatLng): Promise<Route> {
  if (env.googleMapsKey) {
    try {
      return await googleRoute(from, to);
    } catch (err) {
      console.warn(JSON.stringify({event:'routing_fallback',provider:'google'}));
    }
  }
  if(publicMapFallback())try {
    return await osrmRoute(from, to);
  } catch (err) {
    console.warn(JSON.stringify({event:'routing_fallback',provider:'osrm'}));
  }
  return estimateRoute(from, to);
}

async function googleRoute(from: LatLng, to: LatLng): Promise<Route> {
  const res = await mapFetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    signal: AbortSignal.timeout(5000),
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": env.googleMapsKey,
      "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline",
    },
    body: JSON.stringify({
      origin: { location: { latLng: { latitude: from.lat, longitude: from.lng } } },
      destination: { location: { latLng: { latitude: to.lat, longitude: to.lng } } },
      travelMode: "DRIVE",
      routingPreference: "TRAFFIC_AWARE",
      languageCode: "es-AR",
      regionCode: "AR",
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as {
    routes?: { distanceMeters?: number; duration?: string; polyline?: { encodedPolyline?: string } }[];
  };
  const r = data.routes?.[0];
  if (!r?.polyline?.encodedPolyline || !Number.isFinite(r.distanceMeters) || r.distanceMeters!<=0 || !Number.isFinite(Number.parseFloat(r.duration??'')) || Number.parseFloat(r.duration??'')<=0) throw new Error("Sin rutas");
  return {
    polyline: r.polyline.encodedPolyline,
    distanceM: r.distanceMeters ?? 0,
    durationS: Number.parseInt(r.duration ?? "0", 10),
    source: "google",
  };
}

async function osrmRoute(from: LatLng, to: LatLng): Promise<Route> {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=polyline`;
  const res = await mapFetch(url, { signal: AbortSignal.timeout(5000), headers: { "User-Agent": "MOVI/1.0" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { routes?: { geometry: string; distance: number; duration: number }[] };
  const r = data.routes?.[0];
  if (!r || !Number.isFinite(r.distance) || r.distance<=0 || !Number.isFinite(r.duration) || r.duration<=0 || typeof r.geometry!=='string') throw new Error("Sin rutas");
  return { polyline: r.geometry, distanceM: Math.round(r.distance), durationS: Math.round(r.duration), source: "osrm" };
}

export function estimateRoute(from: LatLng, to: LatLng): Route {
  const distanceM = Math.round(haversine(from, to) * 1.35);
  const speedMs = 25_000 / 3600; // 25 km/h promedio urbano
  return {
    polyline: encodePolyline([from, to]),
    distanceM,
    durationS: Math.max(60, Math.round(distanceM / speedMs)),
    source: "estimate",
  };
}
