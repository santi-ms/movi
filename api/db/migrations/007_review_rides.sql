-- Marca inequívoca: estos viajes pertenecen exclusivamente a una cuenta de
-- revisión. No son pedidos públicos ni necesitan un usuario/teléfono ficticio.
alter table rides add column review_driver_account_id uuid references driver_accounts(id) on delete cascade;
create index rides_review_account_idx on rides(review_driver_account_id) where review_driver_account_id is not null;
create unique index rides_review_one_pending_idx on rides(review_driver_account_id)
  where review_driver_account_id is not null and
  (status in ('searching','accepted','arrived','in_progress') or (status='completed' and payment_status='pending'));
