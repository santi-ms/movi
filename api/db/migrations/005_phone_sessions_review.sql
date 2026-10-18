-- Reusar una verificación reciente sin mezclar los tokens de cada modo.
-- NULL en sesiones anteriores obliga a verificar una vez; no se inventa frescura.
alter table sessions add column phone_verified_at timestamptz;
alter table driver_sessions add column phone_verified_at timestamptz;
alter table users add column is_review boolean not null default false;
alter table driver_accounts add column is_review boolean not null default false;

-- La marca sobrevive a copiar datos o retirar variables de revisión.
create or replace view available_drivers as
select d.id, d.ride_type, d.last_lat, d.last_lng, d.last_heading, a.is_review
from drivers d join driver_accounts a on a.driver_id = d.id
where not d.is_simulated and d.is_online and a.status = 'approved'
  and d.last_lat is not null and d.location_at > now() - interval '45 seconds'
  and d.app_seen_at > now() - interval '30 seconds'
  and not exists (select 1 from rides r where r.driver_id = d.id and r.dispatch_mode = 'real'
    and r.status in ('accepted', 'arrived', 'in_progress'))
  and not exists (select 1 from rides r where r.offer_driver_id = d.id and r.status = 'searching' and r.offer_expires_at > now());
