import assert from 'node:assert/strict';
import {sql,call,passenger,driver,ride,cleanup} from './lib/qa.js';
import {RoadSnapper} from '../src/lib/road-snap.js';
import {setRoadSnapperForTests} from '../src/services/road-presentation.js';
try{
 const u=await passenger(),d=await driver();const p={lat:-27.4862,lng:-55.1196},road={lat:-27.486,lng:p.lng};
 setRoadSnapperForTests(new RoadSnapper({name:'mock-road',nearest:async()=>({point:road,heading:90})}));
 await sql`update drivers set last_lat=${p.lat},last_lng=${p.lng},last_heading=null,last_speed=0,is_online=true,location_at=now(),app_seen_at=now() where id=${d.driverId}`;
 const me=await call('/v1/driver/me',d.token,undefined,'GET');assert.equal(me.status,200);assert.equal(me.body.driver.location.lat,road.lat);assert.equal(me.body.driver.location.heading,90);
 const nearby=await call(`/v1/drivers/nearby?lat=${p.lat}&lng=${p.lng}`,'',undefined,'GET');assert.equal(nearby.status,200);const car=nearby.body.drivers.find((r:any)=>r.id===d.driverId);assert.ok(car);assert.equal(car.source,'mock-road');assert.equal(car.lat,road.lat);
 const id=await ride(u.id,d.driverId,'accepted'),trip=await call('/v1/rides/'+id,u.token,undefined,'GET');assert.equal(trip.status,200);assert.equal(trip.body.ride.driverLocation.lat,road.lat);assert.equal(trip.body.ride.driverLocation.adjusted,true);
 const [raw]=await sql`select last_lat,last_lng,last_heading from drivers where id=${d.driverId}`;assert.equal(raw!.last_lat,p.lat);assert.equal(raw!.last_lng,p.lng);assert.equal(raw!.last_heading,null);
 await sql`update rides set status='completed',completed_at=now(),final_price=price_estimate where id=${id}`;
 assert.equal((await call('/v1/rides/'+id,u.token,undefined,'GET')).body.ride.driverLocation,null);
 console.log('ROADS PASS: own driver, nearby and ride presentation snapped; dispatch GPS unmodified; completed hides live location');
}finally{setRoadSnapperForTests(null);await cleanup();}
