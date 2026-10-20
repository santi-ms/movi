import test from 'node:test';
import assert from 'node:assert/strict';
import {RoadSnapper,OsrmNearestProvider} from '../src/lib/road-snap.js';
import {offset} from '../src/lib/geo.js';
import {roadSettings} from '../src/services/road-presentation.js';
test('road presentation snaps only within 60 m, keeps motion heading and never mutates raw GPS',async()=>{
 const point={lat:-27.4862,lng:-55.1196},before={...point};const s=new RoadSnapper({name:'mock',nearest:async()=>({point:{lat:-27.486,lng:point.lng},heading:90})});
 const snapped=await s.snap(point,null,0);assert.equal(snapped.source,'mock');assert.equal(snapped.adjusted,true);assert.equal(snapped.heading,90);assert.deepEqual(point,before);
 assert.equal((await s.snap(point,220,3)).heading,220);assert.equal((await s.snap(point,-1,0)).heading,90);
 const onRoad=await new RoadSnapper({name:'mock',nearest:async p=>({point:p,heading:45})}).snap(point);assert.equal(onRoad.adjusted,false);
 for(const result of [{point:offset(point,61,0)},{point:{lat:NaN,lng:point.lng}}])assert.equal((await new RoadSnapper({name:'mock',nearest:async()=>result}).snap(point)).source,'raw');
});
test('road cache coalesces one 10m cell, expires and returns raw on quota/provider failure or timeout',async()=>{
 const p={lat:-27.4862,lng:-55.1196};let at=0,calls=0;
 const s=new RoadSnapper({name:'mock',nearest:async p=>{calls++;return {point:p};}},async()=>{},{timeoutMs:20,ttlMs:30,maxEntries:3},()=>at);
 await Promise.all([s.snap(p),s.snap({...p,lat:p.lat+.000001}),s.snap(p)]);assert.equal(calls,1);at=31;await s.snap(p);assert.equal(calls,2);
 const down=new RoadSnapper({name:'mock',nearest:async()=>{throw Error('private provider error');}});assert.equal((await down.snap(p)).source,'raw');
 const blocked=new RoadSnapper({name:'mock',nearest:async()=>{throw Error('should not run');}},async()=>{throw Error('quota');});assert.equal((await blocked.snap(p)).source,'raw');
 const hung=new RoadSnapper({name:'mock',nearest:async()=>new Promise(()=>{})},async()=>{},{timeoutMs:10,ttlMs:30,maxEntries:1});const start=Date.now();assert.equal((await hung.snap(p)).source,'raw');assert.ok(Date.now()-start<500);
});
test('OSRM tangent derives from same-segment probes; config refuses public demonstration in production',async()=>{
 const transport=(async(input)=>{const [lng,lat]=String(input).split('/driving/')[1]!.split('?')[0]!.split(',').map(Number);return Response.json({waypoints:[{location:[lng,-27.486],nodes:[123,456]}]});}) as typeof fetch;
 const provider=new OsrmNearestProvider(transport,'https://example.invalid');const r=await provider.nearest({lat:-27.4862,lng:-55.1196},new AbortController().signal);assert.ok(r);assert.ok(Math.abs(r.heading!-90)<1);
 assert.equal(roadSettings({},true).provider,'none');assert.throws(()=>roadSettings({ROAD_SNAP_PROVIDER:'osrm'},true));assert.throws(()=>roadSettings({ROAD_SNAP_BASE_URL:'http://example.invalid'},false));
 assert.equal(roadSettings({ROAD_SNAP_PROVIDER:'osrm',ROAD_SNAP_BASE_URL:'https://roads.example.invalid'},true).provider,'osrm');
});
