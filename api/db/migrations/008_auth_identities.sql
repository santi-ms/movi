-- Ingreso con Google y Apple: la cuenta sigue siendo del celular verificado por SMS; esto solo recuerda
-- qué identidad de Google o Apple ya confirmó ese celular, para entrar la próxima vez sin código.
create table auth_identities (
  provider text not null check (provider in ('google', 'apple')),
  subject text not null check (length(subject) between 1 and 255),
  phone text not null,
  email text,
  created_at timestamptz not null default now(),
  primary key (provider, subject)
);
-- Un celular tiene como mucho una identidad de cada proveedor.
create unique index auth_identities_phone_provider_idx on auth_identities (phone, provider);
