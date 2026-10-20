type Counter={requests:number;errors:number;totalMs:number;maxMs:number};
const counters=new Map<string,Counter>();
export function countRequest(method:string,route:string,status:number,ms:number){const key=method+' '+route;const old=counters.get(key)??{requests:0,errors:0,totalMs:0,maxMs:0};old.requests++;old.errors+=status>=500?1:0;old.totalMs+=ms;old.maxMs=Math.max(old.maxMs,ms);if(counters.size<300||counters.has(key))counters.set(key,old);}
export const telemetrySnapshot=()=>({scope:'process_since_boot',routes:Object.fromEntries([...counters].map(([k,v])=>[k,{...v,averageMs:v.totalMs/v.requests}]))});
