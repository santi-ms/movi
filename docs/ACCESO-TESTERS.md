# Ingreso de testers y revisión: decisión pendiente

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
