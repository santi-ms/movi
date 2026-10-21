-- Documentos privados de los conductores (DNI, licencia, cédula del vehículo, seguro) guardados en la base, CIFRADOS.
-- El contenido llega en `sealed` ya cifrado con AES-256-GCM (clave DOCUMENT_ENCRYPTION_KEY, que vive fuera de la base) y el
-- id del objeto como dato autenticado, así que quien lea la base sin la clave no ve nada y un archivo no se puede cambiar por otro.
-- Se borran junto con la cuenta del conductor. Reemplaza al almacenamiento de prueba en memoria, que en producción devolvía 503.
create table private_objects (
  key uuid primary key,
  owner_id uuid not null references driver_accounts(id) on delete cascade,
  mime text not null check (mime in ('application/pdf', 'image/jpeg', 'image/png')),
  size_bytes int not null check (size_bytes > 0 and size_bytes <= 5242880),
  sealed text not null,
  created_at timestamptz not null default now()
);
create index private_objects_owner_idx on private_objects (owner_id);
