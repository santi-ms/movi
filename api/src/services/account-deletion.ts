import { db } from '../db.js';
import { conflict, unauthorized } from '../lib/errors.js';
import { DISPATCH_LOCK } from './dispatch.js';
import {forgetPrivateDocuments} from './private-storage.js';

/** Borrado del modo pasajero. No destruye una sesión independiente de conductor. */
export async function deletePassenger(userId: string, phone: string | null) {
  const result=await db().transaction(q=>[
    q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
    q`select id from users where id=${userId} for update`,
    q`select id from rides where rider_id=${userId} for update`,
    q`update rides set status='canceled',canceled_at=now(),canceled_by='rider',cancel_reason='Cuenta eliminada',
      offer_driver_id=null,offer_expires_at=null,updated_at=now()
      where rider_id=${userId} and status in ('searching','accepted','arrived')
        and not exists(select 1 from rides where rider_id=${userId} and status='in_progress')`,
    q`delete from quotes where user_id=${userId}
      and not exists(select 1 from rides where rider_id=${userId} and status='in_progress')`,
    q`delete from waitlist where (user_id=${userId} or phone=${phone})
      and not exists(select 1 from rides where rider_id=${userId} and status='in_progress')`,
    q`delete from ride_messages where ride_id in(select id from rides where rider_id=${userId})
      and not exists(select 1 from rides where rider_id=${userId} and status='in_progress')`,
    q`update rides set note=null where rider_id=${userId}
      and not exists(select 1 from rides where rider_id=${userId} and status='in_progress')`,
    q`delete from users where id=${userId}
      and not exists(select 1 from rides where rider_id=${userId} and status='in_progress') returning id`,
    // La identidad de Google o Apple queda sin cuenta al borrar la del último modo: se elimina (la del otro modo sigue).
    q`delete from auth_identities where user_id is null and driver_account_id is null`,
    // Los reportes que hizo quedan en operación pero sin referencia a la persona.
    q`update operation_incidents set reporter_reference=null where reporter_mode='rider' and reporter_reference=${userId}`,
  ]);
  if(!result[8]?.length) {
    if(result[1]?.length) throw conflict('Terminá el viaje antes de eliminar tu cuenta.','ride_in_progress');
    throw unauthorized();
  }
}

/** El bloqueo comparte orden con aceptación/logout/perfil y bloquea las transiciones del viaje. */
export async function deleteDriver(accountId: string) {
  const result=await db().transaction(q=>[
    q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
    q`select id from driver_accounts where id=${accountId} for update`,
    q`select r.id from rides r join driver_accounts a on a.driver_id=r.driver_id where a.id=${accountId} for update of r`,
    q`delete from ride_messages where ride_id in(select r.id from rides r join driver_accounts a on a.driver_id=r.driver_id where a.id=${accountId})
      and not exists(select 1 from rides r join driver_accounts a on a.driver_id=r.driver_id where a.id=${accountId} and r.status in ('accepted','arrived','in_progress'))`,
    q`delete from drivers d using driver_accounts a where a.id=${accountId} and d.id=a.driver_id and not d.is_simulated
      and not exists(select 1 from rides where driver_id=d.id and status in ('accepted','arrived','in_progress'))`,
    q`delete from driver_accounts a where a.id=${accountId}
      and not exists(select 1 from rides where driver_id=a.driver_id and status in ('accepted','arrived','in_progress')) returning id`,
    q`delete from auth_identities where user_id is null and driver_account_id is null`,
    q`update operation_incidents set reporter_reference=null where reporter_mode='driver' and reporter_reference=${accountId}`,
  ]);
  if(!result[5]?.length) {
    if(result[1]?.length) throw conflict('Terminá el viaje en curso antes de eliminar tu cuenta.','ride_in_progress');
    throw unauthorized();
  }
  forgetPrivateDocuments(accountId);
}
