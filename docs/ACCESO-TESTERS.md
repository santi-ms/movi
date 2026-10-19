# Ingreso de testers y revisión: decisión pendiente

## Revisión del conductor sin segundo teléfono (plan, B-010 de Claude)

18/10/2026, Codex. Preparado a partir de APPLE-REVIEW.md, **no implementado ni desplegado**. Hoy no existe un generador automático de pasajeros para la cuenta de revisión; las notas con ese supuesto siguen siendo un borrador. El demo público, su base y su activación siguen pendientes de decisión de Santino.

- Una vez aprobado el destino aislado, habilitar un generador solo con MOVI_ENV=demo, host aprobado y cuenta persistida is_review que coincida con REVIEW_DRIVER_PHONE/allowlist. Un flag propuesto DEMO_REVIEW_RIDES, por defecto false y rechazado fuera de demo, necesitará implementación; no configurarlo todavía como si ya funcionara.
- Al conectarse, crear a lo sumo un pasajero/viaje sintético por conductor de revisión. Usar el mismo despacho y endpoints de aceptación/PIN/fin/cobro, con identidad y datos claramente ficticios; no generar pedidos a otros conductores ni mezclarlo con producción. El PIN propuesto REVIEW_RIDE_PIN se entregaría de forma privada en notas, nunca embebido en la app o MD; hoy tampoco está implementado.
- El origen/destino de referencia en Oberá debe poder probarse desde el lugar del revisor. El backend actual exige GPS fresco y cercanía reales para Llegué: un revisor en otro país no completará ese paso solo por tener un PIN fijo. Hace falta definir con Claude un recorrido demo explícito de ubicación simulada acotado a esa cuenta/entorno, o un mecanismo equivalente ensayado. No quitar globalmente las validaciones de GPS/distancia ni presentar esa ubicación sintética como GPS real.
- Al desconectarse/cerrar sesión, cancelar ofertas de esa fixture y evitar reaparición durante viaje activo. Permitir reiniciar tras completar/cancelar con una cotización/identificador nuevos; limpieza acotada por marca y IDs. No cobrar dinero, enviar SMS ni usar aprobaciones de personas reales.
- Criterio de aceptación antes de usar las notas: un único iPhone fuera de Oberá completa oferta → llegada → PIN → fin → efectivo, en ambos temas; teléfono no permitido falla, is_review fuera de demo falla y no hay doble pedido en reconexiones. Mantener las notas entre corchetes hasta contar con esa evidencia.

Las variables propuestas no se agregan al entorno efectivo ni al ejemplo de producción. La lista vigente de abajo prepara únicamente funcionalidades ya existentes. Este plan complementa el runbook; no es autorización para crear recursos ni modificar Vercel/Neon.

## Plan de primera beta — preparado, sin ejecutar (continuación de R-013)

La app ya integra from-passenger y from-driver (Claude, R-013). No necesita otra implementación de intercambio. Falta que Santino apruebe un demo HTTPS propio y el destino del build. Esta entrega no crea proyectos, ramas, deployments ni variables remotas, ni solicita push implícitamente.

1. Aprobar nombre/destino de un proyecto Vercel de demo, raíz api y región gru1, con dominio distinto del operativo. Git debe publicar únicamente el commit revisado; no enlazar un push automático a main como forma de probarlo.
2. Preparar DB/rol/credenciales propios en São Paulo, vacíos o con esquema y semillas sintéticas; no copiar personas, sesiones ni pagos reales. No usar la movi_test compartida durante una beta externa. Registrar manifiesto del destino aprobado antes de adaptar el provisionador privado, que hoy solo admite movi_test.
3. Aplicar 001–006; cargar exclusivamente ciudades/tarifas y vehículos de demostración. Preparar una identidad privada de revisión para ambos modos y comprobar sus marcas is_review. No retirar guardas para reutilizar el helper contra cualquier host.
4. Transferir variables en privado, verificar salud y flujo ingreso → ambos modos → viaje → efectivo → propina → ganancias. Probar 403 con teléfono ajeno y rechazo de tokens de revisión fuera del demo. Repetir negativos de concurrencia en QA, sin mezclar ensayos destructivos con testers.
5. Claude configura la URL HTTPS aprobada en el build único y las notas privadas de revisión. Dejar visible que es demostración; cuentas y vehículos sintéticos. Probar en iPhone antes de distribuir TestFlight. Sin Mercado Pago ni SMS reales.
6. Registrar commit/deployment/URL/DB y resultado; dar acceso privado a los testers aprobados. Los pasos iOS y distribución se mantienen a cargo de Claude/Santino en IOS.md.

