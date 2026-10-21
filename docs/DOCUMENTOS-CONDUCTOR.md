# Documentos de los conductores

21/10/2026, Claude Code ([R-065](REGISTRO.md)). Para aprobar a un conductor, operación revisa cuatro documentos que el conductor sube desde la app. Hasta hoy la API ya tenía las rutas, pero en producción respondían **503 `document_storage_unconfigured`**: el almacenamiento era una memoria de prueba que se borra a los 10 minutos. Esta entrega agrega el almacenamiento real (cifrado, en Neon) y la pantalla de la app.

## Decisiones (Santino, 21/10/2026)

| Tema | Decisión | Por qué / alternativa |
| --- | --- | --- |
| Dónde se guardan | **En Neon, cifrados** (tabla `private_objects`) | Sin contratar un servicio nuevo ni cargar variables: la clave sale del `SECRET_KEY` que ya tiene la API. Sirve para el piloto; más adelante se puede pasar a un bucket privado (S3) cambiando solo `PrivateStorage` |
| Qué se pide | **Los cuatro**: DNI, licencia de conducir, cédula verde o título del vehículo, seguro | Son los cuatro tipos que ya acepta la API (`identity`, `license`, `vehicle`, `insurance`). Hoy no es obligatorio para el servidor: la app los pide y operación ve cuáles faltan |

## Cómo funciona

- **App** (`mobile/src/app/driver/documents.tsx`, modo conductor): una tarjeta por documento con **Cámara**, **Galería** y **PDF**. Un solo archivo por tipo: al reemplazar se borra el anterior. Se llega desde "Registro recibido" (con el avance "2 de 4"), desde Tu cuenta → Documentos y, si la cuenta fue rechazada, desde la pantalla del rechazo.
- **Formato y peso:** JPG, PNG o PDF, **hasta 3 MB**. La API acepta 5 MB, pero la subida viaja en un pedido JSON y Vercel corta los de más de 4,5 MB; 3 MB de archivo son ≈4 millones de caracteres en base64. Las fotos se comprimen a JPEG con calidad 0,6; **no se midió el peso real en un teléfono**: una foto de iPhone de 12 MP debería quedar muy por debajo del tope, pero una cámara de muy alta resolución puede pasarlo. El tipo se detecta por el contenido, no por el nombre.
- **Cifrado** (`api/src/services/private-storage.ts`): AES-256-GCM con una clave **derivada de `SECRET_KEY`** (como los tokens de Mercado Pago): no hay variable nueva. El id del archivo va como dato autenticado: un documento no se puede cambiar por otro ni alterar sin que se note (`document_corrupt`). Cada archivo usa un IV distinto. **Cambiar `SECRET_KEY` vuelve ilegibles los documentos ya subidos**: no se rota sin un plan.
- **Quién lo ve:** solo operación (rol revisor o administrador), por una URL firmada de 60 segundos que queda **auditada** con quién y por qué. Nunca se muestra a pasajeros.
- **Borrado:** al quitar un documento se borra su archivo; al eliminar la cuenta del conductor se borran todos (cascada en la base).
- **Demo:** el entorno demo no guarda documentos (503) y la app muestra "Todavía no podemos recibir documentos" sin romperse.

## Cómo se activa en producción (necesita aprobación de Santino)

Solo la **migración 022** (`private_objects`) con rama de respaldo previa en Neon, más la 023 de los reportes de error, y desplegar la API. **No hay variables que cargar.** Después, probar con una cuenta de conductor real: subir los cuatro documentos, abrirlos desde el panel de operación (Conductores → documentos) y eliminar la cuenta de prueba.

## Pruebas

- `cd api && npm test` → pruebas del cifrado (ida y vuelta, otra clave, otro id, byte alterado, clave de tamaño inválido) y de la derivación desde `SECRET_KEY`.
- `cd api && npx tsx scripts/run-integration.ts documents` (solo `movi_test`) → 12 grupos: cifrado en la base, URL firmada y descarga, adulteración, límites, borrado, demo y reportes de error.
- `cd api && npx tsx ../scripts/test-app-documents-errors.mts` → la parte pura de la app (formato, peso, tipos pedidos).
- En el navegador (R-065): subida y reemplazo contra la API local, aviso de almacenamiento no disponible y estado "rechazada" con "Volver a postularme".

## Límites

- **No se probó en un iPhone:** la cámara, la galería y el selector de PDF son nativos; en la web solo se probó la galería simulada. Falta ver el permiso de cámara, el peso real de una foto y la subida con datos móviles.
- No hay antivirus, OCR ni verificación automática de identidad: operación mira cada archivo.
- Si una foto pasa los 3 MB, la app pide volver a sacarla o usar un PDF; una mejora posible es reducir el tamaño de la imagen antes de subir (`expo-image-manipulator`), que además acelera la subida con mala señal. La subida espera hasta 90 segundos: con una conexión muy lenta puede fallar y hay que reintentar.
- Retención: los documentos se conservan mientras la cuenta exista. No hay plazo definido para cuentas rechazadas o inactivas (decisión pendiente, [PRIVACIDAD-DATOS](PRIVACIDAD-DATOS.md)).
- La política de privacidad ya los declara (borrador local en `docs/legales/publicar/privacidad.md`); **no está publicada** hasta desplegar el sitio y revisarla un abogado. App Privacy: ver [APPLE-REVIEW](APPLE-REVIEW.md).
