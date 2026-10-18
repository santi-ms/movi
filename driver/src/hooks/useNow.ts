import { useEffect, useState } from 'react';

/** Hora actual que se refresca sola (para cuentas regresivas y horarios de llegada). */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
