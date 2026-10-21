import {Hono} from 'hono';
import {z} from 'zod';
import {db} from '../db.js';
import {errorFingerprint,scrubText} from '../lib/error-report.js';
import {ApiError,parse} from '../lib/errors.js';
import {requireOps,type OpsEnv} from '../services/operation-access.js';
import {clientIp,consumeLimits,privateScope} from '../services/usage.js';

/**
 * Errores de la app en el teléfono. La ruta es pública (el error puede ocurrir antes de iniciar sesión) y por eso:
 * no guarda quién la llamó, limpia el texto, tiene límites por IP, por error repetido y globales, y ante un límite
 * responde 202 igual para que la app no reintente en bucle.
 */
export const clientErrors=new Hono();
export const operationClientErrors=new Hono<OpsEnv>();

/** Límites por ventana. Se exportan para que las pruebas los ajusten sin gastar el cupo compartido de la base. */
export const errorLimits={ipHour:60,ipDay:200,fingerprintHour:20,globalDay:20000};

const reportSchema=z.object({
 kind:z.enum(['js_error','render_error','unhandled_rejection','other']).default('other'),
 fatal:z.boolean().default(false),
 message:z.string().trim().min(1).max(1000),
 stack:z.string().max(8000).optional(),
 route:z.string().max(200).optional(),
 mode:z.enum(['rider','driver','unknown']).default('unknown'),
 platform:z.enum(['ios','android','web','unknown']).default('unknown'),
 appVersion:z.string().regex(/^\d{1,3}\.\d{1,3}\.\d{1,3}$/).optional(),
}).strict();

clientErrors.post('/',async c=>{
 const b=parse(reportSchema,await c.req.json());
 const message=scrubText(b.message,500),stack=b.stack?scrubText(b.stack,4000):null;
 const route=b.route?scrubText(b.route.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,':id'),120):null;
 const fingerprint=errorFingerprint(b.kind,message,stack),ip=clientIp(n=>c.req.header(n));
 try{
  await consumeLimits([
   {key:privateScope('err:ip',ip),seconds:3600,maximum:errorLimits.ipHour},
   {key:privateScope('err:ip',ip),seconds:86400,maximum:errorLimits.ipDay},
   {key:'err:fp:'+fingerprint,seconds:3600,maximum:errorLimits.fingerprintHour},
   {key:'err:global',seconds:86400,maximum:errorLimits.globalDay},
  ]);
 }catch(e){if(e instanceof ApiError&&e.status===429)return c.json({ok:true,stored:false},202);throw e;}
 await db()`insert into client_errors(mode,platform,app_version,kind,fatal,message,stack,route,fingerprint)
  values(${b.mode},${b.platform},${b.appVersion??null},${b.kind},${b.fatal},${message},${stack},${route},${fingerprint})`;
 // Sin scheduler: de vez en cuando, quien reporta también poda lo que pasó los 30 días.
 if(Math.random()<0.02)await db()`delete from client_errors where created_at<now()-interval '30 days'`;
 return c.json({ok:true,stored:true},202);
});

/** Errores agrupados (el mismo error repetido cuenta una vez) de los últimos días, para el panel de operación. */
operationClientErrors.get('/client-errors',async c=>{
 requireOps(c.get('actor'),['viewer','reviewer','admin']);
 const {days}=parse(z.object({days:z.coerce.number().int().min(1).max(30).default(7)}),c.req.query());
 const items=await db()`
  select fingerprint,kind,mode,platform,max(message) as message,max(stack) as stack,
    (array_agg(app_version order by created_at desc))[1] as app_version,(array_agg(route order by created_at desc))[1] as route,
    count(*)::int as count,bool_or(fatal) as fatal,min(created_at) as first_at,max(created_at) as last_at
  from client_errors where created_at>now()-make_interval(days=>${days})
  group by fingerprint,kind,mode,platform order by max(created_at) desc limit 50`;
 c.header('Cache-Control','no-store');
 return c.json({days,items:items.map(r=>({fingerprint:r.fingerprint,kind:r.kind,mode:r.mode,platform:r.platform,message:r.message,stack:r.stack,appVersion:r.app_version,
  route:r.route,count:r.count,fatal:r.fatal,firstAt:new Date(r.first_at as string).toISOString(),lastAt:new Date(r.last_at as string).toISOString()}))});
});
