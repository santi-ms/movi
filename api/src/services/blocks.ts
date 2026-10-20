import {db} from '../db.js';
import {ApiError, notFound} from '../lib/errors.js';
import {DISPATCH_LOCK} from './dispatch.js';

/**
 * Bloquear a la otra persona de un viaje que compartieron: no vuelven a coincidir en el despacho. El bloqueo es de quien lo
 * hizo (el otro no se entera ni puede deshacerlo) y toma el mismo candado que las ofertas, así que no compite con una aceptación:
 * o la aceptación ocurre antes, o la oferta se libera antes. Un viaje ya aceptado o en curso no se toca.
 */
export type BlockBy='rider'|'driver';
const LIMIT=50;

export async function blockPair(by:BlockBy,riderId:string,driverId:string,rideId:string){
 const result=await db().transaction(q=>[
  q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
  q`with mine as(select count(*)::int as n from user_blocks where blocked_by=${by}
     and case when ${by}='rider' then rider_id=${riderId}::uuid else driver_id=${driverId}::uuid end),
   saved as(insert into user_blocks(rider_id,driver_id,blocked_by,ride_id)
     select ${riderId}::uuid,${driverId}::uuid,${by},${rideId}::uuid
     where (select n from mine)<${LIMIT} or exists(select 1 from user_blocks where rider_id=${riderId}::uuid and driver_id=${driverId}::uuid and blocked_by=${by})
     on conflict(rider_id,driver_id,blocked_by) do update set blocked_by=excluded.blocked_by returning id)
   select id from saved`,
  q`update ride_offers set status='rejected',responded_at=now() where status='offered' and driver_id=${driverId}::uuid
     and exists(select 1 from user_blocks where rider_id=${riderId}::uuid and driver_id=${driverId}::uuid and blocked_by=${by})
     and ride_id in(select id from rides where rider_id=${riderId}::uuid and status='searching' and offer_driver_id=${driverId}::uuid)`,
  q`update rides set offer_driver_id=null,offer_expires_at=null,updated_at=now()
     where rider_id=${riderId}::uuid and status='searching' and offer_driver_id=${driverId}::uuid
     and exists(select 1 from user_blocks where rider_id=${riderId}::uuid and driver_id=${driverId}::uuid and blocked_by=${by})`,
 ]);
 const row=result[1]?.[0] as {id:string}|undefined;
 if(!row)throw new ApiError(409,'block_limit','Llegaste al máximo de personas bloqueadas. Desbloqueá a alguien para sumar otra.');
 return {id:row.id};
}

export async function listRiderBlocks(riderId:string){
 const rows=await db()`select b.id,b.created_at,d.first_name,d.vehicle_make,d.vehicle_model,d.plate from user_blocks b join drivers d on d.id=b.driver_id
   where b.rider_id=${riderId}::uuid and b.blocked_by='rider' order by b.created_at desc,b.id`;
 return rows.map(r=>({id:r.id as string,createdAt:new Date(r.created_at as string).toISOString(),driver:{firstName:r.first_name as string,vehicle:{make:r.vehicle_make as string,model:r.vehicle_model as string,plate:r.plate as string}}}));
}

export async function listDriverBlocks(driverId:string){
 const rows=await db()`select b.id,b.created_at,u.first_name from user_blocks b join users u on u.id=b.rider_id
   where b.driver_id=${driverId}::uuid and b.blocked_by='driver' order by b.created_at desc,b.id`;
 return rows.map(r=>({id:r.id as string,createdAt:new Date(r.created_at as string).toISOString(),rider:{firstName:(r.first_name as string|null)??'Pasajero'}}));
}

/** Solo quien bloqueó puede desbloquear; cualquier otro identificador responde 404. */
export async function removeBlock(by:BlockBy,ownerId:string,blockId:string){
 const rows=await db()`delete from user_blocks where id=${blockId}::uuid and blocked_by=${by}
   and case when ${by}='rider' then rider_id=${ownerId}::uuid else driver_id=${ownerId}::uuid end returning id`;
 if(!rows.length)throw notFound('No encontramos ese bloqueo.');
}
