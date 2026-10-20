import {mapFetch,publicMapFallback} from './map-transport.js';
import { env } from "../env.js";
import { haversine, type LatLng } from "../lib/geo.js";

export type Place = {
  id: string;
  title: string;
  subtitle: string;
  lat?: number;
  lng?: number;
  distanceM?: number;
};

const UA = { "User-Agent": "MOVI/1.0 (movi.ar)" };

export async function autocomplete(query: string, near: LatLng): Promise<Place[]> {
  if (env.googleMapsKey) {
    try {
      return await googleAutocomplete(query, near);
    } catch (err) {
      console.warn(JSON.stringify({event:'places_fallback',provider:'google'}));
    }
  }
  if(!publicMapFallback())return [];
  try{return await photonSearch(query, near);}catch{return [];}
}

export async function details(id: string): Promise<Place | null> {
  if (id.startsWith("osm:")) {
    const [lat, lng, ...rest] = id.slice(4).split(",");
    const a=Number(lat),b=Number(lng);
    if(!Number.isFinite(a)||Math.abs(a)>90||!Number.isFinite(b)||Math.abs(b)>180)return null;
    try{return {id,title:decodeURIComponent(rest.join(','))||'Ubicación',subtitle:'',lat:a,lng:b};}catch{return null;}
  }
  if (id.startsWith("google:") && env.googleMapsKey) {
    const placeId = id.slice(7);
    const res = await mapFetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=es`, {
      signal: AbortSignal.timeout(5000),
      headers: { "X-Goog-Api-Key": env.googleMapsKey, "X-Goog-FieldMask": "id,displayName,formattedAddress,location" },
    });
    if (!res.ok) return null;
    const p = (await res.json()) as {
      displayName?: { text?: string };
      formattedAddress?: string;
      location?: { latitude: number; longitude: number };
    };
    if (!p.location) return null;
    return {
      id,
      title: p.displayName?.text ?? p.formattedAddress ?? "Ubicación",
      subtitle: p.formattedAddress ?? "",
      lat: p.location.latitude,
      lng: p.location.longitude,
    };
  }
  return null;
}

export async function reverse(point: LatLng): Promise<Place> {
  const fallback: Place = { id: coordId(point, "Ubicación en el mapa"), title: "Ubicación en el mapa", subtitle: "", ...point };
  try {
    if (env.googleMapsKey) {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${point.lat},${point.lng}&language=es&key=${env.googleMapsKey}`;
      const res = await mapFetch(url, { signal: AbortSignal.timeout(5000) });
      const data = (await res.json()) as {
        results?: { formatted_address: string; address_components: { long_name: string; types: string[] }[] }[];
      };
      const r = data.results?.[0];
      if (r) {
        const get = (t: string) => r.address_components.find((c) => c.types.includes(t))?.long_name;
        const street = [get("route"), get("street_number")].filter(Boolean).join(" ");
        const title = street || r.formatted_address.split(",")[0] || fallback.title;
        const subtitle = [get("locality"), get("administrative_area_level_1")].filter(Boolean).join(", ");
        return { id: coordId(point, title), title, subtitle, ...point };
      }
      return fallback;
    }
    if(!publicMapFallback())return fallback;
    const res = await mapFetch(`https://photon.komoot.io/reverse?lat=${point.lat}&lon=${point.lng}`, {
      signal: AbortSignal.timeout(5000),
      headers: UA,
    });
    const data = (await res.json()) as { features?: PhotonFeature[] };
    const f = data.features?.[0];
    if (!f) return fallback;
    const place = fromPhoton(f, point);
    return { ...place, lat: point.lat, lng: point.lng, id: coordId(point, place.title) };
  } catch {
    return fallback;
  }
}

async function googleAutocomplete(query: string, near: LatLng): Promise<Place[]> {
  const res = await mapFetch("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    signal: AbortSignal.timeout(5000),
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": env.googleMapsKey },
    body: JSON.stringify({
      input: query,
      languageCode: "es",
      regionCode: "ar",
      includedRegionCodes: ["ar"],
      origin: { latitude: near.lat, longitude: near.lng },
      locationBias: { circle: { center: { latitude: near.lat, longitude: near.lng }, radius: 30000 } },
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as {
    suggestions?: {
      placePrediction?: {
        placeId: string;
        distanceMeters?: number;
        structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } };
      };
    }[];
  };
  return (data.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => ({
      id: `google:${p.placeId}`,
      title: p.structuredFormat?.mainText?.text ?? "",
      subtitle: p.structuredFormat?.secondaryText?.text ?? "",
      distanceM: p.distanceMeters,
    }));
}

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    district?: string;
    state?: string;
    countrycode?: string;
  };
};

async function photonSearch(query: string, near: LatLng): Promise<Place[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=${near.lat}&lon=${near.lng}&limit=10&location_bias_scale=0.3`;
  const res = await mapFetch(url, { signal: AbortSignal.timeout(5000), headers: UA });
  if (!res.ok) return [];
  const data = (await res.json()) as { features?: PhotonFeature[] };
  // Primero lo que está en tu ciudad (a menos de 25 km), respetando el orden de relevancia.
  const places = (data.features ?? [])
    .filter((f) => !f.properties.countrycode || f.properties.countrycode === "AR")
    .map((f) => {
      const place = fromPhoton(f);
      return { ...place, distanceM: Math.round(haversine(near, { lat: place.lat!, lng: place.lng! })) };
    });
  const local = places.filter((p) => p.distanceM <= 25_000);
  const far = places.filter((p) => p.distanceM > 25_000);
  return [...local, ...far].slice(0, 8);
}

function fromPhoton(f: PhotonFeature, at?: LatLng): Place {
  const p = f.properties;
  const [lng, lat] = f.geometry.coordinates;
  const street = [p.street, p.housenumber].filter(Boolean).join(" ");
  const title = p.name || street || p.city || "Ubicación";
  const subtitle = [p.name ? street : null, p.district, p.city, p.state].filter(Boolean).join(", ");
  const point = at ?? { lat, lng };
  return { id: coordId(point, title), title, subtitle, lat: point.lat, lng: point.lng };
}

const coordId = (p: LatLng, title: string) => `osm:${p.lat.toFixed(6)},${p.lng.toFixed(6)},${encodeURIComponent(title)}`;
