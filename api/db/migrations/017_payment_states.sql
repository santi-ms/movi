alter table rides drop constraint rides_payment_status_check;
alter table rides add constraint rides_payment_status_check check(payment_status in ('pending','paid','failed','refunded','charged_back'));
create table provider_payments (
 provider_id text primary key,ride_id uuid not null unique references rides(id) on delete cascade,
 amount_cents bigint not null check(amount_cents>=0),currency text not null check(currency='ARS'),
 status text not null check(status in ('pending','approved','rejected','refunded','charged_back')),
 provider_updated_at timestamptz not null,updated_at timestamptz not null default now()
);
create table payment_events (
 event_key text primary key,provider_id text not null references provider_payments(provider_id) on delete cascade,
 status text not null,provider_updated_at timestamptz not null,created_at timestamptz not null default now()
);
create table payment_reconciliation (
 id uuid primary key default gen_random_uuid(),day date not null,ride_id uuid not null references rides(id) on delete cascade,
 issue text not null check(issue in ('amount_mismatch','state_mismatch','unobserved_payment','closed_period_changed')),
 created_at timestamptz not null default now(),unique(day,ride_id,issue)
);
create index provider_payments_updated_idx on provider_payments(updated_at,ride_id);
-- Preserve existing verified receipts across the additive upgrade.
insert into provider_payments(provider_id,ride_id,amount_cents,currency,status,provider_updated_at)
 select distinct on(pr.ride_id) pr.provider_id,pr.ride_id,(pr.amount*100)::bigint,'ARS','approved',pr.created_at
 from payment_receipts pr join rides r on r.id=pr.ride_id where r.payment_status='paid'
 order by pr.ride_id,pr.created_at desc;
