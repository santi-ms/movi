create table data_holds(ride_id uuid primary key references rides(id) on delete cascade,reason text not null check(length(reason) between 10 and 300),created_at timestamptz not null default now());
create table maintenance_runs(id uuid primary key default gen_random_uuid(),kind text not null,counts jsonb not null,created_at timestamptz not null default now());
create index otp_expiry_idx on otp_codes(expires_at);
create index quotes_expiry_idx on quotes(expires_at);
create index ride_messages_retention_idx on ride_messages(created_at,ride_id);
