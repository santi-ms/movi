import {createMiddleware} from 'hono/factory';
import {bodyLimit} from 'hono/body-limit';
import {env} from '../env.js';
import {ApiError} from '../lib/errors.js';
import {clientIp,consumeLimits,privateScope} from '../services/usage.js';
export const originAllowed=(origin:string)=>env.corsOrigins.includes(origin)||(!env.isProduction&&/^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(origin));
export const requestSecurity=createMiddleware(async(c,next)=>{
 c.header('X-Content-Type-Options','nosniff');c.header('X-Frame-Options','DENY');c.header('Referrer-Policy','no-referrer');c.header('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 c.header('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'");if(env.hosted)c.header('Strict-Transport-Security','max-age=31536000; includeSubDomains');
 c.header('Cache-Control','no-store');
 const headerBytes=[...c.req.raw.headers].reduce((sum,[k,v])=>sum+k.length+v.length,0);
 if(headerBytes>16384||(c.req.header('Authorization')?.length??0)>4096)throw new ApiError(413,'headers_too_large','Las cabeceras superan el tamaño permitido.');
 const origin=c.req.header('Origin');if(origin&&!originAllowed(origin))throw new ApiError(403,'origin_not_allowed','Origen no permitido.');
 const max=c.req.path==='/v1/driver/documents'?8*1024*1024:32768;
 return bodyLimit({maxSize:max,onError:()=>{throw new ApiError(413,'body_too_large','El contenido supera el tamaño permitido.');}})(c,next);
});
export const requestBudget=createMiddleware(async(c,next)=>{
 if(c.req.method==='OPTIONS'||!c.req.path.startsWith('/v1/'))return next();
 const ip=clientIp(n=>c.req.header(n)),rules=[{key:privateScope('http:ip',ip),seconds:60,maximum:env.httpIpPerMinute}];
 const auth=c.req.header('Authorization');if(auth)rules.push({key:privateScope('http:token',auth.slice(0,4096)),seconds:60,maximum:env.httpTokenPerMinute});
 const family=c.req.path.includes('/otp/')?'otp':c.req.path.startsWith('/v1/places/')||c.req.path==='/v1/quotes'?'maps':c.req.path.startsWith('/v1/ops/')?'ops':null;
 if(family)rules.push({key:privateScope('http:'+family,ip),seconds:60,maximum:family==='otp'?env.httpOtpPerMinute:family==='ops'?env.httpOpsPerMinute:env.mapRequestsPerMinute});
 await consumeLimits(rules);await next();
});
