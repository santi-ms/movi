-- Errores de la app en los teléfonos (JavaScript, pantalla rota, promesa sin atrapar). Sin datos personales:
-- no guarda usuario, cuenta, teléfono, token ni identificador del dispositivo, y el texto se limpia antes de entrar.
-- Los cuelgues nativos los ve Apple en App Store Connect. Se conservan 30 días (se podan al insertar).
create table client_errors (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  mode text not null check (mode in ('rider', 'driver', 'unknown')),
  platform text not null check (platform in ('ios', 'android', 'web', 'unknown')),
  app_version text,
  kind text not null check (kind in ('js_error', 'render_error', 'unhandled_rejection', 'other')),
  fatal boolean not null default false,
  message text not null,
  stack text,
  route text,
  fingerprint text not null
);
create index client_errors_created_idx on client_errors (created_at desc);
create index client_errors_fingerprint_idx on client_errors (fingerprint, created_at desc);
