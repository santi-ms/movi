import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { parseEnv } from "node:util";
import { spawnSync } from "node:child_process";
import { assertIntegrationTarget } from "./lib/integration-guard.js";
import target from "../integration-target.json" with { type: "json" };

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const file = resolve(root, ".env.test.local");
if (!existsSync(file)) throw new Error("Falta api/.env.test.local: seguí docs/ENTORNOS.md");
const vars = parseEnv(readFileSync(file, "utf8"));
const protectedUrls = [".env", ".env.production"].flatMap((name) => {
  const path = resolve(root, name);
  return existsSync(path) ? [parseEnv(readFileSync(path, "utf8")).DATABASE_URL ?? ""] : [];
});
const childEnv = { ...process.env, ...vars };
assertIntegrationTarget(childEnv, protectedUrls, target);
const scripts: Record<string, string> = { passenger: "scripts/smoke.ts", driver: "scripts/smoke-driver.ts", migrate: "db/migrate.ts", 'driver-ui': 'scripts/driver-ui-fixture.ts', otp: 'scripts/test-otp.ts', sessions: 'scripts/test-session-bridge.ts', consistency: 'scripts/test-consistency.ts', operator: 'scripts/prepare-operator.ts', migrations: 'scripts/test-migrations.ts', schema: 'scripts/audit-schema.ts', privacy: 'scripts/test-privacy-http.ts', social: 'scripts/test-social.ts' };
scripts.review = 'scripts/test-review-rides.ts';
scripts.operations = 'scripts/test-operations.ts';
scripts['review-cleanup'] = 'scripts/cleanup-review-fixtures.ts';
const script = scripts[process.argv[2] ?? ""];
if (!script) throw new Error("Elegí passenger, driver, migrate, driver-ui o social");
console.log(`Entorno aislado: ${target.branchId}. Ejecutando ${script}.`);
const args = ['driver-ui','operator'].includes(process.argv[2] ?? '') ? process.argv.slice(3) : [];
const result = spawnSync(process.execPath, ["--import", "tsx", script, ...args], { cwd: root, env: childEnv, stdio: "inherit" });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
