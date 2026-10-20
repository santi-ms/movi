import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {assertIntegrationTarget} from './lib/integration-guard.js';
import target from '../integration-target.json' with {type:'json'};
import {prepareLedger,applyMigration} from '../db/migration-engine.js';
import {auditSchema} from '../db/schema-audit.js';
assertIntegrationTarget(process.env,[],target);
const {db}=await import('../src/db.js');const sql=db();
const schema='qa_migration_'+randomUUID().replaceAll('-','');
if(!/^qa_migration_[a-f0-9]{32}$/.test(schema))throw Error('Schema de fixture inválido');
await sql.query(`create schema "${schema}"`);
try {
  await prepareLedger(sql,schema);
  const dir=resolve(import.meta.dirname,'../db/migrations');
  const files=(await readdir(dir)).filter(n=>n.endsWith('.sql')).sort();
  for(const name of files){
    if(name==='009_accounts_without_phone.sql'){
      await sql.transaction([sql.query(`set local search_path to "${schema}", public`),sql.query(`insert into users(phone,first_name) values('+5491100000037','Migration')`),sql.query(`insert into driver_accounts(phone) values('+5491100000037')`),sql.query(`insert into auth_identities(provider,subject,phone) values('google','migration-fixture','+5491100000037')`)]);
    }
    if(name==='013_operations_privacy.sql'){
      await sql.transaction([
        sql.query(`set local search_path to "${schema}", public`),
        sql.query(`with d as(insert into drivers(first_name,last_name,ride_type,vehicle_make,vehicle_model,vehicle_color,plate) values('Migration','Fixture','auto','QA','QA','Negro','ZZ 999 ZZ') returning id)
          insert into settlement_periods(driver_id,starts_at,ends_at,state,snapshot,checksum,closed_at)
          select id,'2000-01-01','2000-01-08','closed','{"items":[],"totals":{"balanceCents":0}}','fixture-checksum',now() from d`)
      ]);
    }
    await applyMigration(sql,{name,text:await readFile(resolve(dir,name),'utf8')},schema);
    if(name==='009_accounts_without_phone.sql'){
      const [identity]=await sql.query(`select i.user_id=u.id as user_ok,i.driver_account_id=a.id as driver_ok from "${schema}".auth_identities i join "${schema}".users u on u.phone='+5491100000037' join "${schema}".driver_accounts a on a.phone=u.phone where i.subject='migration-fixture'`);
      assert.equal(identity!.user_ok,true);assert.equal(identity!.driver_ok,true);console.log('OK: 009 preserva identidad compartida de esquema 008 poblado.');
    }
  }
  await sql.query(`delete from "${schema}".drivers where id in(select driver_id from "${schema}".settlement_periods)`);
  const [preserved]=await sql.query(`select driver_id,checksum from "${schema}".settlement_periods`);
  assert.equal(preserved!.driver_id,null);assert.equal(preserved!.checksum,'fixture-checksum');
  console.log('OK: 013 conserva liquidación cerrada preexistente y permite eliminar el perfil sin alterar checksum.');
  assert.equal((await sql.query(`select name from "${schema}".schema_migrations`)).length,files.length);
  await auditSchema(sql,schema);
  const indexes=await sql`select indexname from pg_indexes where schemaname=${schema}`;
  for(const index of ['rides_one_active_idx','rides_driver_one_active_idx','rides_rider_quote_once_idx'])assert.ok(indexes.some(r=>r.indexname===index));
  const columns=await sql`select table_name,column_name from information_schema.columns where table_schema=${schema}`;
  for(const [table,column] of [['sessions','phone_verified_at'],['driver_sessions','phone_verified_at'],['drivers','app_seen_at'],['rides','paid_amount'],['users','is_review']])assert.ok(columns.some(r=>r.table_name===table&&r.column_name===column));
  console.log('OK: migraciones completas desde esquema vacío, índices y columnas actuales.');
  const synthetic={name:'900_fixture_atomic.sql',text:'create table fixture_atomic(id int); insert into fixture_atomic values(1);'};
  await Promise.all(Array.from({length:4},()=>applyMigration(sql,synthetic,schema)));
  assert.equal((await sql.query(`select * from "${schema}".fixture_atomic`)).length,1);
  console.log('OK: cuatro migradores simultáneos aplican el archivo una vez.');
  await assert.rejects(()=>applyMigration(sql,{...synthetic,text:synthetic.text+' select 2;'},schema));
  console.log('OK: checksum modificado se rechaza sin volver a ejecutar DDL.');
  await assert.rejects(()=>applyMigration(sql,{name:'901_fixture_fail.sql',text:'create table fixture_fail(id int); select 1/0;'},schema));
  const [missing]=await sql`select to_regclass(${schema+'.fixture_fail'}) as relation`;
  assert.equal(missing!.relation,null);
  assert.equal((await sql.query(`select name from "${schema}".schema_migrations where name='901_fixture_fail.sql'`)).length,0);
  console.log('OK: DDL y registro se revierten juntos si falla una sentencia.');
}finally{
  // Solo el schema aleatorio recién creado en la DB fijada por la guarda.
  await sql.query(`drop schema "${schema}" cascade`);
  const [gone]=await sql`select 1 from pg_namespace where nspname=${schema}`;assert.equal(gone,undefined);
  console.log('Schema de ensayo eliminado; no se revirtió ni borró public.');
}
