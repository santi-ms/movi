import {bearing,haversine,offset,type LatLng} from './geo.js';
export type RoadCandidate={point:LatLng;heading?:number};
export interface NearestRoadProvider{readonly name:string;nearest(point:LatLng,signal:AbortSignal):Promise<RoadCandidate|null>}
export type DisplayLocation=LatLng&{heading:number;source:string;adjusted:boolean};
const valid=(p:LatLng)=>Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lng)&&Math.abs(p.lng)<=180;
function cell(p:LatLng){const y=Math.round(p.lat*111320/10),cos=Math.max(.01,Math.cos(y*10/111320*Math.PI/180));return y+':'+Math.round(p.lng*111320*cos/10);}
export class RoadSnapper{
 private cache=new Map<string,{at:number;pending:Promise<RoadCandidate|null>}>();
 constructor(private readonly provider:NearestRoadProvider|null,private readonly quota:()=>Promise<void>=async()=>{},private readonly options={timeoutMs:800,ttlMs:30000,maxEntries:1000},private readonly now=Date.now){}
 async snap(point:LatLng,heading?:number|null,speed?:number|null):Promise<DisplayLocation>{
  const rawHeading=typeof heading==='number'&&Number.isFinite(heading)&&heading>=0?heading%360:null;
  const raw={...point,heading:rawHeading??0,source:'raw',adjusted:false};if(!this.provider||!valid(point))return raw;
  const key=cell(point);let entry=this.cache.get(key);
  if(!entry||this.now()-entry.at>=this.options.ttlMs){
   const provider=this.provider,controller=new AbortController();let timer:ReturnType<typeof setTimeout>;
   const pending=Promise.race([Promise.resolve().then(async()=>{await this.quota();if(controller.signal.aborted)return null;return provider.nearest(point,controller.signal);}),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('roads_timeout'));},this.options.timeoutMs);})]).catch(()=>null).finally(()=>clearTimeout(timer));
   for(const [id,v] of this.cache)if(this.now()-v.at>=this.options.ttlMs)this.cache.delete(id);
   if(this.cache.size>=this.options.maxEntries)this.cache.delete(this.cache.keys().next().value!);
   entry={at:this.now(),pending};this.cache.set(key,entry);
  }
  const candidate=await entry.pending;if(!candidate||!valid(candidate.point)||haversine(point,candidate.point)>60)return raw;
  let roadHeading=candidate.heading;
  if(roadHeading!==undefined&&Number.isFinite(roadHeading)){
   roadHeading=(roadHeading%360+360)%360;
   if(rawHeading!==null){const delta=(a:number)=>Math.abs(((a-rawHeading+540)%360)-180);if(delta((roadHeading+180)%360)<delta(roadHeading))roadHeading=(roadHeading+180)%360;}
  }else roadHeading=undefined;
  return {...candidate.point,heading:speed!=null&&speed>.5&&rawHeading!==null?rawHeading:roadHeading??rawHeading??0,source:this.provider.name,adjusted:haversine(point,candidate.point)>.1};
 }
}
type Waypoint={location?:[number,number];nodes?:[number,number]};
/** Nearest points alone do not report bearing. Two short probes on the SAME segment derive its tangent. */
export class OsrmNearestProvider implements NearestRoadProvider{
 readonly name='osrm';
 constructor(private readonly transport:typeof fetch,private readonly baseUrl:string,private readonly apiKey=''){}
 async nearest(point:LatLng,signal:AbortSignal){
  const points=[point,offset(point,12,0),offset(point,12,90)];
  const rows=await Promise.all(points.map(async p=>{const r=await this.transport(`${this.baseUrl}/nearest/v1/driving/${p.lng},${p.lat}?number=1`,{signal,headers:{'User-Agent':'MOVI/1.0',...(this.apiKey?{'X-API-Key':this.apiKey}:{})}});if(!r.ok)throw Error('nearest_unavailable');const b=await r.json() as {waypoints?:Waypoint[]};return b.waypoints?.[0];}));
  const first=rows[0];if(!first?.location)return null;const nearest={lat:first.location[1],lng:first.location[0]};
  const segment=(w:Waypoint)=>w.nodes?.every(n=>Number.isSafeInteger(n)&&n>0)?[...w.nodes].sort((a,b)=>a-b).join(':'):null;
  let tangent:LatLng|undefined,distance=0;const id=segment(first);
  for(const w of rows.slice(1))if(w?.location&&id&&segment(w)===id){const p={lat:w.location[1],lng:w.location[0]},d=haversine(nearest,p);if(d>distance&&d>1&&d<30){distance=d;tangent=p;}}
  return {point:nearest,...(tangent?{heading:bearing(nearest,tangent)}:{})};
 }
}
