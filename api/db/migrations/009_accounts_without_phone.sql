-- Cuentas sin celular: se puede entrar con Google o Apple sin verificar un número por SMS. El celular pasa a ser un
-- dato opcional que se puede exigir más adelante (variable REQUIRE_VERIFIED_PHONE). Las identidades de Google y Apple
-- ahora cuelgan de la cuenta y no del número.
alter table users alter column phone drop not null;
alter table driver_accounts alter column phone drop not null;

alter table auth_identities add column user_id uuid references users(id) on delete set null;
alter table auth_identities add column driver_account_id uuid references driver_accounts(id) on delete set null;
update auth_identities i set user_id = u.id from users u where u.phone = i.phone;
update auth_identities i set driver_account_id = a.id from driver_accounts a where a.phone = i.phone;
delete from auth_identities where user_id is null and driver_account_id is null;
drop index auth_identities_phone_provider_idx;
alter table auth_identities drop column phone;

-- Una cuenta tiene como mucho una identidad de cada proveedor; una identidad sirve a una cuenta de cada modo.
create unique index auth_identities_user_provider_idx on auth_identities (user_id, provider) where user_id is not null;
create unique index auth_identities_driver_provider_idx on auth_identities (driver_account_id, provider) where driver_account_id is not null;
