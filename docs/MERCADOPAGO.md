# Mercado Pago con reparto (split): diseño y pasos

21/10/2026, Claude Code, a pedido de Santino: cobrar con Mercado Pago **como en Piki**, repartiendo el pago entre el conductor y MOVI. Piki usa el modelo **Marketplace** de Mercado Pago (`src/lib/mercadopago.ts`, `src/app/api/mp/*` en el repo de Piki): cada comercio conecta su cuenta con OAuth, la preferencia de pago se crea **con el token del comercio** y lleva `marketplace_fee` (la comisión de Piki), y Mercado Pago acredita el resto al comercio. MOVI hace lo mismo con el conductor como "vendedor".

## Cómo funciona

1. **El conductor conecta su cuenta de Mercado Pago** (una vez): en la app, Cuenta → "Cobrar con Mercado Pago" abre la autorización de Mercado Pago en el navegador; al volver, la API guarda el token del conductor **cifrado**. Sin cuenta conectada el conductor solo recibe viajes en efectivo.
2. **El pasajero elige Mercado Pago** al pedir. Ese viaje solo se ofrece a conductores con la cuenta conectada; si no hay ninguno cerca, la app le dice que no hay conductores con Mercado Pago y le propone efectivo.
3. **Al terminar el viaje**, el pasajero toca "Pagar": la API crea la preferencia con el token del conductor y `marketplace_fee` = comisión de MOVI sobre la **tarifa** (la propina va entera al conductor), el pasajero paga en el checkout de Mercado Pago (navegador) y vuelve a la app.
4. **El webhook** de Mercado Pago confirma el pago (se consulta el pago a la API, no se confía en el cuerpo) y marca el viaje como pagado; el conductor lo ve en su pantalla. La comisión sale de las reglas de comisión que ya existen en el panel (si no hay una regla vigente, la comisión es 0 y queda registrado).
5. **Mercado Pago le descuenta** su propio costo de procesamiento (alrededor del 6 % más IVA, según el plazo de acreditación) **al conductor**, que es quien cobra. Los términos tienen que decirlo.

## Estado (implementado el 21/10/2026, [R-062](REGISTRO.md))

| Pieza | Estado |
| --- | --- |
| Cobro con Checkout Pro, webhook con firma, estados, reversas y conciliación (R-042) | Hecho; sin `MP_APP_ID` sigue cobrando todo a una sola cuenta |
| OAuth del conductor, tokens cifrados (AES-GCM) y renovación | **Hecho** y probado con Mercado Pago simulado: `services/mp-marketplace.ts`, `routes/mp.ts`, migración 021 |
| Preferencia con el token del conductor y `marketplace_fee` | **Hecho**: comisión = regla vigente del panel sobre la tarifa; la propina no lleva comisión |
| Viajes con Mercado Pago solo para conductores conectados, y aviso inmediato si no hay (`409 no_mp_drivers`) | **Hecho** |
| Pantalla del conductor "Cobros con Mercado Pago" (conectar, estado, desconectar) y manejo de errores en el pago del pasajero | **Hecho** en el código; sin probar con Mercado Pago real ni en un iPhone |
| Prueba con Mercado Pago real (sandbox y un pago de verdad) | **Falta**: necesita la aplicación y las credenciales de Santino (abajo) |
| Liquidación de los viajes pagados con Mercado Pago (la comisión ya se descontó al cobrar: el cálculo del panel no tiene que volver a pedírsela al conductor) | **Falta** (pedido a Codex, [BUZON](BUZON.md) B-037) |
| Términos y privacidad | Actualizados (costo de Mercado Pago a cargo del conductor, datos que se comparten) |

## Lo que tiene que hacer Santino (una sola vez)

1. En [developers.mercadopago.com.ar](https://www.mercadopago.com.ar/developers) → **Tus integraciones → Crear aplicación** (distinta de la de Piki): nombre MOVI, solución **Pagos online → Marketplace** (Checkout Pro).
2. En la aplicación, **URLs de redireccionamiento**: `https://movi-kodo-lab.vercel.app/v1/mp/oauth/callback`.
3. **Notificaciones (webhooks)**: URL `https://movi-kodo-lab.vercel.app/v1/webhooks/mercadopago`, evento **Pagos**; copiar la **clave secreta** del webhook.
4. Copiar de la aplicación: el **Client ID** (APP_ID), el **Client Secret** y el **Access Token de producción** de MOVI. **No pegarlos en el chat**: se cargan en Vercel (proyecto `movi`) como `MP_APP_ID`, `MP_CLIENT_SECRET`, `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET`; si querés, yo las cargo cuando me confirmes que las tenés a mano en tu pantalla.
5. Crear **usuarios de prueba** (un vendedor y un comprador) para probar el reparto en sandbox antes de usar dinero real.
6. Tener la cuenta de Mercado Pago de MOVI **verificada** (CUIT) para poder recibir las comisiones.

## Decisiones tomadas por defecto (se pueden cambiar)

- **Quién paga el costo de Mercado Pago:** el conductor (es el cobrador), igual que en Piki.
- **Propina:** va entera al conductor; la comisión se calcula solo sobre la tarifa.
- **Comisión:** sale de la regla vigente del panel (porcentaje); sin regla, 0.
- **Efectivo:** sigue disponible y sin comisión automática (se liquida aparte, como hoy).
- **Reembolsos y contracargos:** se gestionan desde el panel de Mercado Pago y se concilian en el panel de MOVI; no hay reembolso automático desde la app.

## Configuración de la aplicación en el panel de Mercado Pago (una sola vez)

- **Solución:** Checkout Pro, **API de Preferences** (la única que documenta `marketplace_fee` para el reparto; la API de Orders no documenta un campo equivalente).
- **Redireccionamiento:** `https://movi-kodo-lab.vercel.app/v1/mp/oauth/callback`.
- **Webhooks, modo productivo:** URL `https://movi-kodo-lab.vercel.app/v1/webhooks/mercadopago` y los eventos **Pagos (legacy)**, **Contracargos**, **Reclamos**, **Alertas de fraude**, **Vinculación de aplicaciones** y **Órdenes comerciales**. El servidor procesa los pagos (incluidos los reembolsos y contracargos, que llegan como cambios de estado del pago); los demás tipos se responden 200 y quedan en los registros como `mp_webhook_ignored` con su tipo y acción, sin contenido, para no perderlos ni hacer que Mercado Pago los reintente.
- **Variables en Vercel (proyecto `movi`, Production, sensibles):** `MP_APP_ID` (Client ID), `MP_CLIENT_SECRET`, `MP_ACCESS_TOKEN` (producción) y `MP_WEBHOOK_SECRET` (clave secreta del webhook).
