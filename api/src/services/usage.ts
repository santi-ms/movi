import {isIP} from 'node:net';
import {db} from '../db.js';
import {env} from '../env.js';
import {hmac} from '../lib/crypto.js';
import {ApiError} from '../lib/errors.js';
export type Limit={key:string;seconds:number;maximum:number};
export function clientIp(header:(name:string)=>string|undefined){const raw=env.hosted?header('x-vercel-forwarded-for')?.split(',')[0]?.trim():undefined;return raw&&isIP(raw)?raw:'unknown';}
export const privateScope=(kind:string,value:string)=>kind+':'+hmac(kind+':'+value);
let testConsumer:((rules:Limit[])=>Promise<void>)|undefined;
export function setLimitConsumerForTests(fn:(rules:Limit[])=>Promise<void>){if(!process.env.NODE_TEST_CONTEXT||env.hosted)throw Error('Unit test injection only');testConsumer=fn;}
export async function consumeLimits(rules:Limit[]){if(testConsumer)return testConsumer(rules);try{await db()`select consume_limits(${JSON.stringify(rules)}::jsonb)`;}catch(e){if((e as any).code==='P0001')throw new ApiError(429,'usage_limit','Alcanzaste el límite temporal. Probá más tarde.');throw e;}}
export async function providerQuota(group:string,ip:string,account?:string|null){const maximum=env.mapRequestsPerMinute;
 await consumeLimits([{key:privateScope(group+':ip',ip),seconds:60,maximum},...(account?[{key:privateScope(group+':account',account),seconds:60,maximum:Math.max(1,Math.floor(maximum/2))}]:[])]);}
export async function recordProviderUsage(provider:string,operation:string,failed:boolean){const cost=provider==='google'?env.googleQueryMicrousd:null;
 await db()`insert into provider_usage(day,provider,operation,attempts,failures,estimated_microusd) values(current_date,${provider},${operation},1,${failed?1:0},${cost})
 on conflict(day,provider,operation) do update set attempts=provider_usage.attempts+1,failures=provider_usage.failures+excluded.failures,estimated_microusd=case when excluded.estimated_microusd is null then null else coalesce(provider_usage.estimated_microusd,0)+excluded.estimated_microusd end`;}
