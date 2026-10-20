import {env} from '../env.js';
import {ResilientJsonTransport} from '../lib/resilient-transport.js';
import {recordProviderUsage} from './usage.js';
const transports=new Map<string,ResilientJsonTransport>();
export async function mapFetch(url:string,init:RequestInit={}){
 const host=new URL(url).hostname,provider=host.endsWith('googleapis.com')?'google':host==='router.project-osrm.org'?'osrm':'photon';
 const operation=host==='routes.googleapis.com'||provider==='osrm'?'route':'places',key=provider+':'+operation;
 let t=transports.get(key);if(!t){t=new ResilientJsonTransport((...args)=>globalThis.fetch(...args),{timeoutMs:provider==='photon'?6500:provider==='osrm'?3500:2000,retries:provider==='photon'?0:1,cacheMs:provider==='google'?0:30000,failureThreshold:4,cooldownMs:30000},f=>recordProviderUsage(provider,operation,f));transports.set(key,t);}
 return Response.json(await t.json(url,init));
}
export const publicMapFallback=()=>!env.isProduction||env.allowPublicMapFallback;
