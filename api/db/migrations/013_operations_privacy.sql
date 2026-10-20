-- Retain calculations without retaining the erased driver's profile.
alter table settlement_periods alter column driver_id drop not null;
alter table settlement_periods drop constraint settlement_periods_driver_id_fkey;
alter table settlement_periods add constraint settlement_periods_driver_id_fkey foreign key(driver_id) references drivers(id) on delete set null;
create or replace function immutable_settlement() returns trigger language plpgsql as $$
begin
 if old.state<>'draft' and (new.snapshot is distinct from old.snapshot or new.checksum is distinct from old.checksum
   or (new.driver_id is distinct from old.driver_id and new.driver_id is not null)
   or new.starts_at<>old.starts_at or new.ends_at<>old.ends_at or new.closed_at is distinct from old.closed_at
   or new.created_at is distinct from old.created_at or new.state not in ('closed','adjusted')) then
   raise exception 'Closed settlement is immutable' using errcode='23514'; end if;
 return new;
end $$;
-- Freeze function lookup to the schema that the migrator explicitly selected.
-- This also makes scratch-schema behavioural tests independent of public.
alter function ops_assert_session(uuid,text[]) set search_path from current;
alter function record_ride_event() set search_path from current;
alter function record_offer_event() set search_path from current;
alter function record_message_event() set search_path from current;
alter function immutable_settlement() set search_path from current;
alter function immutable_rule() set search_path from current;
alter function settlement_source(uuid,timestamptz,timestamptz) set search_path from current;
