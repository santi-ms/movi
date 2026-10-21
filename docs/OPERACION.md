# Acceso de operación — backend preparado

## Consola API R-039 (19/10/2026, solo movi_test)

Contrato vigente ampliado: [API-OPERACION](API-OPERACION.md). 010–013 son aditivas y no están en producción. Colas/viajes/incidentes/auditoría se paginan por cursor. El contacto del conductor es dato no verificado si vino de su perfil social; reviewer/admin lo ven para confirmar identidad y viewer lo ve enmascarado. Decidir aprobación es acción humana con motivo auditado, nunca evidencia de documentos válidos por tener un formulario. Rechazado puede editar y repostularse explícitamente; suspendido no se autoactiva.

### Definiciones de métricas

Todas las fechas diarias se interpretan en America/Argentina/Buenos_Aires. `from/to` inclusivos, hasta 366 días; grain week comienza el lunes según date_trunc y month el primer día. Solo aparecen buckets con registros, no relleno de ceros.

- rides agrupa por fecha de **pedido histórico**: requested=count de pedidos, states estado actual de esos pedidos; canceled_by cuenta el actor registrado, cancellation_rate=canceled/requested. No equivale a cancelaciones ocurridas ese día.
- acceptance_seconds promedio max(0,accepted_at-requested_at), solo aceptados con fecha; pickup_seconds=max(0,arrived_at-accepted_at) con ambas; duration_seconds=max(0,completed_at-started_at) solo completados. NULL si no hay observaciones, no cero inventado. Distancia suma distance_m de completados del cohort de pedidos, en metros.
- financials agrupa por **finalización**, medio y grain: tarifa y propinas brutas declaradas, confirmado=paid_amount conocido (NULL→0), rating=promedio de calificaciones existentes de completados. No comisión, ingreso neto, transferencia ni prueba de dinero en un banco.
- registered_drivers/new_passengers altas durante ventana; approved_drivers_now y online_drivers_now son foto actual de cuentas aprobadas y fichas online, respectivamente; available_drivers_now añade presencia/GPS y disponibilidad de la vista; active_drivers distintos con completados en ventana.
- recurring_passengers: pasajeros con más de un completado histórico hasta fin de ventana y al menos un completado en la ventana. No cuenta registros duplicados como personas verificadas. Revisión marcada se excluye de altas, aprobación y disponibilidad; los agregados de viajes muestran los datos de la base consultada, incluido cualquier viaje sintético que un operador introduzca en esa base. El despliegue real no se mezcla con demo.

EXPLAIN con fixtures de completados en enero de 2000 sobre movi_test utilizó rides_ops_completed_idx (Index Only Scan, costo estimado 0.14–4.16, una fila estimada en esa corrida). Se agregaron índices de cola/estado/finalización y eventos; esto no mide latencia a escala productiva ni justifica forzar un índice con una tabla chica.

### Cálculo de liquidación y límites

Reglas de comisión en puntos básicos (100=1%), obligatorias, sin precio/comisión inicial inventado. Propinas 100% conductor. Default período siete días, SETTLEMENT_PERIOD_DAYS 1–31; API permite fin explícito hasta 32 días y prohíbe superposición. Panel propone límites semanales de medianoche local; cálculo usa instantes UTC `[inicio,fin)` y completed_at. Tarifa/propina/recibo se convierten de numeric(12,2) a centavos; comisión por viaje = floor((min(tarifa,confirmado)*bps+5000)/10000), únicamente cuando paid, sin comisión sobre propina. El saldo es MP confirmado menos comisión total: positivo a favor del conductor, negativo a favor de MOVI. Cash no se acredita otra vez porque el conductor declara que ya lo recibió. Importes declarados sin recibo no se inventan como cobro. Todo es un reporte pendiente de reglas comerciales, no una deuda exigible.

El cierre captura viajes, reglas e importes, calcula SHA-256 y verifica la fuente dentro del bloqueo compartido con despacho/finalización. Si cambió entre lectura y cierre, 409 para recalcular; cierres concurrentes convergen y no duplican auditoría. Snapshot cerrado inmutable por trigger; futuros cobros/propinas no lo reescriben. Ajustes con motivo, clave UUID y auditoría conservan el original; GET agrega saldo ajustado y CSV separa ajuste de comisión. No hay transferencias, autorización de cargos ni integración bancaria.

