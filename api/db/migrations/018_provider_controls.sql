create table usage_limits(scope text not null,window_at timestamptz not null,used integer not null check(used>=0),expires_at timestamptz not null,primary key(scope,window_at));
create index usage_limits_expiry_idx on usage_limits(expires_at);
create function consume_limits(rules jsonb) returns void language plpgsql as $$
declare r record; stamp timestamptz:=clock_timestamp(); win timestamptz; n integer;
begin
 for r in select * from jsonb_to_recordset(rules) as x(key text,seconds integer,maximum integer) order by key,seconds loop
  if r.seconds<1 or r.maximum<1 then raise exception 'invalid quota';end if;
  win:=to_timestamp(floor(extract(epoch from stamp)/r.seconds)*r.seconds);
  perform pg_advisory_xact_lock(hashtextextended('quota:'||r.key||':'||r.seconds,0));
  insert into usage_limits(scope,window_at,used,expires_at) values(r.key||':'||r.seconds,win,1,win+r.seconds*interval '1 second'+interval '1 day')
  on conflict(scope,window_at) do update set used=usage_limits.used+1 where usage_limits.used<r.maximum returning used into n;
  if not found then raise exception 'quota_exceeded' using errcode='P0001';end if;
 end loop;
end $$;
alter function consume_limits(jsonb) set search_path from current;
create table provider_usage(day date not null,provider text not null,operation text not null,attempts bigint not null default 0,failures bigint not null default 0,estimated_microusd bigint,primary key(day,provider,operation));
create table sms_deliveries(
 id uuid primary key default gen_random_uuid(),otp_id uuid not null unique references otp_codes(id) on delete cascade,
 provider_sid text unique,state text not null check(state in ('accepted','queued','sending','sent','delivered','undelivered','failed','uncertain')),
 poll_attempts integer not null default 0,next_poll_at timestamptz not null default now()+interval '30 seconds',updated_at timestamptz not null default now()
);
create index sms_poll_idx on sms_deliveries(next_poll_at) where state in ('accepted','queued','sending','sent');