| Variable del demo | Valor o procedencia preparada |
| --- | --- |
| MOVI_ENV | demo |
| DATABASE_URL | Secreto nuevo del destino aislado aprobado; no producción ni QA activa |
| DEMO_DATABASE_HOST | Host exacto de esa DB, normalizado sin -pooler |
| PREVIEW_DATABASE_HOST | Mismo host si VERCEL_ENV=preview |
| SECRET_KEY | Aleatoria propia, mínimo 32 caracteres; no reutilizar otra |
| DEMO_PHONES | Allowlist privada explícita, +549 y diez dígitos |
| REVIEW_DRIVER_PHONE / REVIEW_DRIVER_CODE | Par privado: teléfono permitido y código de seis dígitos; no incrustar en cliente/MD |
| REVIEW_PHONE / REVIEW_CODE | Vacíos: el acceso privado compartido de conductor también habilita al pasajero |
| OTP_DEV_MODE | false para distribución; el acceso privado no depende de __DEV__ ni expone devCode |
| SIMULATED_DRIVERS | true |
| DRIVER_AUTO_APPROVE | false; solo revisión marcada se aprueba en demo |
| SIM_TIME_SCALE | 1 para recorridos de beta; aceleración solo si se comunica y se prueba expresamente |
| COVERAGE_MODE | strict, con ciudad de demo explícita en semillas |
| PUBLIC_BASE_URL | URL HTTPS propia del demo aprobado |
| GOOGLE_MAPS_API_KEY | Clave restringida del entorno, si se aprueba; sin ella el mapa/ruta de desarrollo requiere validar cobertura |
| TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM / TWILIO_MESSAGING_SERVICE_SID | Vacíos |
| MP_ACCESS_TOKEN / MP_WEBHOOK_SECRET | Vacíos; demo rechaza token de cobro |

No cargar TEST_DATABASE_HOST/TEST_BRANCH_ID ni credenciales de scripts en Vercel. No sobreescribir variables de Production del proyecto operativo. El archivo privado de revisión actual es evidencia local en movi_test, no un paquete de variables listo para copiar a una DB nueva. Guía de publicación y recuperación: [DESPLIEGUE-RECUPERACION](DESPLIEGUE-RECUPERACION.md).

18/10/2026, Codex. La app única ar.movi.app apunta hoy a la API de producción. Sin SMS configurado, ambos inicios OTP responden 501 sms_not_configured: instalar TestFlight no evita este bloqueo. No se cambiaron variables ni recursos de producción.

## Opciones concretas para Santino

| Opción | Qué habilita | Qué falta autorizar/verificar |
| --- | --- | --- |
| **Demo aislado para la primera beta y revisión (recomendado ahora)** | Pruebas sin costo de SMS, solo teléfonos privados permitidos, flota simulada y cuenta de conductor de revisión | Aprobar un despliegue demo con DB aislada, variables específicas y que el build de beta apunte a su URL; Claude integra la app |
| SMS real con Twilio | Ingreso de personas con su celular y verificación de entrega real | Cuenta/proveedor, remitente o Messaging Service habilitado para Argentina, credenciales en Vercel y ensayo autorizado con teléfonos reales; costos y límites deben confirmarse antes de activar |