### Documentos: proveedor propuesto, todavía deshabilitado

**Actualización R-065 (21/10/2026):** el almacenamiento es **Neon cifrado** (tabla `private_objects`, AES-256-GCM, clave derivada de `SECRET_KEY`; decisión de Santino, C-DOC-01): ver [DOCUMENTOS-CONDUCTOR](DOCUMENTOS-CONDUCTOR.md). Lo que sigue es el texto anterior, sobre la memoria de prueba que se retiró en R-065. PrivateStorage tiene solo memoria simulada en test/desarrollo local, caduca en diez minutos y tiene capacidad total de 50 MB. URL firmada 60 segundos con sesión/rol revalidados; máximo diez archivos de 5 MB, cabecera MIME comprobada. No reemplaza antivirus, OCR, custodia persistente, revisión humana o política legal de retención. Recomendación pendiente: almacenamiento S3 privado, cifrado y bloqueo público, servicio regional próximo a la API, permisos mínimos por objeto y URLs cortas; no se contrata ni configura. [AWS documenta acceso temporal mediante presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html); la existencia de una URL no autoriza compartir el documento. Retención, revisión y escaneo requieren decisión C-DOC-01 antes de integrar un proveedor real.

### Acceso de Santino a operación real: propuesta

Opción recomendada: identidad exacta Google/Apple permitida por proveedor+subject verificados, rol asignado en servidor, MFA de la cuenta/IdP y sesiones operativas cortas separadas. Ventaja: revocación/roles/auditoría independientes de la app y sin token maestro; riesgos: cuenta del IdP comprometida, cambio de identidad y recuperación, MFA no demostrada por solo verificar un idToken. Alternativa: alta privada por script y entrega de sesión corta mediante canal seguro (simple pero exige procedimiento humano de rotación/revocación). Una allowlist de correo enviado por el cliente no es válida; no elevar automáticamente cualquier cuenta con igual email.

Ensayo implementado únicamente tras OPS_TEST_BOOTSTRAP=false por defecto. Para probar: MOVI_ENV=test, audiencia de prueba, OPS_TEST_IDENTITIES con provider/subject/role de fixture y token firmado simulado; POST /ops/auth/social crea/reutiliza operador, sesión 1 h y evento de auditoría. Se actualiza el rol conforme a esa lista en el siguiente ingreso. No se guardan tokens en disco ni se imprimen. La bandera se rechaza en Vercel/demo/producción.

Pasos que requerirían aprobación real posterior: confirmar identidad exacta/rol/responsables y recuperación; decidir SSO/MFA y expiración; revisar un cambio separado que habilite un mecanismo productivo sin quitar guardas de QA; configurar allowlist/secretos por canal privado en el destino aprobado; ensayar provisión/revocación y pérdida de acceso en un destino aislado; revisar commit/runbook y autorizar despliegue; validar GET /ops/me, permisos y cierre de sesión de Santino. Ninguno se ejecutó ni se supone aprobado. No basta copiar OPS_TEST_BOOTSTRAP=true a producción.

18/10/2026, Codex, R-028: regresión ampliada en movi_test. Deshabilitar cuenta o vencer sesión devuelve 401 en la siguiente solicitud; bajar reviewer a viewer devuelve 403 sin cambiar token. Solicitudes denegadas no agregan auditoría ni cambian el conductor. Los casos se restauran/eliminan dentro de la fixture de consistency; no se habilitó identidad operativa remota ni se creó una consola.

18/10/2026, Codex. Requiere migración 006. Implementación local, sin usuarios operativos ni credenciales creados en producción. No es todavía una consola web ni un flujo de revisión documental (OPS-02/03).

## Identidad y permisos

Las cuentas y sesiones de operación usan tablas propias. Un token de pasajero o conductor devuelve 401 bajo `/v1/ops`. Tokens opacos aleatorios de 256 bits, solo hash SHA-256 en DB; vencimiento, revocación y `disabled_at` se verifican en cada solicitud. No hay alta/login públicos ni un token maestro compartido en variables de entorno.

