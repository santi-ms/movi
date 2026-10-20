alter table driver_accounts drop constraint driver_accounts_status_check;
alter table driver_accounts add constraint driver_accounts_status_check check(status in ('pending','approved','rejected','suspended'));
alter table driver_accounts add column review_reason_code text;
alter table driver_accounts add column review_reason_text text;
alter table driver_accounts add column reviewed_at timestamptz;
create index driver_accounts_queue_idx on driver_accounts(status,created_at,id);

-- Revalidate AND lock the operator under the same transaction as every mutation.
create function ops_assert_session(sid uuid, roles text[]) returns uuid language plpgsql as $$
declare who record;
begin
  select a.id,a.role,a.disabled_at,s.revoked_at,s.expires_at into who from operation_sessions s
    join operation_accounts a on a.id=s.account_id where s.id=sid for update of s,a;
  if not found or who.disabled_at is not null or who.revoked_at is not null or who.expires_at<=clock_timestamp()
    or not (who.role=any(roles)) then raise exception 'Operator unavailable' using errcode='42501'; end if;
  perform set_config('movi.ops_actor',who.id::text,true);
  return who.id;
end $$;

create table driver_documents(
  id uuid primary key default gen_random_uuid(),account_id uuid not null references driver_accounts(id) on delete cascade,
  kind text not null check(kind in ('identity','license','vehicle','insurance')),
  mime text not null check(mime in ('application/pdf','image/jpeg','image/png')),
  size_bytes integer not null check(size_bytes between 1 and 5242880),digest text not null,
  storage_key uuid not null unique,created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index driver_documents_account_idx on driver_documents(account_id,created_at,id);
create table ride_events(
  id uuid primary key default gen_random_uuid(),ride_id uuid not null references rides(id) on delete cascade,
  kind text not null,data jsonb not null default '{}',actor_id uuid references operation_accounts(id) on delete set null,
  created_at timestamptz not null default now()
);
create index ride_events_order_idx on ride_events(ride_id,created_at,id);
insert into ride_events(ride_id,kind,data,created_at) select id,'baseline',jsonb_build_object('status',status),requested_at from rides;
create function record_ride_event() returns trigger language plpgsql as $$
begin
 if TG_OP='INSERT' then
   insert into ride_events(ride_id,kind,data) values(new.id,'requested',jsonb_build_object('status',new.status));
 elsif new.status is distinct from old.status or new.driver_id is distinct from old.driver_id or new.payment_status is distinct from old.payment_status then
   insert into ride_events(ride_id,kind,data,actor_id) values(new.id,'changed',
     jsonb_build_object('from',old.status,'to',new.status,'driverChanged',new.driver_id is distinct from old.driver_id,
       'paymentFrom',old.payment_status,'paymentTo',new.payment_status),nullif(current_setting('movi.ops_actor',true),'')::uuid);
 end if;
 return new;
end $$;
create trigger ride_event_changes after insert or update on rides for each row execute function record_ride_event();

create table operation_incidents(
 id uuid primary key default gen_random_uuid(),ride_id uuid references rides(id) on delete set null,
 reporter_id uuid references operation_accounts(id) on delete set null, reporter_mode text not null default 'operator' check(reporter_mode in ('operator','rider','driver')),
 reporter_reference uuid,type text not null check(type in ('safety','payment','service','technical','other')),
 severity text not null check(severity in ('low','medium','high','critical')),status text not null default 'open' check(status in ('open','investigating','resolved')),
 assignee_id uuid references operation_accounts(id) on delete set null,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table operation_incident_notes(
 id uuid primary key default gen_random_uuid(),incident_id uuid not null references operation_incidents(id) on delete cascade,
 actor_id uuid references operation_accounts(id) on delete set null,body text not null check(length(body) between 10 and 2000),created_at timestamptz not null default now()
);
create index operation_incidents_queue_idx on operation_incidents(status,created_at,id);
create index rides_ops_state_idx on rides(status,requested_at,id);
create index rides_ops_completed_idx on rides(completed_at,id) where status='completed';

create table commission_rules(
 id uuid primary key default gen_random_uuid(),effective_at timestamptz not null unique,
 commission_bps integer not null check(commission_bps between 0 and 10000),tips_to_driver_bps integer not null default 10000 check(tips_to_driver_bps=10000),
 created_by uuid references operation_accounts(id) on delete set null,created_at timestamptz not null default now()
);
create table settlement_periods(
 id uuid primary key default gen_random_uuid(),driver_id uuid not null references drivers(id),
 starts_at timestamptz not null,ends_at timestamptz not null check(ends_at>starts_at),
 state text not null default 'draft' check(state in ('draft','closed','adjusted')),
 snapshot jsonb not null default '{}',checksum text,closed_at timestamptz,created_at timestamptz not null default now(),
 unique(driver_id,starts_at,ends_at)
);
create table settlement_adjustments(
 id uuid primary key default gen_random_uuid(),period_id uuid not null references settlement_periods(id),
 amount_cents bigint not null,reason text not null check(length(reason) between 10 and 300),
 idempotency_key uuid not null,actor_id uuid references operation_accounts(id) on delete set null,created_at timestamptz not null default now(),
 unique(period_id,idempotency_key)
);
create function immutable_settlement() returns trigger language plpgsql as $$
begin
 if old.state<>'draft' and (new.snapshot is distinct from old.snapshot or new.checksum is distinct from old.checksum
   or new.driver_id<>old.driver_id or new.starts_at<>old.starts_at or new.ends_at<>old.ends_at or new.closed_at is distinct from old.closed_at
   or new.state not in ('closed','adjusted')) then raise exception 'Closed settlement is immutable' using errcode='23514'; end if;
 return new;
end $$;
create trigger settlement_immutable before update on settlement_periods for each row execute function immutable_settlement();
create function immutable_rule() returns trigger language plpgsql as $$
begin raise exception 'Rules are append-only' using errcode='23514'; end $$;
create trigger commission_rule_immutable before update on commission_rules for each row execute function immutable_rule();

create function settlement_source(did uuid, start_at timestamptz, end_at timestamptz) returns jsonb language sql stable as $$
 select coalesce(jsonb_agg(jsonb_build_object('rideId',r.id,'completedAt',r.completed_at,
   'fareCents',(coalesce(r.final_price,r.price_estimate)*100)::bigint,'tipCents',(r.tip*100)::bigint,
   'paidCents',(coalesce(r.paid_amount,0)*100)::bigint,'paymentMethod',r.payment_method,'paymentStatus',r.payment_status,
   'ruleId',rule.id,'commissionBps',rule.commission_bps) order by r.completed_at,r.id),'[]'::jsonb)
 from rides r left join lateral(select id,commission_bps from commission_rules where effective_at<=r.completed_at order by effective_at desc limit 1) rule on true
 where r.driver_id=did and r.status='completed' and r.completed_at>=start_at and r.completed_at<end_at
$$;
