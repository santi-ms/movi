create or replace function record_ride_event() returns trigger language plpgsql as $$
begin
 if TG_OP='INSERT' then
   insert into ride_events(ride_id,kind,data) values(new.id,'requested',jsonb_build_object('status',new.status));
 elsif new.status is distinct from old.status or new.driver_id is distinct from old.driver_id or new.payment_status is distinct from old.payment_status
   or new.tip is distinct from old.tip or new.rating is distinct from old.rating or new.paid_amount is distinct from old.paid_amount then
   insert into ride_events(ride_id,kind,data,actor_id) values(new.id,'changed',
     jsonb_build_object('from',old.status,'to',new.status,'driverChanged',new.driver_id is distinct from old.driver_id,
       'paymentFrom',old.payment_status,'paymentTo',new.payment_status,'tipChanged',new.tip is distinct from old.tip,
       'ratingChanged',new.rating is distinct from old.rating,'receiptChanged',new.paid_amount is distinct from old.paid_amount),
     nullif(current_setting('movi.ops_actor',true),'')::uuid);
 end if;
 return new;
end $$;
create function record_offer_event() returns trigger language plpgsql as $$
begin
 if TG_OP='INSERT' then
   insert into ride_events(ride_id,kind,data) values(new.ride_id,'offer.created',jsonb_build_object('driverId',new.driver_id,'expiresAt',new.expires_at));
 elsif new.status is distinct from old.status then
   insert into ride_events(ride_id,kind,data) values(new.ride_id,'offer.changed',jsonb_build_object('driverId',new.driver_id,'status',new.status));
 end if;return new;
end $$;
create trigger offer_events after insert or update on ride_offers for each row execute function record_offer_event();
create function record_message_event() returns trigger language plpgsql as $$
begin
 insert into ride_events(ride_id,kind,data) values(new.ride_id,'message.created','{}');return new;
end $$;
create trigger message_events after insert on ride_messages for each row execute function record_message_event();
