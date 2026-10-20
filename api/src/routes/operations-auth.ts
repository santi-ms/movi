import {Hono} from 'hono';
import {z} from 'zod';
import {env} from '../env.js';
import {parseOpsIdentities} from '../config/environment.js';
import {db} from '../db.js';
import {parse,ApiError} from '../lib/errors.js';
import {newSessionToken,sha256} from '../lib/crypto.js';
import {verifyIdToken} from '../services/social.js';
export const operationsAuth=new Hono();

type Role='viewer'|'reviewer'|'admin';

/** Cuenta operativa de la identidad (se crea o se actualiza su rol) y sesión corta; todo junto con la auditoría. */
async function openOperationSession(label:string,role:Role,minutes:number,action:string,reason:string){
 const token=newSessionToken(),sql=db();
 const result=await sql.transaction(q=>[
  q`select pg_advisory_xact_lock(hashtextextended(${label},0))`,
  q`with found as(update operation_accounts set role=${role} where label=${label} and disabled_at is null returning id),
   made as(insert into operation_accounts(label,role) select ${label},${role} where not exists(select 1 from operation_accounts where label=${label}) returning id),
   account as(select id from found union all select id from made),
   session as(insert into operation_sessions(account_id,token_hash,expires_at) select id,${sha256(token)},now()+${`${minutes} minutes`}::interval from account returning account_id),
   logged as(insert into operation_audit(actor_id,action,target_id,reason) select account_id,${action},account_id,${reason} from session)
   select account_id as id from session`
 ]);
 if(!result[1]?.length)throw new ApiError(403,'forbidden','Operador deshabilitado.');
 return {token,expiresIn:minutes*60,account:{...result[1]![0],role}};
}

const loginBody=z.object({provider:z.enum(['google','apple']),idToken:z.string().max(12000),nonce:z.string().max(200).optional()});

operationsAuth.post('/social',async c=>{
 const real=env.opsLoginEnabled;
 const test=env.opsTestBootstrap&&env.mode==='test'&&!env.hosted;
 if(!real&&!test)throw new ApiError(503,'ops_login_disabled','Acceso de operación no habilitado.');
 const body=parse(loginBody,await c.req.json());

 if(real){
  // Ingreso real: solo Google, con el ID de cliente web del panel, un nonce propio y un token recién emitido.
  if(body.provider!=='google')throw new ApiError(400,'ops_provider_unsupported','Para entrar a operación se usa una cuenta de Google.');
  if(!body.nonce||body.nonce.length<16)throw new ApiError(400,'validation','Falta el nonce de la solicitud.');
  const identity=await verifyIdToken('google',body.idToken,body.nonce,{audiences:env.opsGoogleClientIds,maxAgeS:300});
  const entry=parseOpsIdentities(env.opsLoginIdentities).find(a=>a.subject===identity.subject);
  if(!entry){
   // Sin datos personales ni el token: solo que hubo un intento con una identidad no autorizada.
   console.warn(JSON.stringify({event:'ops_login_denied',reason:'identity_not_allowed',subjectHash:sha256(identity.subject).slice(0,12)}));
   throw new ApiError(403,'forbidden','Identidad no autorizada para operación.');
  }
  return c.json(await openOperationSession('google:'+sha256('google:'+entry.subject),entry.role,env.opsSessionMinutes,'operator.login','Ingreso de operador con Google'));
 }

 // Ensayo local (OPS_TEST_BOOTSTRAP, solo MOVI_ENV=test): no cambia.
 const identity=await verifyIdToken(body.provider,body.idToken,body.nonce);
 let allowed:unknown;try{allowed=JSON.parse(env.opsTestIdentities);}catch{throw new ApiError(503,'ops_login_disabled','Falta configurar acceso de prueba.');}
 const entries=parse(z.array(z.object({provider:z.enum(['google','apple']),subject:z.string().min(1).max(255),role:z.enum(['viewer','reviewer','admin'])})).max(10),allowed);
 const entry=entries.find(a=>a.provider===identity.provider&&a.subject===identity.subject);
 if(!entry)throw new ApiError(403,'forbidden','Identidad no autorizada para operación.');
 return c.json(await openOperationSession('test-social:'+sha256(identity.provider+':'+identity.subject),entry.role,60,'operator.test_login','Acceso de prueba por identidad autorizada'));
});
