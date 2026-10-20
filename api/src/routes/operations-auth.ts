import {Hono} from 'hono';
import {z} from 'zod';
import {env} from '../env.js';
import {db} from '../db.js';
import {parse,ApiError} from '../lib/errors.js';
import {newSessionToken,sha256} from '../lib/crypto.js';
import {verifyIdToken} from '../services/social.js';
export const operationsAuth=new Hono();
operationsAuth.post('/social',async c=>{
 if(!env.opsTestBootstrap||env.mode!=='test'||env.hosted)throw new ApiError(503,'ops_login_disabled','Acceso de operación no habilitado.');
 const body=parse(z.object({provider:z.enum(['google','apple']),idToken:z.string().max(12000),nonce:z.string().max(200).optional()}),await c.req.json());
 const identity=await verifyIdToken(body.provider,body.idToken,body.nonce);
 let allowed:unknown;try{allowed=JSON.parse(env.opsTestIdentities);}catch{throw new ApiError(503,'ops_login_disabled','Falta configurar acceso de prueba.');}
 const entries=parse(z.array(z.object({provider:z.enum(['google','apple']),subject:z.string().min(1).max(255),role:z.enum(['viewer','reviewer','admin'])})).max(10),allowed);
 const entry=entries.find(a=>a.provider===identity.provider&&a.subject===identity.subject);
 if(!entry)throw new ApiError(403,'forbidden','Identidad no autorizada para operación.');
 const token=newSessionToken(),sql=db(),label='test-social:'+sha256(identity.provider+':'+identity.subject);
 const result=await sql.transaction(q=>[
  q`select pg_advisory_xact_lock(hashtextextended(${label},0))`,
  q`with found as(update operation_accounts set role=${entry.role} where label=${label} and disabled_at is null returning id),
   made as(insert into operation_accounts(label,role) select ${label},${entry.role} where not exists(select 1 from operation_accounts where label=${label}) returning id),
   account as(select id from found union all select id from made),
   session as(insert into operation_sessions(account_id,token_hash,expires_at) select id,${sha256(token)},now()+interval '1 hour' from account returning account_id),
   logged as(insert into operation_audit(actor_id,action,target_id,reason) select account_id,'operator.test_login',account_id,'Acceso de prueba por identidad autorizada' from session)
   select account_id as id from session`
 ]);if(!result[1]?.length)throw new ApiError(403,'forbidden','Operador deshabilitado.');
 return c.json({token,expiresIn:3600,account:result[1]![0]});
});
