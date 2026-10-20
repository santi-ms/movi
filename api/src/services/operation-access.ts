import type {NeonQueryPromise} from '@neondatabase/serverless';
import {db} from '../db.js';
import {ApiError,unauthorized,conflict,notFound} from '../lib/errors.js';
import {DISPATCH_LOCK} from './dispatch.js';
export type Actor={id:string;role:'viewer'|'reviewer'|'admin';sessionId:string};
export type OpsEnv={Variables:{actor:Actor}};
export function requireOps(actor:Actor,roles:Actor['role'][]=['reviewer','admin']){
 if(!roles.includes(actor.role))throw new ApiError(403,'forbidden','Tu rol no permite esta acción.');
}
export async function opsAtomic(actor:Actor,queries:NeonQueryPromise<false,false,Record<string,unknown>[]>[],roles:Actor['role'][]=['reviewer','admin']){
 requireOps(actor,roles);const sql=db();
 try{return await sql.transaction([
   sql`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
   sql`select ops_assert_session(${actor.sessionId}::uuid,${roles}::text[])`,...queries
 ]);}catch(e){if(e&&typeof e==='object'&&'code'in e){if(e.code==='42501')throw unauthorized('La sesión operativa cambió.');if(e.code==='23505')throw conflict('El recurso ya existe.','resource_conflict');if(e.code==='23503')throw notFound('Recurso relacionado no encontrado');}throw e;}
}
export function audit(actor:Actor,action:string,target:string|null,reason:string){return db()`insert into operation_audit(actor_id,action,target_id,reason) values(${actor.id},${action},${target}::uuid,${reason}) returning id`;}
export const maskPhone=(phone:unknown)=>typeof phone==='string'?'••••'+phone.slice(-4):null;
