import {env} from '../env.js';
import {RoadSnapper,OsrmNearestProvider,type DisplayLocation} from '../lib/road-snap.js';
import type {LatLng} from '../lib/geo.js';
import {consumeLimits,recordProviderUsage} from './usage.js';
export function roadSettings(source:Record<string,string|undefined>,production:boolean){
 const provider=source.ROAD_SNAP_PROVIDER??(production?'none':'osrm'),base=source.ROAD_SNAP_BASE_URL??'https://router.project-osrm.org',limit=Number(source.ROAD_SNAP_PER_MINUTE??300);
 if(!['none','osrm'].includes(provider)||!Number.isInteger(limit)||limit<1||limit>10000)throw Error('Invalid road presentation settings');
 const url=new URL(base);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('ROAD_SNAP_BASE_URL requires canonical HTTPS without credentials/query');
 if(production&&provider==='osrm'&&url.hostname==='router.project-osrm.org')throw Error('Production nearest requires own/contracted endpoint');
 return {provider,base:base.replace(/\/$/,''),limit,key:source.ROAD_SNAP_API_KEY??''};
}
let instance:RoadSnapper|undefined;
export function setRoadSnapperForTests(snapper:RoadSnapper|null){if(env.mode!=='test'||env.hosted)throw Error('Road mock only in local test');instance=snapper??undefined;}
export async function displayLocation(point:LatLng,heading?:number|null,speed?:number|null):Promise<DisplayLocation>{
 if(!instance){const cfg=roadSettings(process.env,env.isProduction);const provider=cfg.provider==='none'?null:new OsrmNearestProvider(async(input,init)=>{let failed=true;try{const r=await globalThis.fetch(input,init);failed=!r.ok;return r;}finally{await recordProviderUsage('osrm','nearest',failed);}},cfg.base,cfg.key);
  instance=new RoadSnapper(provider,()=>consumeLimits([{key:'roads:global',seconds:60,maximum:cfg.limit}]));
 }return instance.snap(point,heading,speed);
}
