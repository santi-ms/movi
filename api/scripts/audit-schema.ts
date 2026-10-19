import {readdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {assertIntegrationTarget} from './lib/integration-guard.js';
import target from '../integration-target.json' with {type:'json'};
import {auditSchema} from '../db/schema-audit.js';
import {checksum} from '../db/migration-engine.js';
assertIntegrationTarget(process.env,[],target);
const {db}=await import('../src/db.js');const sql=db();
console.log(JSON.stringify(await auditSchema(sql)));
const rows=await sql`select name,checksum from schema_migrations order by name`;
const dir=resolve(import.meta.dirname,'../db/migrations');const files=(await readdir(dir)).filter(f=>f.endsWith('.sql'));
for(const name of files){const row=rows.find(r=>r.name===name);if(!row)throw Error('Migración no registrada: '+name);
  if(row.checksum&&row.checksum!==checksum(await readFile(resolve(dir,name),'utf8')))throw Error('Checksum divergente: '+name);
}
if(rows.some(row=>!files.includes(row.name as string)))throw Error('Hay migraciones registradas sin archivo local');
console.log(`Ledger: ${rows.length} archivos; ${rows.filter(r=>!r.checksum).length} históricos sin checksum (baseline pendiente de revisión, sin inventarlo).`);
