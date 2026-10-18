import { useEffect, useRef, useState } from 'react';

import { shortestAngle } from '@/lib/geo';
import type { LatLng } from '@/lib/types';

type Pose = LatLng & { heading: number };

/**
 * Desliza suavemente una posición hacia la última recibida del servidor
 * (cada ~2 s), para que el auto avance continuo y no "salte" en el mapa.
 */
export function useGlide(target: Pose | null, duration = 1900): Pose | null {
  const [pose, setPose] = useState<Pose | null>(null);
  const current = useRef<Pose | null>(null);

  const lat = target?.lat;
  const lng = target?.lng;
  const heading = target?.heading;

  useEffect(() => {
    if (lat === undefined || lng === undefined || heading === undefined) {
      current.current = null;
      return;
    }
    const to = { lat, lng, heading };
    const start = current.current ?? to;
    const dHeading = shortestAngle(start.heading, to.heading);
    const startedAt = Date.now();
    let frame = 0;
    let lastPaint = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - startedAt) / duration);
      const next = {
        lat: start.lat + (to.lat - start.lat) * t,
        lng: start.lng + (to.lng - start.lng) * t,
        heading: (start.heading + dHeading * Math.min(1, t * 2.5) + 360) % 360,
      };
      current.current = next;
      const now = Date.now();
      // ~30 fps alcanza para un auto y cuida la batería.
      if (now - lastPaint > 32 || t === 1) {
        lastPaint = now;
        setPose(next);
      }
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [lat, lng, heading, duration]);

  if (!target) return null;
  return pose ?? target;
}
