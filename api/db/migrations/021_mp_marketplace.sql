-- Cobro con Mercado Pago repartido (modelo Marketplace, como Piki): cada conductor conecta su cuenta de Mercado Pago con OAuth y la
-- preferencia de pago se crea con SU token y lleva la comisión de MOVI (marketplace_fee). Ver docs/MERCADOPAGO.md.
create table driver_mp_accounts (
  driver_account_id uuid primary key references driver_accounts(id) on delete cascade,
  mp_user_id text not null,
  access_token_enc text not null,
  refresh_token_enc text not null,
  expires_at timestamptz not null,
  connected_at timestamptz not null default now(),
  refreshed_at timestamptz
);
create unique index driver_mp_accounts_user_idx on driver_mp_accounts (mp_user_id);

create table mp_oauth_states (
  state_hash text primary key,
  driver_account_id uuid not null references driver_accounts(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index mp_oauth_states_expiry_idx on mp_oauth_states (expires_at);

alter table payment_checkouts add column marketplace_fee_cents integer check (marketplace_fee_cents is null or marketplace_fee_cents >= 0);
alter table payment_checkouts add column collector_mp_user_id text;
