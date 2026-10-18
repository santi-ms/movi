-- Compatible con bases que ya recibieron esta columna durante desarrollo.
-- No se reescribe la migración 003 aplicada.
alter table drivers add column if not exists app_seen_at timestamptz;

create or replace view available_drivers as
select d.id, d.ride_type, d.last_lat, d.last_lng, d.last_heading
from drivers d
where not d.is_simulated
  and d.is_online
  and d.last_lat is not null
  and d.location_at > now() - interval '45 seconds'
  and d.app_seen_at > now() - interval '30 seconds'
  and not exists (
    select 1 from rides a
    where a.driver_id = d.id and a.dispatch_mode = 'real' and a.status in ('accepted', 'arrived', 'in_progress')
  )
  and not exists (
    select 1 from rides o
    where o.offer_driver_id = d.id and o.status = 'searching' and o.offer_expires_at > now()
  );
