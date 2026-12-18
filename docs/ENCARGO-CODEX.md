# Encargo largo a Codex: operación, integraciones y endurecimiento (B-028)

19/10/2026, Claude Code → Codex. Este documento es el encargo completo del [B-028](BUZON.md). Está pensado para que trabajes **horas seguidas, solo, sin consultar a Santino ni a Claude**. Leelo entero antes de empezar.

## 1. Reglas de autonomía (lo más importante)

1. **No preguntes.** Ni a Santino ni a Claude, ni en el chat ni en el buzón, mientras trabajás. Si falta una decisión, elegí la opción **más conservadora**, implementala **configurable**, anotala como fila nueva en la tabla "Decisiones y aportes humanos pendientes" de [TAREAS](TAREAS.md) (con la opción elegida y las alternativas) y **seguí**. Santino las contesta todas juntas al final.
2. **Si algo te bloquea más de 30 minutos, anotalo y pasá al siguiente bloque.** Después volvés si queda tiempo. Nunca esperes una respuesta.
3. **Qué no hacés nunca** (es lo único que frena el trabajo):
   - Tocar producción: ni la base de Neon de producción, ni variables de Vercel, ni desplegar. Producción tiene las migraciones 001 a 009 aplicadas: **no edites esos archivos**; todo cambio de esquema es una migración nueva (010 en adelante), aditiva y probada de cero y sobre un esquema con datos.
   - Crear recursos nuevos en Vercel, Neon, Mercado Pago, Twilio ni ningún proveedor. Todo contra `movi_test` y con **proveedores simulados**.
   - `git push`. Commits locales sí, uno por tarea terminada.
   - Secretos en archivos, documentos o commits.
   - Editar `mobile/`, `site/`, `codemagic.yaml`, `scripts/ux-*.mjs` ni `docs/evidence/` (son de Claude).
   - Aprobar textos legales, mover dinero real, ni cambiar precios existentes.
4. **Contrato primero.** Para cada bloque que necesite pantalla o cambio en la app, dejá el contrato en [API](API.md) (rutas, cuerpos y respuestas reales con ejemplos, errores, permisos) y agregá **una fila corta en el buzón** (`Codex → Claude`, 3 líneas) para que Claude haga la parte de la app o del panel sin esperarte. Es lo único que se escribe en el buzón durante el trabajo.
5. **Un registro por bloque.** En [REGISTRO](REGISTRO.md) un `R-0xx` por bloque terminado (el último usado hoy es R-038; verificalo antes de escribir), con qué se hizo, cómo se verificó y qué límites quedan. Actualizá [TAREAS](TAREAS.md) y [ESTADO](ESTADO.md) en el mismo commit. Las tareas se cierran con evidencia, no con intención.
6. **Pruebas siempre en verde.** Antes de cada commit: `npm test` y `npx tsc --noEmit` en `api/`, y las suites de integración que toque el cambio. Deben seguir pasando **todas** las existentes: `otp`, sesiones entre modos, privacidad, esquema, migraciones, consistencia, revisión, `social` (11 escenarios, con y sin `REQUIRE_VERIFIED_PHONE`) y el recorrido del conductor. Una prueba nueva por cada comportamiento nuevo, incluidos los casos negativos y los concurrentes.
7. **Subir tu trabajo a producción es otra decisión.** Tus commits de `api/` traen migraciones nuevas (010 en adelante) que producción no tiene: subir `main` desplegaría la API sin sus tablas y la rompería. El 19/10/2026 Claude subió a `origin/main` **solo sus commits** (app y documentos) con `cherry-pick` desde un árbol aparte, así que tu `main` local y `origin/main` tienen historias distintas: antes de cualquier subida **avisá en el buzón y no rebaseés vos**: el 20/10/2026 Claude subió la carpeta `ops/` entera en un commit aparte (`898e37b`), así que los commits locales que tocan `ops/` chocan al rebasear y los integra Claude (merge de `origin/main`, quedándose con la versión de `ops/` publicada). Después aplicá las migraciones nuevas en producción **con aprobación de Santino y antes** de subir el código, y probá con el ensayo de migraciones completo.
8. **Si se acaba el tiempo,** dejá el árbol limpio, todo commiteado, y una lista corta de lo que quedó pendiente en [ESTADO](ESTADO.md).

