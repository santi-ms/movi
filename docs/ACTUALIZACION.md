# Actualización obligatoria, mala conexión y sesión vencida

20/10/2026, Claude Code ([R-055](REGISTRO.md)). Tres cosas que una app de viajes necesita para no dejar a la gente colgada: poder **sacar de circulación una versión con un defecto grave**, **avisar con claridad cuando no hay señal** y **explicar qué pasó cuando la sesión venció**. Todo está en la app y la API; **no necesita ninguna dependencia nativa nueva**.

## 1. Actualización obligatoria

**Cómo funciona.** La app manda su versión visible (`1.0.0`) en la cabecera `X-MOVI-App-Version` de cada consulta. Si en la API está definida `APP_MIN_VERSION` y la versión de la app es menor, la API responde **426 `upgrade_required`** y la app tapa todo con la pantalla "Actualizá MOVI" (con el botón "Actualizar ahora" si hay enlace). Además la app consulta la configuración pública `GET /v1/app/config` (sin sesión) al abrirse y al volver a primer plano (como mucho cada 5 minutos), así que la pantalla también aparece sin esperar a una consulta rechazada. "Ya actualicé" vuelve a consultar y devuelve la app si la exigencia ya no rige.

**Cómo se activa** (variables del proyecto `movi` en Vercel, producción; sin valores **no se exige nada**, que es como está hoy):

| Variable | Qué es | Ejemplo |
| --- | --- | --- |
| `APP_MIN_VERSION` | Versión mínima que acepta la API (`x.y.z`). Las menores reciben 426 | `1.1.0` |
| `APP_LATEST_VERSION` | Última disponible (la app todavía no la usa; queda para un aviso opcional) | `1.2.0` |
| `APP_STORE_URL` | Enlace https para actualizar: App Store (`https://apps.apple.com/ar/app/id…`) o la invitación de TestFlight | `https://apps.apple.com/ar/app/id1234567890` |

Las variables se leen al iniciar la función: después de cambiarlas hay que redesplegar (o promover un despliegue nuevo). Para **quitar** la exigencia, borrar `APP_MIN_VERSION` y redesplegar.

**Reglas para usarla bien.**

1. **Primero la versión nueva, después la exigencia.** La versión nueva tiene que estar ya disponible en la tienda (o en TestFlight) antes de subir `APP_MIN_VERSION`; si no, la gente queda bloqueada sin poder actualizar.
2. **El número que se compara es el visible (`version` de `mobile/app.config.ts`, hoy `1.0.0`), no el de la build.** Dos builds con la misma versión (como las de TestFlight, que solo cambian el número de build) no se distinguen. Para poder exigir una corrección hay que subir `VERSION` en `app.config.ts` junto con la build.
3. **No se puede bloquear lo que no manda la cabecera.** Las builds anteriores a esta función (las de TestFlight hasta hoy) no mandan la versión y **nunca reciben 426**; lo mismo una cabecera ilegible. No es una barrera de seguridad (la manda la propia app): sirve para sacar de circulación versiones con un defecto conocido, no para impedir que alguien use otra cosa.
4. **Con cuidado en horarios de viajes.** El 426 alcanza a toda la API de las apps, también a terminar un viaje o confirmar un cobro. Con un viaje en curso la pantalla le dice a la persona que sus datos están a salvo, pero conviene subir la exigencia fuera del horario de mayor actividad y avisando antes.
5. **Exentas siempre:** `/v1/app/config`, `/health`, los proveedores (`/v1/webhooks/*`) y el panel de operación (`/v1/ops/*`, `/v1/private-documents/*`).

## 2. Mala conexión

- **Tiempo máximo de 15 segundos** por consulta, también en el modo pasajero (antes una conexión colgada dejaba la pantalla esperando para siempre). Una respuesta correcta con el cuerpo cortado no se toma como éxito.
- **Aviso "Sin conexión · reintentando"** arriba. Una consulta fallida **no lo enciende por sí sola**: se comprueba con una consulta liviana a `/health` (5 segundos) y solo si esa también falla aparece. Así una consulta lenta o colgada con el resto funcionando **no** muestra "sin conexión". Sin conexión, la app reintenta cada 4 segundos; al volver, el aviso se va solo y se **refresca lo que se estaba mirando**. Tocar el aviso reintenta en el momento.
- **No hay reintento automático de acciones** (pedir, aceptar, cobrar): una acción que falla muestra el error y la persona decide, para no duplicar un viaje ni un cobro. Las consultas de lectura se siguen reintentando hasta 2 veces, como antes.
- La señal se deduce de las propias consultas (no se agregó una dependencia nativa como NetInfo), por lo que **no avisa en el instante en que se corta la señal**, sino con la siguiente consulta; en el modo conductor en línea y en el pasajero con el mapa abierto eso es cada 3 o 4 segundos.

## 3. Sesión vencida

Cuando una consulta recibe 401 con una sesión guardada (venció, se cerró en otro teléfono o se eliminó la cuenta), la app **cierra la sesión de ese modo, limpia lo guardado en memoria y muestra "Tu sesión venció. Ingresá de nuevo para seguir."** En el modo conductor además se apaga el seguimiento en segundo plano. Antes la sesión se cerraba sin explicación. Además, **al volver a la app** se hace una consulta con cada sesión guardada (como mucho cada 5 minutos) para enterarse en ese momento y no al apretar un botón.

## 4. Cómo se prueba

```bash
cd api && npx tsx scripts/run-integration.ts appversion    # 7 grupos: 426, desconocidos, exentas, CORS, mínima cambiante
cd api && npx tsx scripts/run-unit.ts                      # incluye tests/app-version.test.ts
cd api && npx tsx ../scripts/test-app-version.mts          # parte pura de la app: versión y estado de conexión
node scripts/ux-modes.mjs docs/evidence/conexion connection  # interfaz web (ver UX.md)
```

## 5. Límites

- **No probado en un iPhone** (ni con el modo avión real, ni con señal débil real, ni con VoiceOver); la web simula el corte con el navegador.
- La exigencia es por versión visible, no por número de build, y no alcanza a las builds sin cabecera (ver reglas 2 y 3).
- Falta un **aviso opcional** ("hay una versión nueva") que use `APP_LATEST_VERSION`, y el enlace de la tienda hasta que la app esté publicada (en la beta se puede usar la invitación de TestFlight).
- La pantalla se agrega a la app con la próxima build manual de Codemagic; hasta entonces las builds instaladas no la tienen.
