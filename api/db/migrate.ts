import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";

/**
 * Aplica en orden los .sql de db/migrations que todavía no figuran en
 * schema_migrations. Cada archivo corre en una sola transacción.
 */
const url = process.env.DATABASE_URL;
if (!url) throw new Error("Falta DATABASE_URL en .env");
const sql = neon(url);

const dir = join(import.meta.dirname, "migrations");
const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
const applied = new Set(
  (await sql`select name from schema_migrations`).map((r) => r.name as string),
);

for (const file of files) {
  if (applied.has(file)) {
    console.log(`= ${file} (ya aplicada)`);
    continue;
  }
  const text = await readFile(join(dir, file), "utf8");
  const statements = splitStatements(text);
  await sql.transaction([
    ...statements.map((s) => sql.query(s)),
    sql`insert into schema_migrations (name) values (${file})`,
  ]);
  console.log(`+ ${file} (${statements.length} sentencias)`);
}

console.log("Migraciones al día.");

function splitStatements(text: string): string[] {
  return text
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}
