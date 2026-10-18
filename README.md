# MOVI

Plataforma de transporte para Argentina desarrollada por Santino con Codex y Claude Code. Una sola app para iPhone (y Android después) con modo pasajero y modo conductor, más una API propia. Objetivo: producto completo y profesional, primero iOS/App Store y después Android/Play Store.

**Estado: en desarrollo.** La API está publicada en Vercel en São Paulo; desarrollo y pruebas usan una base aislada. El modo conductor tiene sus pantallas conectadas y un recorrido web verificado; [evidencia y límites](docs/CONDUCTOR.md). No se ha certificado aquí un viaje completo entre teléfonos ni preparación para tiendas.

## Continuar el proyecto

Leer [estado real](docs/ESTADO.md), [plan maestro](docs/PLAN.md) y [tareas priorizadas](docs/TAREAS.md). La [guía de coordinación](docs/COORDINACION.md) permite retomar entre IAs sin copiar chats. El [estándar de calidad](docs/CALIDAD.md) define UX/UI, pruebas y criterios de cierre.

Instrucciones compartidas: [AGENTS.md](AGENTS.md). Entrada para Claude: [CLAUDE.md](CLAUDE.md). [Decisiones](docs/DECISIONES.md) y [registro de entregas](docs/REGISTRO.md).

## Estructura

```text
mobile/             App MOVI (Expo SDK 58, React Native, TypeScript, Expo Router): modo pasajero y modo conductor (/driver)
api/                Hono + Neon/Postgres; migraciones y scripts de integración
docs/               Estado, plan, tareas, calidad y continuidad entre agentes
codemagic.yaml      Workflow iOS de MOVI (Android sin verificar); ver docs/IOS.md
```

La app usa React Query, Zustand y diseño claro/oscuro. Los dos modos comparten tema, componentes y mapa; cada modo tiene su propia sesión (cuenta de pasajero y cuenta de conductor) y sus consultas con prefijos distintos.

## Implementación existente

- Pasajero: ingreso por celular, mapa, direcciones, cotización, categorías, pedido, estados del viaje, PIN, chat, seguridad/contacto, calificación/propina, historial, pagos y cuenta.
- Modo conductor (`Cuenta → Manejá con MOVI`): bienvenida/OTP, registro recuperable, revisión de estado, jornada/ofertas, PIN/chat, fin/efectivo, cuenta/ajustes, actividad/historial/detalle y ayuda. Tracking requiere todavía ensayo nativo; contabilidad y privacidad mantienen su auditoría pendiente.
- API: autenticación, cotizaciones, ciudades/tarifas, viajes, despacho real/simulado, cuentas de conductor, mensajería y componentes de Mercado Pago.

Código presente no implica verificación funcional. Ver evidencia y limitaciones en [ESTADO](docs/ESTADO.md).

## Desarrollo local

Instalar dependencias en cada carpeta con `npm ci` si el lockfile es consistente. Configurar `api/.env.development.local` y `api/.env.test.local` según [ENTORNOS](docs/ENTORNOS.md), con el destino aislado identificado. Nunca versionar secretos.

En terminales separadas:

```text
# api/
npm run dev

# mobile/ (modo pasajero y modo conductor)
npm run start
```

La app usa `EXPO_PUBLIC_API_URL` si existe; de lo contrario intentan detectar el host de Expo en el puerto 8787. En LAN, teléfono y PC necesitan conectividad entre sí. Verificar URL efectiva antes de ensayar.

Expo Go sirve para pruebas compatibles; el seguimiento en segundo plano del modo conductor requiere build propia y permisos del dispositivo. Web no verifica comportamiento nativo.

## Verificaciones

```text
# api/
npm run typecheck

# mobile/
npm run typecheck
npm run lint:offline
```

Desde `api/`, `npm run smoke` y `npm run smoke:driver` crean/modifican y eliminan datos sintéticos en movi_test mediante guardas de destino. La fixture de interfaz y su limpieza están en [CONDUCTOR](docs/CONDUCTOR.md). No usarlos como comprobación de salud de producción.

## Infraestructura y distribución

- GitHub: [santi-ms/movi](https://github.com/santi-ms/movi).
- API: [movi-kodo-lab.vercel.app](https://movi-kodo-lab.vercel.app).
- Vercel: [KodoLab / movi](https://vercel.com/kodo-lab/movi), raíz `api`, Hono y ejecución `gru1` (São Paulo).
- Push a `main` dispara despliegue de API. Revisar cambios, variables, esquema y región antes de publicar.
- Base existente en Neon. Credenciales fuera de Git y pruebas separadas de datos operativos.
- Codemagic tiene workflows iOS de Pasajero y Conductor, validados solo desde Windows ([IOS](docs/IOS.md)): ninguna build corrió todavía, así que firma, TestFlight e instalación siguen sin evidencia.

Producción desactiva OTP de desarrollo, conductores simulados y autoaprobación; sin proveedor SMS, el ingreso general devuelve un error de servicio no configurado. Las pruebas completas se hacen en la base aislada. Ver [entornos](docs/ENTORNOS.md), [contratos API](docs/API.md) e [inventario de rutas](docs/API-ROUTES.md). Operar requiere servicios reales, soporte, reglas comerciales, privacidad y pruebas nativas; ver [PLAN](docs/PLAN.md).
