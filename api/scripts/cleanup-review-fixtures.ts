import {assertIntegrationTarget} from './lib/integration-guard.js';
import target from '../integration-target.json' with {type:'json'};
assertIntegrationTarget(process.env,[],target);
const {db}=await import('../src/db.js');const sql=db();
// Exact signature of test-review-rides.ts, within Codex's reserved phone range.
// Run only after that suite has stopped; never touch the private review account.
const phones=Array.from({length:20},(_,i)=>`+54911000000${30+i}`);
const rows=await sql`select a.id,d.id as driver_id from driver_accounts a join drivers d on d.id=a.driver_id
  where a.phone=any(${phones}::text[]) and d.first_name='Fixture' and d.last_name='Revisión'
    and d.vehicle_make='Demo' and d.vehicle_model='Demo' and d.plate='ZZ 999 ZZ'`;
if(rows.length>9)throw Error('Más fixtures de las esperadas; revisar procedencia antes de borrar.');
const accounts=rows.map(r=>r.id as string),drivers=rows.map(r=>r.driver_id as string);
await sql.transaction(q=>[
  q`select pg_advisory_xact_lock(hashtextextended('movi:dispatch:v1',0))`,
  q`delete from rides where review_driver_account_id=any(${accounts}::uuid[])`,
  q`delete from driver_accounts where id=any(${accounts}::uuid[])`,
  q`delete from drivers where id=any(${drivers}::uuid[])`,
]);
console.log(`${rows.length} fixtures de revisión recuperadas; no se usan OTP ni cuentas ajenas.`);
