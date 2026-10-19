import { createHash } from 'node:crypto';
import type { NeonQueryFunction } from '@neondatabase/serverless';

export const checksum=(text:string)=>createHash('sha256').update(text.replaceAll('\r\n','\n')).digest('hex');
/** Separa SQL respetando strings, identificadores, comentarios anidados y cuerpos $tag$. */
export function splitStatements(text:string) {
  const out:string[]=[];let part='',quote='',dollar='',block=0,line=false,escape=false;
  for(let i=0;i<text.length;i++){
    const c=text[i]!,n=text[i+1];
    if(line){if(c==='\n'){line=false;part+='\n';}continue;}
    if(block){if(c==='/'&&n==='*'){block++;i++;}else if(c==='*'&&n==='/'){block--;i++;}continue;}
    if(dollar){if(text.startsWith(dollar,i)){part+=dollar;i+=dollar.length-1;dollar='';}else part+=c;continue;}
    if(quote){part+=c;if(c===quote){if(n===quote){part+=n;i++;}else quote='';}else if(c==='\\'&&escape&&n!==undefined){part+=n;i++;}continue;}
    if(c==='-'&&n==='-'){line=true;i++;part+=' ';continue;}
    if(c==='/'&&n==='*'){block=1;i++;part+=' ';continue;}
    if(c==="'"||c==='"'){quote=c;escape=c==="'"&&/[eE]/.test(text[i-1]??'')&&!/[\w$]/.test(text[i-2]??'');part+=c;continue;}
    if(c==='$'){const match=text.slice(i).match(/^\$(?:[A-Za-z_][A-Za-z_0-9]*)?\$/);if(match){dollar=match[0];part+=dollar;i+=dollar.length-1;continue;}}
    if(c===';'){if(part.trim())out.push(part.trim());part='';}else part+=c;
  }
  if(quote||dollar||block) throw Error('SQL incompleto: string, comentario o cuerpo sin cerrar');
  if(part.trim())out.push(part.trim());return out;
}

export type Migration={name:string;text:string};
const ident=(schema:string)=>{if(!/^(public|qa_migration_[a-f0-9]+)$/.test(schema))throw Error('Schema de migración no autorizado');return '"'+schema+'"';};
const literal=(value:string)=>"'"+value.replaceAll("'","''")+"'";
export async function prepareLedger(sql:NeonQueryFunction<false,false>,schema='public'){
  const name=ident(schema);
  await sql.transaction(q=>[
    q`select pg_advisory_xact_lock(hashtextextended(${'migration:'+schema},0))`,
    sql.query(`create table if not exists ${name}.schema_migrations(name text primary key,applied_at timestamptz not null default now(),checksum text)`),
    sql.query(`alter table ${name}.schema_migrations add column if not exists checksum text`),
  ]);
}
export async function applyMigration(sql:NeonQueryFunction<false,false>,migration:Migration,schema='public'){
  const name=ident(schema),hash=checksum(migration.text);
  if(!/^\d{3}_[a-z0-9_]+\.sql$/.test(migration.name))throw Error('Nombre de migración inválido');
  const body=splitStatements(migration.text).join(';\n')+';';
  const tag='$movi_'+hash.slice(0,16)+'$';
  if(body.includes(tag))throw Error('Delimitador reservado en migración');
  const file=literal(migration.name),sum=literal(hash);
  // El IF se evalúa en la segunda sentencia, después de adquirir el bloqueo.
  // No se ejecuta DDL por segunda vez si otro migrador acaba de aplicarlo.
  const block=`do ${tag} begin
    if exists(select 1 from ${name}.schema_migrations where name=${file} and checksum is not null and checksum<>${sum}) then
      raise exception 'migration_checksum_mismatch';
    end if;
    if not exists(select 1 from ${name}.schema_migrations where name=${file}) then
      ${body}
      insert into ${name}.schema_migrations(name,checksum) values(${file},${sum});
    end if;
  end; ${tag}`;
  await sql.transaction(q=>[
    q`select pg_advisory_xact_lock(hashtextextended(${'migration:'+schema},0))`,
    sql.query(`set local search_path to ${name}, public`),
    sql.query(block),
  ]);
}
