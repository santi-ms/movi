# Migraciones reproducibles y contraste de esquema

18/10/2026, Codex, R-019/API-06. Se conservan intactos 001–009. Producción tiene 001–009 según R-038; este encargo aplica nuevas migraciones únicamente en movi_test. Estado operativo y reversa: [DESPLIEGUE-RECUPERACION](DESPLIEGUE-RECUPERACION.md).

## Comandos en QA

Desde api/:

```text
node --import tsx scripts/run-integration.ts migrations
node --import tsx scripts/run-integration.ts migrate
node --import tsx scripts/run-integration.ts schema
node --import tsx scripts/run-integration.ts privacy
```

El runner valida MOVI_ENV=test, rama, host y DB exactos de movi_test y rechaza Vercel/producción. `migrations` crea un schema temporal propio, aplica todo desde vacío, verifica índices/columnas/cascadas/vista, prueba migradores concurrentes/checksum alterado/fallo de DDL y elimina solo ese schema. No crea ni restaura ramas ni modifica los datos de public. `migrate` aplica pendientes en public y prepara su ledger; `schema` solo contrasta. `privacy` abre un servidor HTTP local efímero para dos clientes y lo cierra, sin usar 8787/8788/8789 ni Expo.

## Motor y ledger

Cada archivo usa una transacción y un bloqueo de migraciones por schema; la condición de aplicado se vuelve a leer después de adquirirlo. No se ejecuta dos veces si otro migrador termina mientras se espera. Un fallo revierte DDL y registro juntos. El parser respeta strings, identificadores, comentarios anidados y cuerpos dollar-quoted; no corta una función por sus puntos y coma internos. Los archivos nuevos guardan SHA-256 normalizado a LF; una modificación posterior se rechaza. No usar CREATE INDEX CONCURRENTLY en este runner transaccional.

`schema_migrations.checksum` es metadata de control inicializada por el runner. Las seis migraciones históricas de movi_test no tenían checksum y permanecen NULL: no se inventa una prueba del pasado ni se reejecutan para rellenarlo. El baseline histórico requiere revisión; el contraste estructural actual y el ensayo vacío son evidencia distinta. Se rechazan entradas del ledger sin archivo local y checksums distintos. El informe `schema` compara siete columnas/tipos/nulabilidad, tres índices críticos y sus filtros, tres cascadas y la vista de despacho; no constituye un diff completo de todas las funciones/permisos/columnas de Postgres.

Migraciones usan conexión directa. Solo en QA, después de validar la URL/DB conocidas, el runner transforma el hostname -pooler al hostname directo del mismo endpoint y vuelve a validar; no cambia variables ni archivos. Fuera de QA se exige una URL directa y MIGRATION_DATABASE_HOST exacto revisado. Nunca editar integration-target.json para hacer pasar un destino productivo por QA.

## Antes de otro destino

R-028: 007_review_rides.sql añade marca de propietario privado, cascada y unicidad de pedido/cobro pendiente de revisión. Los siete archivos pasaron desde esquema vacío y 007 se aplicó solo en movi_test con checksum. Requiere 007 antes del nuevo snapshot API, incluso si DEMO_REVIEW_RIDES=false, porque las consultas normales excluyen explícitamente las filas marcadas. No aplicar en producción por inferencia; sigue pendiente aprobar el destino y su plan de recuperación.

Revisar host/DB/rol, aprobación y punto de recuperación; confirmar schema_migrations, duplicados previos al índice 006 y compatibilidad del código. Un ensayo en schema vacío no demuestra una restauración de producción ni un RPO/RTO. Crear un ensayo de restauración en una rama dedicada sigue pendiente de aprobación; no resetear producción para comprobar este documento.

## Extensión B-028 / R-044

Ensayo actual 001–019; no editar archivos aplicados. Incluye datos previos de 008 con identidad/teléfono compartidos y verifica enlaces tras 009; cierre previo a 013 sobrevive borrado de conductor sin mutar checksum. Tarifas 014 copia exactamente datos actuales, no cambia precios ni reescribe viajes anteriores. 017 incorpora recibos anteriores verificados como estado aprobado, preservando constancia; investigar duplicados de proveedor/ride antes de aplicar a un destino voluminoso. 018/019 son cuotas/retención; ejecutar purga es una acción separada apagada por defecto. El runner de schema contrasta además del ensayo: no se afirma que el audit estructural parcial cubra cada tabla nueva; su conducta se prueba en operations/tariffs/push/payments/providers/hardening.
