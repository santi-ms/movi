-- MOVI — esquema inicial (Neon / Postgres 17)

create table if not exists schema_migrations (
  name text primary key,
  applied_at timestamptz not null default now()
);

-- Ciudades donde opera MOVI. Una ciudad "fallback" permite cotizar fuera de
-- cobertura mientras COVERAGE_MODE=open (útil en desarrollo y pruebas).
create table cities (
  id text primary key,
  name text not null,
  province text not null,
  center_lat double precision not null,
  center_lng double precision not null,
  radius_km numeric(6,2) not null default 12,
  currency text not null default 'ARS',
  timezone text not null default 'America/Argentina/Buenos_Aires',
  is_active boolean not null default true,
  is_fallback boolean not null default false,
  created_at timestamptz not null default now()
);

-- Tarifas por ciudad y tipo de viaje: cada ciudad chica tiene su realidad.
create table ride_types (
  city_id text not null references cities(id) on delete cascade,
  id text not null check (id in ('moto', 'auto', 'remis', 'xl')),
  name text not null,
  tagline text not null,
  seats int not null,
  base_fare numeric(12,2) not null,
  per_km numeric(12,2) not null,
  per_min numeric(12,2) not null,
  min_fare numeric(12,2) not null,
  booking_fee numeric(12,2) not null default 0,
  sort int not null default 0,
  is_active boolean not null default true,
  primary key (city_id, id)
);

create table users (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  first_name text,
  last_name text,
  email text,
  rating numeric(3,2) not null default 5.00,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table otp_codes (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index otp_codes_phone_idx on otp_codes (phone, created_at desc);

-- Sesiones opacas (el token nunca se guarda en claro, solo su SHA-256).
create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  device text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index sessions_user_idx on sessions (user_id);

create table saved_places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('home', 'work', 'other')),
  label text not null,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  created_at timestamptz not null default now()
);
create unique index saved_places_home_work_idx on saved_places (user_id, kind) where kind in ('home', 'work');

create table drivers (
  id uuid primary key default gen_random_uuid(),
  city_id text references cities(id) on delete set null,
  first_name text not null,
  last_name text not null,
  phone text,
  rating numeric(3,2) not null default 4.90,
  trips_count int not null default 0,
  ride_type text not null check (ride_type in ('moto', 'auto', 'remis', 'xl')),
  vehicle_make text not null,
  vehicle_model text not null,
  vehicle_color text not null,
  vehicle_color_hex text not null default '#9CA3AF',
  plate text not null,
  -- Mientras no exista la app de conductor, los viajes los toman conductores
  -- simulados que el servidor mueve sobre la ruta real.
  is_simulated boolean not null default true,
  created_at timestamptz not null default now()
);
create index drivers_type_idx on drivers (ride_type);

create table quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  city_id text not null references cities(id),
  origin_lat double precision not null,
  origin_lng double precision not null,
  origin_title text not null,
  origin_address text,
  dest_lat double precision not null,
  dest_lng double precision not null,
  dest_title text not null,
  dest_address text,
  distance_m int not null,
  duration_s int not null,
  polyline text not null,
  prices jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create type ride_status as enum (
  'searching', 'accepted', 'arrived', 'in_progress', 'completed', 'canceled', 'no_drivers'
);

create table rides (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid references users(id) on delete set null,
  driver_id uuid references drivers(id) on delete set null,
  city_id text not null references cities(id),
  quote_id uuid references quotes(id) on delete set null,
  ride_type text not null,
  status ride_status not null default 'searching',
  origin_lat double precision not null,
  origin_lng double precision not null,
  origin_title text not null,
  origin_address text,
  dest_lat double precision not null,
  dest_lng double precision not null,
  dest_title text not null,
  dest_address text,
  distance_m int not null,
  duration_s int not null,
  route_polyline text not null,
  approach_polyline text,
  approach_distance_m int,
  approach_duration_s int,
  price_estimate numeric(12,2) not null,
  final_price numeric(12,2),
  tip numeric(12,2) not null default 0,
  currency text not null default 'ARS',
  payment_method text not null check (payment_method in ('cash', 'mercadopago')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed')),
  note text,
  pin_code text not null,
  sim_time_scale numeric(6,2) not null default 1,
  match_at timestamptz,
  requested_at timestamptz not null default now(),
  accepted_at timestamptz,
  arrived_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  canceled_at timestamptz,
  canceled_by text check (canceled_by in ('rider', 'driver', 'system')),
  cancel_reason text,
  rating int check (rating between 1 and 5),
  rating_tags text[],
  rating_comment text,
  rated_at timestamptz,
  updated_at timestamptz not null default now()
);
create index rides_rider_idx on rides (rider_id, requested_at desc);
-- Un pasajero no puede tener dos viajes activos a la vez.
create unique index rides_one_active_idx on rides (rider_id)
  where status in ('searching', 'accepted', 'arrived', 'in_progress');

create table ride_messages (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references rides(id) on delete cascade,
  sender text not null check (sender in ('rider', 'driver', 'system')),
  body text not null,
  created_at timestamptz not null default now()
);
create index ride_messages_ride_idx on ride_messages (ride_id, created_at);

-- "Avisame cuando lleguen a mi ciudad": la demanda real para decidir dónde abrir.
create table waitlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  phone text,
  city_name text,
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now()
);
