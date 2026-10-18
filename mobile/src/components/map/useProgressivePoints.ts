import { useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import type { LatLng } from '@/lib/types';

const DURATION = 850;

/**
 * Devuelve los puntos de la ruta revelándose de a poco (efecto "se dibuja").
 * Con "Reducir movimiento" activado en el sistema, la ruta aparece completa.
 */
export function useProgressivePoints(points: LatLng[], animateIn: boolean) {
  const reduceMotion = useReducedMotion();
  const animate = animateIn && !reduceMotion;
  const n = points.length;
  const key = n > 0 ? `${n}:${points[0]!.lat}:${points[n - 1]!.lng}` : '';
  const [progress, setProgress] = useState({ key: '', count: 0 });

  useEffect(() => {
    if (!animate || !key) return;
    let frame = 0;
    const startedAt = Date.now();
    const tick = () => {
      const t = Math.min(1, (Date.now() - startedAt) / DURATION);
      const eased = 1 - (1 - t) ** 3;
      setProgress({ key, count: Math.max(2, Math.ceil(eased * n)) });
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [key, animate, n]);

  if (!animate) return points;
  // Ruta nueva: hasta que arranque la animación, no mostramos nada.
  return points.slice(0, progress.key === key ? progress.count : 0);
}
