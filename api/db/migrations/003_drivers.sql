-- MOVI — conductores reales: cuentas, sesiones, estado en línea, ubicación en vivo y despacho.
-- Los conductores simulados (drivers.is_simulated) siguen funcionando igual que antes.

-- Distancia aproximada en metros (equirectangular). Sobra para radios de pocos km.
create function geo_distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable parallel safe as $$
  select 6371000 * sqrt(power(radians(lat2 - lat1), 2) + power(radians(lng2 - lng1) * cos(radians((lat1 + lat2) / 2)), 2))
$$;

-- Estado en línea y última ubicación que manda la app MOVI Conductor.
alter table drivers
  add column is_online boolean not null default false,
  add column online_since timestamptz,
  add column last_lat double precision,
  add column last_lng double precision,
  add column last_heading double precision,
  add column last_speed double precision,
  add column location_at timestamptz;
create index drivers_online_idx on drivers (ride_type) where is_online and not is_simulated;

-- Cuenta de conductor: el celular con el que entra, ligado a su ficha en drivers.
-- driver_id queda vacío entre que verifica el código y completa sus datos y vehículo.
create table driver_accounts (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  driver_id uuid unique references drivers(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Sesiones de la app de conductor, separadas de las de pasajero (otro token, otro rol).
create table driver_sessions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references driver_accounts(id) on delete cascade,
  token_hash text not null unique,
  device text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index driver_sessions_account_idx on driver_sessions (account_id);

-- Despacho: "sim" lo resuelve el simulador; "real" lo toma una persona desde la app.
-- La oferta vigente vive en el viaje (un solo conductor por vez, el más cercano).
alter table rides
  add column dispatch_mode text not null default 'sim' check (dispatch_mode in ('sim', 'real')),
  add column offer_driver_id uuid references drivers(id) on delete set null,
  add column offer_expires_at timestamptz,
  add column pin_attempts int not null default 0,
  add column paid_at timestamptz;

-- Un conductor real no puede tener dos viajes activos (los simulados sí, son compartidos).
create unique index rides_driver_one_active_idx on rides (driver_id)
  where dispatch_mode = 'real' and status in ('accepted', 'arrived', 'in_progress');
create index rides_real_searching_idx on rides (ride_type, requested_at) where status = 'searching' and dispatch_mode = 'real';
create index rides_driver_history_idx on rides (driver_id, completed_at desc) where driver_id is not null;

-- Historial de ofertas: a quién se le ofreció cada viaje y qué respondió.
-- Si el conductor no contesta a tiempo queda en "offered" con expires_at vencido.
create table ride_offers (
  ride_id uuid not null references rides(id) on delete cascade,
  driver_id uuid not null references drivers(id) on delete cascade,
  status text not null default 'offered' check (status in ('offered', 'accepted', 'rejected')),
  pickup_distance_m int,
  offered_at timestamptz not null default now(),
  expires_at timestamptz not null,
  responded_at timestamptz,
  primary key (ride_id, driver_id)
);
create index ride_offers_driver_idx on ride_offers (driver_id, offered_at desc);

-- Conductores reales que pueden recibir un pedido ahora: en línea, con ubicación
-- fresca, sin viaje en curso y sin otra oferta esperando respuesta.
create view available_drivers as
select d.id, d.ride_type, d.last_lat, d.last_lng, d.last_heading
from drivers d
where not d.is_simulated
  and d.is_online
  and d.last_lat is not null
  and d.location_at > now() - interval '45 seconds'
  and not exists (
    select 1 from rides a
    where a.driver_id = d.id and a.dispatch_mode = 'real' and a.status in ('accepted', 'arrived', 'in_progress')
  )
  and not exists (
    select 1 from rides o
    where o.offer_driver_id = d.id and o.status = 'searching' and o.offer_expires_at > now()
  );
