export type Version = readonly [number, number, number];

/** Solo "x.y.z" (la versión visible de la app). Cualquier otra cosa se considera desconocida y no se exige nada. */
export function parseVersion(value: unknown): Version | null {
  if (typeof value !== 'string') return null;
  const m = /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/.exec(value.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Compara número por número (1.10.0 es mayor que 1.9.0, no se compara como texto). */
export function compareVersions(a: Version, b: Version): -1 | 0 | 1 {
  for (let i = 0; i < 3; i++) {
    const d = a[i]! - b[i]!;
    if (d) return d < 0 ? -1 : 1;
  }
  return 0;
}

/** true solo si las dos versiones son válidas y `version` es menor que `minimum`. */
export function isOlder(version: unknown, minimum: unknown): boolean {
  const v = parseVersion(version);
  const m = parseVersion(minimum);
  return Boolean(v && m && compareVersions(v, m) < 0);
}