Recomendación técnica: usar demo aislado para probar los dos modos y preparar la revisión; activar SMS real antes de una beta que necesite validar números/operación reales. El demo no demuestra entrega SMS ni habilita un lanzamiento comercial. No convertir el dominio actual de producción a demo ni apuntarlo a datos operativos.

## Adaptador listo

Se conserva Twilio para aprovechar la integración existente. Variables: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN y TWILIO_FROM **o** TWILIO_MESSAGING_SERVICE_SID. El adaptador SMS no acepta un remitente whatsapp:. Solicitud con plazo de 8 segundos, sin reintento automático que pueda duplicar mensajes/costos. Errores HTTP, rechazo del proveedor, respuesta malformada, timeout y red devuelven errores de API sin detalles privados. Si el proveedor falla se invalida el OTP reservado; el cooldown evita insistencia inmediata.

Un mensaje aceptado/en cola no demuestra entrega al teléfono. Referencia oficial: [Twilio Messages](https://www.twilio.com/docs/messaging/api/message-resource). Pendiente: validar entrega/reenvío, teléfonos autorizados, límites de cuenta y estados de entrega reales. No se contrató ni invocó un proveedor real.

## Configuración que se prepararía al aprobar demo

- MOVI_ENV=demo y DEMO_PHONES con lista explícita de números sintéticos/privados, en formato +549 y diez dígitos.
- DATABASE_URL y SECRET_KEY propios del entorno; nunca las credenciales de producción. DEMO_DATABASE_HOST debe coincidir con el host aislado; PREVIEW_DATABASE_HOST si se usa un preview. Demo rechaza MP_ACCESS_TOKEN.
- OTP_DEV_MODE=true solo en demo/development/test. La interfaz debe distinguir el demo; el código solo aparece cuando el cliente también permite mostrarlo. Para builds de distribución, usar accesos privados de revisión con código fijo comunicado de forma privada; no depender de __DEV__.
- SIMULATED_DRIVERS=true, sin Mercado Pago ni cargos reales; DRIVER_AUTO_APPROVE=false y acceso de revisión acotado.
- URL del build hacia el demo y notas para testers con los dos modos. **Pendiente de integración de Claude**: esta entrega no modifica mobile/, codemagic.yaml, IOS.md ni UX.md.

No guardar teléfonos privados/códigos en este documento ni en las notas públicas de la app. Las credenciales se mantienen fuera de Git y se comparten solo en el canal privado de revisión autorizado. Los detalles de la cuenta de conductor y el contrato de ingreso compartido se documentan junto con su implementación.

## Cuenta privada de revisión de los dos modos

Preparación reproducible desde api/: `node --import tsx scripts/prepare-review.ts`. Solo admite la base fija movi_test de la rama de integración, crea/reutiliza el archivo **ignorado** api/.env.review.local y nunca imprime sus valores. Contiene REVIEW_DRIVER_PHONE y REVIEW_DRIVER_CODE aleatorios, DEMO_PHONES, host aislado y una clave propia. No convierte una cuenta normal en revisión. Provisiona ficha de conductor de prueba aprobada; las demás cuentas siguen pendientes salvo configuración de desarrollo.

La marca is_review persiste en users/driver_accounts: los middleware bloquean estas cuentas fuera de demo aun si se retiraron las variables. Los conductores de revisión tampoco aparecen como disponibles fuera de demo. Los tokens del ensayo se cierran; el número/código sirven para volver a ingresar mediante OTP normal del demo. La prueba usa datos sintéticos y no representa un conductor real verificado.

Servidor local de esa configuración, sin tocar el de Claude: `node --import tsx --env-file=.env.review.local src/dev-server.ts` desde api/ (puerto 8789). Para Apple/TestFlight sigue pendiente aprobar un demo HTTPS aislado, trasladar las variables en privado y que Claude configure el build/notas de revisión hacia ese entorno. **La cuenta no está habilitada en la API pública actual**, deliberadamente. No se puede dar acceso de revisión de conductor en el entorno operativo con esta configuración.