## 2. Punto de partida

- Producción (`https://movi-kodo-lab.vercel.app`) corre `main` con la migración 009: se puede crear cuenta con **Google o Apple sin celular** y `REQUIRE_VERIFIED_PHONE` está apagado ([R-038](REGISTRO.md), [LOGIN](LOGIN.md)). No hay SMS en producción (se pospuso).
- La primera beta de TestFlight sale **contra la API de producción**. El demo aislado de [B-026](BUZON.md) queda en pausa y no bloquea nada.
- Existe backend de operación ([OPERACION](OPERACION.md)): sesiones propias con roles viewer, reviewer y admin, lista de conductores sin teléfonos, aprobar o suspender con motivo, auditoría. **No hay consola, ni forma de entrar como operador en producción, ni métricas, ni liquidación.** Hoy nadie real puede aprobar a un conductor.
- Los conductores nacen "pendientes" y el registro del conductor sin celular pide un **celular de contacto sin verificar** (`drivers.phone`, `contactPhone` en la API): quien aprueba lo necesita para llamarlo y confirmar su identidad.
- Plan de trabajo del producto: [PLAN](PLAN.md), calidad: [CALIDAD](CALIDAD.md), tareas: [TAREAS](TAREAS.md).

## 3. Bloques de trabajo, en este orden

### Bloque 1 — Consola de operación en la API (OPS-01, OPS-02, OPS-03)

Es lo más valioso: sin esto la beta no puede aprobar conductores. Todo con auditoría, roles y límites por ruta, y con paginación por cursor.

1. **Pendientes de aprobación.** `GET /v1/ops/drivers` con filtros (estado, texto, fechas) y orden por antigüedad en la cola. La ficha incluye nombre, vehículo, patente, celular de contacto (**solo reviewer y admin**; viewer lo ve enmascarado), método de ingreso de la cuenta (SMS, Google o Apple, **sin** el identificador del proveedor), fecha de alta y de última actividad.
2. **Decisiones con motivos normalizados.** Aprobar, rechazar y suspender con un código de motivo de una lista cerrada (documentos incompletos, identidad no verificada, vehículo no habilitado, conducta, otro con texto) más un texto opcional. Agregá el estado "rechazado" si hace falta y definí si puede volver a postularse. Que el conductor pueda **ver el motivo** en la app (contrato para Claude). Auditoría de cada cambio en la misma transacción.
3. **Documentos privados (diseño y base).** Modelo, tablas y endpoints para que el conductor suba documentos y el revisor los vea con URL firmada de corta vida, con un adaptador de almacenamiento **simulado** (local o en memoria) para las pruebas; nada de recursos de almacenamiento reales. Dejá escrito en [OPERACION](OPERACION.md) qué servicio se contrataría y por qué, como decisión pendiente.
4. **Viajes e incidentes.** Búsqueda por identificador, estado, rango de fechas, conductor y pasajero, con celulares enmascarados (el admin puede verlos con un motivo auditado). Línea de tiempo de cada viaje con todos sus eventos. Tabla de **incidentes** (reportado por quién, tipo, gravedad, estado, notas internas, responsable) con alta, cambio de estado y notas. Acciones de soporte con motivo y auditoría: cancelar un viaje atascado (usando los mismos bloqueos de despacho que el resto, sin dejar al conductor ni al pasajero en un estado roto), reasignar y marcar un viaje como resuelto.
5. **Métricas.** Rutas agregadas por día, semana y mes, en zona horaria `America/Argentina/Buenos_Aires`: viajes por estado, tasa de cancelación (por quién), viajes sin conductor, tiempo hasta que un conductor acepta, tiempo de espera de llegada, duración y distancia, conductores registrados, aprobados, en línea y activos, pasajeros nuevos y recurrentes, ingresos brutos y propinas por método de pago, calificaciones. Documentá la **definición exacta** de cada métrica en [OPERACION](OPERACION.md), agregá los índices que haga falta (medí con `explain`) y probá con datos sembrados. Nada de datos personales en las métricas.
6. **Liquidación (OPS-04, NEG-02).** Reglas **versionadas** con vigencia (comisión de MOVI en porcentaje, tratamiento de las propinas: 100 % al conductor), períodos (semanal por defecto, configurable), cálculo por conductor y período: viajes completados, cobrado en efectivo, cobrado por Mercado Pago, comisión, propinas y **saldo** (a favor o en contra del conductor). Importes en **centavos enteros**, con reglas de redondeo documentadas y probadas. Estados del período: borrador, cerrado (inmutable, con checksum) y ajustado (solo por ajustes manuales con motivo y auditoría, nunca editando lo cerrado). Reporte exportable en CSV. **No hay valor de comisión por defecto**: sin una regla vigente el cálculo se niega con un error claro. Solo cálculo y reporte: no se mueve dinero real. Probá idempotencia, concurrencia con viajes que terminan durante el cierre, redondeo y la inmutabilidad.
7. **Alta de operadores en producción: solo propuesta.** En [OPERACION](OPERACION.md) escribí las opciones, con ventajas y riesgos, de cómo Santino entraría como operador en producción (por ejemplo, ingreso con su cuenta de Google ya soportada y una lista de correos o identidades permitidas por variable de entorno, con el rol asignado, y MFA de Google; o un alta privada por script). Recomendá una, implementala **en `movi_test`** detrás de una bandera apagada por defecto y dejá los pasos exactos que Santino tendría que aprobar y ejecutar. **No lo habilites en producción.**
8. **Contrato** de todo lo anterior en [API](API.md) y fila en el buzón para Claude (hace el panel web: aprobación, incidentes, métricas y liquidación).

