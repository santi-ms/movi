-- Snapshot the existing prices verbatim; no price change or cancellation charge.
create table tariff_versions (
 id uuid primary key default gen_random_uuid(), city_id text not null, ride_type text not null,
 effective_at timestamptz not null, base_fare numeric(12,2) not null check(base_fare>=0),
 per_km numeric(12,2) not null check(per_km>=0), per_min numeric(12,2) not null check(per_min>=0),
 min_fare numeric(12,2) not null check(min_fare>=0), booking_fee numeric(12,2) not null check(booking_fee>=0),
 cancellation jsonb not null default '{"feeCents":0,"graceSeconds":0}',
 created_by uuid references operation_accounts(id) on delete set null, created_at timestamptz not null default now(),
 foreign key(city_id,ride_type) references ride_types(city_id,id), unique(city_id,ride_type,effective_at)
);
insert into tariff_versions(city_id,ride_type,effective_at,base_fare,per_km,per_min,min_fare,booking_fee)
 select city_id,id,'1970-01-01Z',base_fare,per_km,per_min,min_fare,booking_fee from ride_types;
create table coverage_versions (
 id uuid primary key default gen_random_uuid(), city_id text not null references cities(id), effective_at timestamptz not null,
 center_lat double precision not null check(center_lat between -90 and 90), center_lng double precision not null check(center_lng between -180 and 180),
 radius_km numeric not null check(radius_km between 0 and 150), enabled boolean not null default true,
 created_by uuid references operation_accounts(id) on delete set null, created_at timestamptz not null default now(), unique(city_id,effective_at)
);
insert into coverage_versions(city_id,effective_at,center_lat,center_lng,radius_km,enabled)
 select id,'1970-01-01Z',center_lat,center_lng,radius_km,is_active from cities;
create trigger tariff_no_update before update on tariff_versions for each row execute function immutable_rule();
create trigger coverage_no_update before update on coverage_versions for each row execute function immutable_rule();
alter table quotes add column tariff_snapshots jsonb not null default '{}';
alter table rides add column tariff_snapshot jsonb;
create function capture_tariff() returns trigger language plpgsql as $$
begin
 if TG_OP='INSERT' and new.quote_id is not null then
  select tariff_snapshots->new.ride_type into new.tariff_snapshot from quotes where id=new.quote_id;
 elsif TG_OP='UPDATE' and new.tariff_snapshot is distinct from old.tariff_snapshot then
  raise exception 'immutable tariff snapshot';
 end if;
 return new;
end $$;
alter function capture_tariff() set search_path from current;
create trigger ride_tariff_snapshot before insert or update on rides for each row execute function capture_tariff();
