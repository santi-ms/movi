import type {NeonQueryFunction} from '@neondatabase/serverless';
export async function auditSchema(sql:NeonQueryFunction<false,false>,schema='public'){
  const columns=await sql`select table_name,column_name,data_type,is_nullable from information_schema.columns where table_schema=${schema}`;
  const expected=[['sessions','phone_verified_at','timestamp with time zone','YES'],['driver_sessions','phone_verified_at','timestamp with time zone','YES'],
    ['drivers','app_seen_at','timestamp with time zone','YES'],['rides','paid_amount','numeric','YES'],['users','is_review','boolean','NO'],
    ['driver_accounts','is_review','boolean','NO'],['otp_codes','attempts','integer','NO'],['rides','review_driver_account_id','uuid','YES'],
    ['auth_identities','provider','text','NO'],['auth_identities','subject','text','NO'],['auth_identities','user_id','uuid','YES'],['auth_identities','driver_account_id','uuid','YES'],
    ['users','phone','text','YES'],['driver_accounts','phone','text','YES'],['user_blocks','blocked_by','text','NO'],['driver_mp_accounts','mp_user_id','text','NO'],['payment_checkouts','marketplace_fee_cents','integer','YES'],['private_objects','sealed','text','NO'],['client_errors','fingerprint','text','NO']];
  for(const [table,column,type,nullable] of expected)if(!columns.some(c=>c.table_name===table&&c.column_name===column&&c.data_type===type&&c.is_nullable===nullable))throw Error(`Schema divergente: ${table}.${column}`);
  const indexes=await sql`select indexname,indexdef from pg_indexes where schemaname=${schema}`;
  for(const [index,parts] of [['rides_one_active_idx',['UNIQUE','rider_id','searching','in_progress']],['rides_driver_one_active_idx',['UNIQUE','driver_id','dispatch_mode','in_progress']],['rides_rider_quote_once_idx',['UNIQUE','rider_id','quote_id']],['auth_identities_user_provider_idx',['UNIQUE','user_id','provider']],['auth_identities_driver_provider_idx',['UNIQUE','driver_account_id','provider']]] as const){
    const def=indexes.find(i=>i.indexname===index)?.indexdef as string|undefined;
    if(!def||!parts.every(p=>def.includes(p)))throw Error('Índice divergente: '+index);
  }
  for(const [name,parts] of [['rides_review_account_idx',['review_driver_account_id','IS NOT NULL']],['rides_review_one_pending_idx',['UNIQUE','review_driver_account_id','searching','completed','pending']]] as const){
    const def=indexes.find(i=>i.indexname===name)?.indexdef as string|undefined;
    if(!def||!parts.every(p=>def.includes(p)))throw Error('Índice de revisión divergente: '+name);
  }
  const foreign=await sql`select c.relname as child,k.conname,k.confdeltype from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace
    where n.nspname=${schema} and k.contype='f'`;
  for(const table of ['sessions','driver_sessions','saved_places','private_objects'])if(!foreign.some(f=>f.child===table&&f.confdeltype==='c'))throw Error('Cascada ausente: '+table);
  if(!foreign.some(f=>f.child==='rides'&&f.conname==='rides_review_driver_account_id_fkey'&&f.confdeltype==='c'))throw Error('Cascada privada de revisión ausente');
  const [view]=await sql`select definition from pg_views where schemaname=${schema} and viewname='available_drivers'`;
  if(!view||!['approved','app_seen_at','is_review','location_at'].every(p=>(view.definition as string).includes(p)))throw Error('Vista de despacho divergente');
  return {schema,checkedColumns:expected.length,checkedIndexes:5,checkedCascades:4,dispatchView:true};
}
