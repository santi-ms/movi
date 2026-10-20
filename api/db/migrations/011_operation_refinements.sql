-- Preserve the historical request timestamp when support starts another search.
alter table rides add column dispatch_requested_at timestamptz;
alter table rides add column support_resolved_at timestamptz;
create or replace function immutable_settlement() returns trigger language plpgsql as $$
begin
 if old.state<>'draft' and (new.snapshot is distinct from old.snapshot or new.checksum is distinct from old.checksum
   or new.driver_id<>old.driver_id or new.starts_at<>old.starts_at or new.ends_at<>old.ends_at or new.closed_at is distinct from old.closed_at
   or new.created_at is distinct from old.created_at or new.state not in ('closed','adjusted')) then
   raise exception 'Closed settlement is immutable' using errcode='23514'; end if;
 return new;
end $$;
