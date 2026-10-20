create table push_devices (
 id uuid primary key default gen_random_uuid(), mode text not null check(mode in ('rider','driver')),
 device_id uuid not null, user_id uuid references users(id) on delete cascade, account_id uuid references driver_accounts(id) on delete cascade,
 session_id uuid references sessions(id) on delete cascade, driver_session_id uuid references driver_sessions(id) on delete cascade,
 token_hash text not null, token_cipher text not null, enabled boolean not null default true, updated_at timestamptz not null default now(),
 check((mode='rider' and user_id is not null and session_id is not null and account_id is null and driver_session_id is null)
 or(mode='driver' and user_id is null and session_id is null and account_id is not null and driver_session_id is not null)),
 unique(mode,device_id),unique(mode,token_hash)
);
create table push_outbox (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references ride_events(id) on delete cascade,
 device_id uuid not null references push_devices(id) on delete cascade, kind text not null, expires_at timestamptz not null,
 state text not null default 'pending' check(state in ('pending','leased','sent','expired','failed')),
 attempts int not null default 0,next_attempt_at timestamptz not null default now(),lease_id uuid,lease_until timestamptz,
 created_at timestamptz not null default now(),unique(event_id,device_id)
);
create index push_due_idx on push_outbox(next_attempt_at) where state in ('pending','leased');
create function queue_push_event() returns trigger language plpgsql as $$
declare r record; target_driver uuid; expiry timestamptz; k text;
begin
 select * into r from rides where id=new.ride_id;
 if new.kind='offer.created' then
  target_driver:=(new.data->>'driverId')::uuid;expiry:=(new.data->>'expiresAt')::timestamptz;k:='offer';
 elsif new.kind='changed' and new.data->>'from' is distinct from new.data->>'to' then
  k:=new.data->>'to';expiry:=clock_timestamp()+interval '10 minutes';
 elsif new.kind='message.created' then k:='message';expiry:=clock_timestamp()+interval '10 minutes';
 else return new;end if;
 insert into push_outbox(event_id,device_id,kind,expires_at)
 select new.id,p.id,k,expiry from push_devices p left join driver_accounts a on a.id=p.account_id where p.enabled
 and ((k='offer' and p.mode='driver' and a.driver_id=target_driver)
 or(k<>'offer' and ((p.mode='rider' and p.user_id=r.rider_id) or(p.mode='driver' and a.driver_id=r.driver_id))))
 on conflict do nothing;return new;
end $$;
alter function queue_push_event() set search_path from current;
create trigger push_events after insert on ride_events for each row execute function queue_push_event();
create function revoke_session_push() returns trigger language plpgsql as $$
begin
 if new.revoked_at is not null then
  if TG_TABLE_NAME='sessions' then delete from push_devices where session_id=new.id;
  else delete from push_devices where driver_session_id=new.id;end if;
 end if;return new;
end $$;
alter function revoke_session_push() set search_path from current;
create trigger passenger_logout_push after update of revoked_at on sessions for each row execute function revoke_session_push();
create trigger driver_logout_push after update of revoked_at on driver_sessions for each row execute function revoke_session_push();
