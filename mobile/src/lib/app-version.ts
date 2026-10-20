/**
 * Versión de la app ("x.y.z") y comparación con la mínima que exige la API. Es la misma regla que api/src/lib/app-version.ts:
 * cualquier cosa que no sea x.y.z se considera desconocida y no se bloquea nada. Parte pura, probada en scripts/test-app-version.mts.
 */
export type Version = readonly [number, number, number];

export function parseVersion(value: unknown): Version | null {
  if (typeof value !== 'string') return null;
  const m = /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/.exec(value.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** true solo si las dos versiones son válidas y `version` es menor que `minimum` (se compara número por número). */
export function isOlder(version: unknown, minimum: unknown): boolean {
  const v = parseVersion(version);
  const m = parseVersion(minimum);
  if (!v || !m) return false;
  for (let i = 0; i < 3; i++) {
    if (v[i]! !== m[i]!) return v[i]! < m[i]!;
  }
  return false;
}