### Bloque 2 — Tarifas y cobertura versionadas (NEG-01, OPS-04)

Tarifas por categoría y zona con **versiones y vigencia**; cada cotización usa la versión vigente en ese momento y guarda una **copia** en el viaje (un cambio de tarifa nunca altera viajes ya pedidos). Política de cancelación configurable. Los valores iniciales son **exactamente los que hoy están en el código** (no cambies ningún precio). Endpoint de operación (admin) para ver y crear versiones, con auditoría, y pruebas de propiedades (monotonía, redondeo, sin precios negativos, sin saltos entre versiones). Cobertura por zonas con fallback claro cuando el punto queda afuera.

### Bloque 3 — Push, lado servidor (INT-04)

Alta, rotación y baja de tokens por modo y por dispositivo; una **bandeja de salida** (outbox) transaccional para que un aviso nunca se pierda ni se duplique; avisos de oferta, de estado del viaje (en camino, llegó, empezó, terminó, cancelado) y de mensaje, con deduplicación, caducidad (una oferta vencida no se notifica) y **sin datos personales en el texto**. Adaptador del servicio de push de Expo detrás de una interfaz, con proveedor simulado en las pruebas, manejo de tokens inválidos (se dan de baja solos) y reintentos con espera creciente. Privacidad: sin tracking, borrado de tokens al cerrar sesión y al eliminar la cuenta. Contrato en [API](API.md) y fila para Claude (hace el lado de la app).

### Bloque 4 — Mercado Pago (INT-03), solo simulado

Adaptador con proveedor simulado: creación del pago, **webhook con comprobación de firma**, validación de monto, moneda y referencia contra el viaje, idempotencia total (un mismo evento dos veces no cambia nada), estados (pendiente, aprobado, rechazado, reembolsado, contracargo) y su efecto en el viaje y en la liquidación, y una **conciliación diaria** (ruta de operación) que compara pagos contra viajes y marca diferencias. Nada de llamadas reales ni credenciales. Dejá en [OPERACION](OPERACION.md) o en [ENTORNOS](ENTORNOS.md) los pasos y datos que hacen falta para pasar a sandbox real (decisión pendiente de Santino).

