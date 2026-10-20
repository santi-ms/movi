import {createHash} from 'node:crypto';
export interface JsonTransport{json(url:string,init?:RequestInit):Promise<unknown>}
export class ResilientJsonTransport implements JsonTransport{
 private cache=new Map<string,{at:number;value:unknown}>();private failures=0;private openUntil=0;
 constructor(private readonly fetcher:typeof fetch,private readonly options:{timeoutMs:number;retries:number;cacheMs:number;failureThreshold:number;cooldownMs:number},private readonly report:(failed:boolean)=>Promise<void>=async()=>{},private readonly now=Date.now){}
 async json(url:string,init:RequestInit={}){
  const k=createHash('sha256').update(url+String(init.body??'')).digest('hex'),cached=this.cache.get(k);
  if(cached&&this.now()-cached.at<this.options.cacheMs)return structuredClone(cached.value);
  if(this.openUntil>this.now())throw Error('circuit_open');
  let last:unknown;
  for(let attempt=0;attempt<=this.options.retries;attempt++){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),this.options.timeoutMs);
   try{
    const request=async()=>{const r=await this.fetcher(url,{...init,signal:controller.signal});if(!r.ok)throw Error(r.status===429||r.status>=500?'retryable':'provider_rejected');return r.json();};
    // Race also bounds transports which ignore AbortSignal; body consumption is inside the deadline.
    const timeout=new Promise<never>((_,reject)=>controller.signal.addEventListener('abort',()=>reject(Error('provider_timeout')),{once:true}));
    const value=await Promise.race([request(),timeout]);await this.report(false);this.failures=0;
    if(this.options.cacheMs>0){for(const [id,v] of this.cache)if(this.now()-v.at>=this.options.cacheMs)this.cache.delete(id);if(this.cache.size>=200)this.cache.delete(this.cache.keys().next().value!);this.cache.set(k,{at:this.now(),value});}return structuredClone(value);
   }catch(e){last=e;await this.report(true);this.failures++;if(this.failures>=this.options.failureThreshold){this.openUntil=this.now()+this.options.cooldownMs;break;}if(e instanceof Error&&e.message==='provider_rejected')break;
    if(attempt<this.options.retries)await new Promise(resolve=>setTimeout(resolve,50*2**attempt));
   }finally{clearTimeout(timer);}
  }throw last;
 }
}
