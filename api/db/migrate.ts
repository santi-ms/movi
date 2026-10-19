import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";
import { assertIntegrationTarget } from "../scripts/lib/integration-guard.js";
import target from "../integration-target.json" with { type: "json" };
import { prepareLedger,applyMigration,checksum } from './migration-engine.js';

/**
 * Aplica en orden los .sql de db/migrations que todavía no figuran en
 * schema_migrations. Cada archivo corre en una sola transacción.
 */
const url = process.env.DATABASE_URL;
if (!url) throw new Error("Falta DATABASE_URL en .env");
if (process.env.MOVI_ENV === "test") {
  assertIntegrationTarget(process.env, [], target);
} else if (!process.env.MIGRATION_DATABASE_HOST || new URL(url).hostname !== process.env.MIGRATION_DATABASE_HOST) {
  throw new Error("Para migrar fuera de pruebas, fijá MIGRATION_DATABASE_HOST al host exacto del destino revisado");
}
const direct=new URL(url);
if(direct.hostname.includes('-pooler.')){
  if(process.env.MOVI_ENV!=='test')throw Error('Migraciones requieren conexión directa, no pooler.');
  // Solo el endpoint fijo de QA ya validado; no altera archivos ni destinos remotos.
  direct.hostname=direct.hostname.replace(/-pooler(?=\.)/,'');
  assertIntegrationTarget({...process.env,DATABASE_URL:direct.href},[],target);
}
const sql = neon(direct.href);

const dir = join(import.meta.dirname, "migrations");
const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

await prepareLedger(sql);
const applied = new Set(
  (await sql`select name from schema_migrations`).map((r) => r.name as string),
);
for(const name of applied)if(!files.includes(name))throw Error('El ledger contiene una migración sin archivo local: '+name);

for (const file of files) {
  if (applied.has(file)) {
    const [row]=await sql`select checksum from schema_migrations where name=${file}`;
    const text=await readFile(join(dir,file),'utf8');
    if(row?.checksum && row.checksum!==checksum(text))throw Error('Checksum de migración aplicada no coincide: '+file);
    console.log(`= ${file} (${row?.checksum ? 'checksum verificado':'histórica sin checksum; no se inventa baseline'})`);
    continue;
  }
  const text = await readFile(join(dir, file), "utf8");
  await applyMigration(sql,{name:file,text});
  console.log(`+ ${file} (transacción/checksum verificados)`);
}

console.log("Migraciones al día.");