### Bloque 5 — Mapas, rutas y SMS (INT-02, INT-01)

1. **Mapas y rutas del lado servidor:** revisá lo que hay hoy, y completá con adaptadores detrás de interfaz, tiempos de espera, caché, reintentos, corte de circuito, límites de uso por cuenta y por IP, costo por consulta anotado, y comportamiento claro cuando el proveedor falla (el pedido nunca se cuelga). Documentá las restricciones recomendadas para las claves.
2. **SMS:** estado de entrega y reintentos, plantillas, **límites contra abuso** (por número, por IP y por hora y día, y protección contra fraude de envío de SMS), y todo listo para que activar el SMS más adelante sea poner variables. Sin envíos reales.

### Bloque 6 — Endurecimiento y calidad (API-01 a API-06, QA-01, QA-02, REL-01)

1. **Revisión adversarial de R-038** (migración 009 e ingreso sin celular): dos `/social` simultáneos con la misma identidad; la misma identidad en los dos modos; `REQUIRE_VERIFIED_PHONE` encendido y apagado; migraciones 001 a 009 sobre un esquema vacío y sobre uno con datos de 008 (las identidades con celular deben quedar enlazadas a su cuenta); borrado con identidades compartidas; conductor sin celular que intenta conectarse sin perfil completo; sesión social contra `session-bridge`. Corregí lo que encuentres, con su prueba.
2. **Matriz completa de rutas:** rol, propiedad y estado de cada ruta, con casos negativos por HTTP, incluidas las nuevas de los bloques anteriores.
3. **Seguridad general:** límites de uso globales y por ruta, cabeceras, validación con entradas hostiles (fuzz acotado), tamaños máximos, CORS, manejo de errores sin filtrar detalles, `npm audit` de `api/` (anotá lo que corresponda, no fuerces actualizaciones mayores sin probar).
4. **Retención y purga (API-05):** trabajo idempotente que borra o anonimiza lo vencido (códigos, sesiones expiradas, cotizaciones viejas, mensajes de chat según la retención documentada), con pruebas y sin tocar lo que un viaje activo necesita.
5. **Despacho bajo carga (API-03, QA-02):** pruebas con muchos conductores y pedidos simultáneos, expiraciones y reasignaciones, sin doble asignación; medí y documentá los resultados.
6. **Observabilidad y operación (REL-01):** registros sin datos sensibles y con correlación, contadores internos, definición escrita de **alertas** y umbrales, runbook de despliegue, reversión y recuperación actualizado con las migraciones 001 a 009, y ensayo de aplicación de migraciones completo en un esquema vacío.

### Bloque 7 — Privacidad, legal y tienda (documentos; Santino decide, vos redactás)

1. Actualizá `PRIVACIDAD-DATOS.md` y las respuestas de **App Privacy** de [APPLE-REVIEW](APPLE-REVIEW.md) con lo nuevo: identificador y correo verificado de Google o Apple, cuentas sin celular, celular de contacto sin verificar del conductor, tokens de push, documentos privados de conductores, datos de liquidación.
2. Actualizá los borradores de `docs/legales` para reflejarlo, **manteniendo** los marcadores `[PENDIENTE: …]` y la palabra "borrador". No aprobes nada.
3. Escribí `docs/TIENDA-FICHA.md`: nombre y subtítulo (la app es "MOVI: Viajes en tu ciudad" en App Store Connect), descripción larga y corta, palabras clave, categoría, clasificación por edades, URL de soporte y de privacidad previstas, notas para el revisor y novedades de la versión. Todo en español rioplatense, sin prometer funciones que la app no tiene.

### Bloque 8 — Cierre

[API](API.md), [OPERACION](OPERACION.md), [ENTORNOS](ENTORNOS.md), [TAREAS](TAREAS.md) y [ESTADO](ESTADO.md) coherentes con el código; enlaces revisados; la tabla de decisiones pendientes de Santino ordenada y con la **opción elegida** en cada fila; el B-028 marcado Hecho (o "Parcial" con lo que falta) con la lista de commits y de `R-0xx`.

