-- Reintentos del mismo pedido no crean otro viaje, ni siquiera tras terminarlo.
create unique index rides_rider_quote_once_idx on rides(rider_id, quote_id)
  where rider_id is not null and quote_id is not null;
alter table rides add column paid_amount numeric(12,2);

-- Una preferencia pendiente/conocida por viaje; nunca reintentar a ciegas tras timeout.
create table payment_checkouts (
  ride_id uuid primary key references rides(id) on delete cascade,
  amount numeric(12,2) not null,
  state text not null default 'creating' check(state in ('creating','ready','uncertain')),
  preference_id text unique,
  url text,
  created_at timestamptz not null default now()
);
create table payment_receipts (
  provider_id text primary key,
  ride_id uuid not null references rides(id) on delete cascade,
  amount numeric(12,2) not null,
  created_at timestamptz not null default now()
);

-- Identidad de operación separada de los dos roles de la app. Sin usuarios por defecto.
create table operation_accounts (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  role text not null check(role in ('viewer','reviewer','admin')),
  disabled_at timestamptz,
  created_at timestamptz not null default now()
);
create table operation_sessions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references operation_accounts(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create table operation_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references operation_accounts(id) on delete set null,
  action text not null,
  target_id uuid,
  reason text,
  created_at timestamptz not null default now()
);
