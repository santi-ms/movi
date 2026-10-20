alter table push_outbox add column ticket_id text;
alter table push_outbox add column receipt_attempts integer not null default 0;
alter table push_outbox drop constraint push_outbox_state_check;
alter table push_outbox add constraint push_outbox_state_check check(state in ('pending','leased','accepted','sent','expired','failed'));
create index push_receipts_due_idx on push_outbox(next_attempt_at) where state='accepted';