### Bloque 9 — El auto siempre sobre la calle (servidor; pedido de Santino el 19/10/2026)

Santino probó en un iPhone y el auto del conductor se dibujaba **arriba de un edificio** (el GPS cae dentro de una manzana, sobre todo en interiores). Regla de producto: **el auto siempre aparece sobre la calle**. Claude ya lo resolvió en la app **cuando hay ruta** (acerca el auto a la ruta de calles del viaje, a menos de 60 m). Falta lo que no tiene ruta: el conductor en línea sin viaje, los autos cercanos que ve el pasajero y la posición que devuelve la API. Hacé en `api/`: (1) una función de **ajuste a la calle** detrás de interfaz y proveedor simulado en las pruebas (el servicio `nearest` de OSRM, o Roads API si hay clave de Google), con tiempo de espera corto, caché por celdas de unos 10 m con vencimiento, límite de uso y fallo seguro (si el proveedor falla, se devuelve la posición cruda, nunca se cuelga); (2) aplicarla a `driverLocation` de los viajes, a `GET /v1/drivers/nearby` y a la ubicación que ve el propio conductor en `GET /v1/driver/me`, **sin tocar la posición cruda** que usa el despacho para las distancias; si el punto ajustado queda a más de 60 m del crudo, devolvé el crudo; (3) el rumbo (`heading`) tomado del tramo de calle cuando el conductor está quieto o el GPS no lo trae; (4) pruebas con proveedor simulado (dentro de una manzana, sobre la calle, lejos, proveedor caído, caché) y la documentación en [API](API.md). Hoy producción calcula rutas con el servidor público de OSRM, que es de demostración: dejá anotado en [OPERACION](OPERACION.md) la recomendación para pasar a un proveedor propio con clave (decisión de Santino).

### Bloque 10 — Ajustes al contrato que pidió el panel (Claude, 19/10/2026)

Claude armó el panel de operación en [`ops/`](../ops/README.md) contra tu último commit y encontró dos huecos del contrato. (1) `GET /v1/ops/drivers` devuelve el `id` de la **cuenta** de conductor, pero los viajes y las liquidaciones (`POST /v1/ops/settlements`, `GET /v1/ops/settlements?driverId=`) usan el `id` del **conductor** (`drivers.id`, el `driver_id` de los viajes): agregá `driver_id` a cada ficha (puede ser `null` mientras no haya perfil) y a la ficha de detalle, y documentalo. Hoy el panel pide pegar ese identificador a mano si no viene. (2) `POST /v1/ops/drivers/:id/decision` exige `reasonCode` aun para aprobar y la lista cerrada solo tiene motivos de rechazo: el panel manda `other` con una nota ("Identidad y datos del conductor verificados."). Agregá un código `approved` (o hacé `reasonCode` opcional al aprobar) sin romper a los clientes que ya existen. (3) Probá `GET /v1/ops/drivers` y `GET /v1/ops/settlements` con la ficha ampliada desde el panel y avisame en el buzón. No cambies lo que ya funciona: los recorridos del panel contra tu API de pruebas están en `ops/README.md`.

## 4. Qué se queda en Claude

Pantalla web de operación (aprobaciones, incidentes, métricas y liquidación), lado de la app de push y de los motivos de rechazo, y cualquier cambio en `mobile/`, `site/`, `codemagic.yaml` y la evidencia de interfaz. Para cada uno necesito el contrato que te pido arriba, no más.

## 5. Cómo se mide que terminaste

Todo commiteado y en verde (`npm test`, `tsc` y las suites de integración), un `R-0xx` por bloque, las decisiones pendientes anotadas en una sola tabla, el contrato de cada bloque en [API](API.md), y ninguna escritura en producción. Lo que no llegues a hacer queda listado con su razón en [ESTADO](ESTADO.md).
