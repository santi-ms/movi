# Mercado Pago con reparto (split): diseño y pasos

21/10/2026, Claude Code, a pedido de Santino: cobrar con Mercado Pago **como en Piki**, repartiendo el pago entre el conductor y MOVI. Piki usa el modelo **Marketplace** de Mercado Pago (`src/lib/mercadopago.ts`, `src/app/api/mp/*` en el repo de Piki): cada comercio conecta su cuenta con OAuth, la preferencia de pago se crea **con el token del comercio** y lleva `marketplace_fee` (la comisión de Piki), y Mercado Pago acredita el resto al comercio. MOVI hace lo mismo con el conductor como "vendedor".

## Cómo funciona

1. **El conductor conecta su cuenta de Mercado Pago** (una vez): en la app, Cuenta → "Cobrar con Mercado Pago" abre la autorización de Mercado Pago en el navegador; al volver, la API guarda el token del conductor **cifrado**. Sin cuenta conectada el conductor solo recibe viajes en efectivo.
2. **El pasajero elige Mercado Pago** al pedir. Ese viaje solo se ofrece a conductores con la cuenta conectada; si no hay ninguno cerca, la app le dice que no hay conductores con Mercado Pago y le propone efectivo.
3. **Al terminar el viaje**, el pasajero toca "Pagar": la API crea la preferencia con el token del conductor y `marketplace_fee` = comisión de MOVI sobre la **tarifa** (la propina va entera al conductor), el pasajero paga en el checkout de Mercado Pago (navegador) y vuelve a la app.
4. **El webhook** de Mercado Pago confirma el pago (se consulta el pago a la API, no se confía en el cuerpo) y marca el viaje como pagado; el conductor lo ve en su pantalla. La comisión sale de las reglas de comisión que ya existen en el panel (si no hay una regla vigente, la comisión es 0 y queda registrado).
5. **Mercado Pago le descuenta** su propio costo de procesamiento (alrededor del 6 % más IVA, según el plazo de acreditación) **al conductor**, que es quien cobra. Los términos tienen que decirlo.

## Lo que ya existe en MOVI y lo que falta

| Pieza | Estado |
| --- | --- |
| Cobro con Checkout Pro desde la cuenta de MOVI, webhook con firma, estados, reversas y conciliación (R-042) | Hecho y probado con un proveedor simulado; **sin reparto** (el pago entra todo a una sola cuenta) |
| OAuth del conductor, token cifrado y renovación | **Falta** |
| Preferencia con el token del conductor y `marketplace_fee` | **Falta** |
| Viajes con Mercado Pago solo para conductores conectados | **Falta** |
| Pantallas: conectar/desconectar en el conductor; "Pagar" y regreso en el pasajero; "esperando el pago" en el conductor | **Falta** (el botón de pago del pasajero existe, sin reparto) |
| Términos (costo de Mercado Pago a cargo del conductor, comisión) | **Falta** |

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