| Ruta | Permiso | Resultado |
| --- | --- | --- |
| GET /v1/ops/me | Cualquier sesión operativa válida | ID y rol propios |
| POST /v1/ops/logout | Cualquier sesión operativa válida | Revoca su sesión |
| GET /v1/ops/drivers?limit=30 | viewer, reviewer, admin | Hasta 100 fichas, sin teléfonos/documentos; revisión privada excluida |
| PATCH /v1/ops/drivers/:id/status | reviewer, admin | `{status:"approved" o "suspended",reason:string}`; motivo de 10–300 caracteres |
| GET /v1/ops/audit | admin | Últimos 100 eventos con actor, acción, destino, motivo y fecha |

La actualización del estado y su auditoría son una transacción. Se vuelve a comprobar el permiso/sesión bajo bloqueo, además del middleware. Suspender desconecta y libera ofertas; con un viaje activo responde 409 `driver_has_active_ride` para que operación lo atienda antes. No se cancela un viaje ni se aprueba documentación automáticamente. Las cuentas privadas de revisión no se administran por estas rutas.

## Ensayo privado

Desde `api/`, `node --import tsx scripts/run-integration.ts operator viewer` (o reviewer/admin) crea una cuenta de ensayo y una sesión de una hora **solo en movi_test**. Es una acción opcional/manual; no se ejecutó para provisionar un operador persistente en esta entrega. La credencial se escribe exclusivamente en `.env.ops-<rol>.local`, ignorado por Git y sin imprimirla. El comando rechaza sobrescribir ese archivo. No pegar el token en chats, documentos ni argumentos del shell; un cliente de operación debe leerlo privadamente y enviarlo como Bearer. En Windows los permisos efectivos son las ACL de la carpeta; `mode:0600` no reemplaza su revisión.

La suite `consistency` crea sus propias tres cuentas temporales de rol, verifica permisos/auditoría/suspensión/logout y las elimina al terminar. No necesita pedir OTP. Nunca reutilizar estos tokens en la app móvil.

## Antes de uso operativo

Elegir identidad institucional y acceso humano (SSO/MFA), responsables y política de expiración/provisión/rotación. El helper actual rechaza producción deliberadamente; no habilitarlo quitando la guarda. El alta real debe pasar por un proceso privado revisado y registrar quién aprobó el rol. Faltan consola, paginación operativa completa, revisión de documentos, motivos normalizados y procedimientos de incidentes/conciliación. OPS-01 tiene backend verificado; su habilitación humana permanece pendiente.

## Pagos, reversas y paso a sandbox (R-042)

Proveedor detrás de PaymentProvider; pruebas solo transporte simulado, sin credenciales ni recursos externos. Reversas enteras llevan confirmed a cero en cálculos nuevos, incluida comisión; cierres antiguos quedan inmutables y conciliación marca closed_period_changed para ajuste explícito y auditado. No hacer descuento automático al conductor, ni confundir saldo calculado con deuda legal. Conciliación diaria admin opera en fecha de finalización Argentina, repite sin duplicar flags, observa solo pagos conocidos por webhook; leer también incidentes unobserved antes de reintentar checkout uncertain. Reembolsos parciales requieren política de prorrateo y quedan rechazados para revisión.

