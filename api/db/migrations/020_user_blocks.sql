-- Bloqueos entre pasajero y conductor: una persona que bloquea a otra no vuelve a coincidir con ella en el despacho
-- (ni como pedido ni como oferta). Cada bloqueo es de quien lo hizo: solo ella puede deshacerlo. Se borra con cualquiera de las dos cuentas.
create table user_blocks (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references users(id) on delete cascade,
  driver_id uuid not null references drivers(id) on delete cascade,
  blocked_by text not null check (blocked_by in ('rider','driver')),
  ride_id uuid references rides(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (rider_id, driver_id, blocked_by)
);
create index user_blocks_driver_idx on user_blocks (driver_id, rider_id);
