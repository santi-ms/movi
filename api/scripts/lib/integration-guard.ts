import type { EnvironmentSource } from "../../src/config/environment.js";

function databaseHost(url: string) {
  try {
    const parsed = new URL(url);
    if (!["postgres:", "postgresql:"].includes(parsed.protocol)) throw new Error();
    return parsed.hostname.toLowerCase().replace(/-pooler(?=\.)/, "");
  } catch { throw new Error("La configuración de base de pruebas no es válida"); }
}

/** El destino conocido se fija en integration-target.json, sin credenciales. */
export function assertIntegrationTarget(source: EnvironmentSource, protectedUrls: string[], target: { branchId: string; hostname: string; databaseName: string }) {
  if (source.MOVI_ENV !== "test" || source.NODE_ENV === "production" || source.VERCEL || source.VERCEL_ENV) {
    throw new Error("Las pruebas requieren MOVI_ENV=test local, fuera de Vercel");
  }
  if (!source.DATABASE_URL || !source.TEST_DATABASE_HOST) {
    throw new Error("Configurá DATABASE_URL y TEST_DATABASE_HOST en .env.test.local");
  }
  const host = databaseHost(source.DATABASE_URL);
  if (source.TEST_BRANCH_ID !== target.branchId || host !== target.hostname || decodeURIComponent(new URL(source.DATABASE_URL).pathname.slice(1)) !== target.databaseName || host !== source.TEST_DATABASE_HOST.toLowerCase().replace(/-pooler(?=\.)/, "")) {
    throw new Error("La base de pruebas no coincide con la rama autorizada");
  }
  if (protectedUrls.filter(Boolean).some((url) => databaseHost(url) === host)) {
    throw new Error("Se rechazó ejecutar pruebas contra la base de desarrollo/producción compartida");
  }
  return host;
}