Sandbox real pendiente: aprobar identidad comercial/titular de la cuenta, crear aplicación/cuentas comprador-vendedor de prueba en Mercado Pago, credenciales TEST separadas en destino aislado, secreto de webhook, URL HTTPS autorizada y redirects nativos, confirmar versión Payments (no mezclar Orders), probar firma/eventos duplicados/viejos, rechazo, timeout, reversa total/parcial y conciliación frente al reporte del proveedor. No usar credenciales live ni dinero real. Valores solo en gestor de secretos autorizado. Referencia primaria: [estados de Payments](https://www.mercadopago.com.ar/developers/es/docs/checkout-api-payments/response-handling/query-results?scope=prod).

## Proveedores y protección de costos (R-043)

Configurar primero cotas SMS (defaults conservadores 8/h 12/día teléfono, 20/h 50/día IP y 100/día global), alarma de presupuesto en cuenta proveedor y geografía Argentina solamente; activar mecanismos anti fraude del proveedor y revisar picos. Las ventanas fijas permiten ráfaga en el borde; protección global evita distribuir el ataque entre números/IP. IP debe provenir de proxy que sobrescriba headers, nunca confiar x-forwarded-for del cliente. No habilitar callback tras proxy cuya URL canónica difiera de PUBLIC_BASE_URL. Entrega SMS se consulta con reintentos, nunca se presupone por HTTP201. Reenvío incierto requiere revisión o nuevo OTP limitado, no automatización de POST. No se enviaron SMS reales en QA. [Twilio mensajes y estados](https://www.twilio.com/docs/messaging/api/message-resource).

Claves mapas servidor separadas de iOS/Android/web: restringir a APIs necesarias (Routes/Places/Geocoding), OAuth o IP de salida fija donde sea compatible, cuotas diarias/alarma y rotación vía gestor de secretos. No incluir clave servidor en EXPO_PUBLIC_*. Mapas nativos usan sus restricciones de bundle/package/SHA/dominio. Google no tiene caché adicional; revisar compatibilidad de almacenamiento de rutas en viajes y del mapa usado por el cliente antes de habilitar comercialmente: [políticas Routes](https://developers.google.com/maps/documentation/routes/policies) y [guía seguridad](https://developers.google.com/maps/api-security-best-practices). OSRM/Photon públicos carecen de SLA contratado; por defecto apagados en producción futura de este código. Propuesta: proveedor contratado compatible con el mapa del cliente, conservando fallback estimate explícito. Tarifas de proveedor desconocidas se registran NULL; ingresar costo presupuestado microUSD sin confundirlo con factura/tiers. Cache y circuito son por instancia, cuotas Postgres son compartidas.

## Estado de entrega R-049 — 20/10/2026

API preparada hasta 019 en movi_test, contratos API-OPERACION y API-MATRIZ/100 rutas. Panel local implementado por Claude (ops/README, a0ccc20), sin afirmar que Codex lo probó visualmente. Claude entregó autenticación productiva apagada en 445e32a/R-046, con instrucciones en [OPERADORES-ALTA](OPERADORES-ALTA.md); este encargo no la activa ni mezcla sus archivos en los commits. Las instrucciones históricas de prototipo siguen siendo ensayo, no habilitación humana actual.

Los listados de cobertura/conciliación ahora permiten cursor/nextCursor sin truncar el historial en 100 filas; GET earnings separa reversed de outstanding para evitar recobro de una reversa. Worker push verifica/renueva su lease por fila antes de enviar; una fila cuya concesión venció espera recuperación y conserva deliveryId. Retención incluye sesiones operativas expiradas/revocadas al plazo de sesión, sin borrar cuentas de operación.

Toda opción comercial/legal pendiente está centralizada en la tabla de TAREAS, con alternativa explícita. No hay comisión por defecto, transferencia, proveedor contratado, SMS real, alertas remotas ni purga productiva habilitados por esta entrega. Runbook actualizado en DESPLIEGUE-RECUPERACION; sandbox y custodia reales requieren decisiones/destinos autorizados.

## Posición del auto y proveedor de calles R-047

La posición visual usa nearest acotado a 60 m, conserva GPS para distancias/despacho y admite fallback crudo; no venderlo como posición verificada ni conducción autónoma. Caché efímera y deadline evitan bloquear polling. Proveedores simulados en todos los ensayos, no se hicieron solicitudes reales a OSRM/Google. La API productiva anterior usa OSRM público de demostración según el pedido; no cambiar su configuración sin aprobación. Para nueva activación, recomendado evaluar endpoint OSRM propio/contratado con autenticación y datos viales de ciudades elegidas, o adaptador Google Roads con permisos y términos específicos. No reutilizar indiscriminadamente una clave de Routes; nearest de Google devuelve puntos/segment IDs y requiere resolver orientación cuando corresponda. Decidir costo, SLA, región, caché/atribución y precisión con prueba nativa antes de activar. Documentación primaria: [OSRM](https://project-osrm.org/docs/v5.24.0/api/#nearest-service), [Google nearest roads](https://developers.google.com/maps/documentation/roads/nearest).

R-048: identificadores del panel y motivo approved documentados en API-OPERACION.md; panel-contract verifica la liquidación por driver_id del listado. Claude registra el panel publicado en ops/README.md (1b1b4bf); Codex no inspeccionó ese destino remoto y no lo usó para fixtures. La API nueva sigue local, requiere 001–019 y autorización independiente para desplegar.
