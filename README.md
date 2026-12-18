# MOVI

Plataforma de viajes urbanos para ciudades de Argentina: **una sola app** con modo pasajero y modo conductor, una **API propia**, un **panel web de operación** y un **sitio público**. El objetivo es un producto completo y publicable, primero en iOS (App Store) y después en Android.

> **Estado:** en desarrollo activo. La API está en producción en Vercel (São Paulo) y el panel de operación está publicado. La app se prueba en web y TestFlight y todavía no está en las tiendas. Qué está verificado y qué no está detallado en [ESTADO](docs/ESTADO.md).

<p align="center">
  <img src="docs/evidence/pasajero/options-light.jpg" width="200" alt="Pasajero: elegir categoría con precio cerrado" />
  <img src="docs/evidence/pasajero/trip-dark.jpg" width="200" alt="Pasajero: viaje en curso en modo oscuro" />
  <img src="docs/evidence/conductor/ux-03/claro/claro-18-inicio-despues-del-viaje.jpg" width="200" alt="Conductor: en línea buscando viajes" />
  <img src="docs/evidence/conductor/ux-03/claro/claro-19-importes.jpg" width="200" alt="Conductor: actividad e importes del día" />
</p>

<p align="center"><sub>Capturas de la versión web contra una base de pruebas, con datos sintéticos.</sub></p>

## Qué hace

**Pasajero**

- Ingreso con Google, Apple o celular con código, y modo invitado para ver precios.
- Mapa con ubicación, búsqueda de direcciones y lugares guardados (Casa y Trabajo).
- Cotización con **precio cerrado** en cuatro categorías (moto, auto, remis y XL) y tarifas versionadas por ciudad.
- Viaje en vivo: búsqueda de conductor, llegada, **PIN de 4 dígitos** para subir, chat, compartir el viaje y centro de seguridad.
- Calificación, propina, historial con recibo, reportar un problema, bloquear a una persona y eliminar la cuenta.

**Conductor** (`Cuenta → Manejá con MOVI`, sin pedir otro SMS)

- Alta con datos del vehículo y documentos, que quedan cifrados y pendientes de aprobación.
- Conectarse y desconectarse, con ubicación en segundo plano solo mientras está en línea.
- Ofertas con cuenta regresiva, navegación con Google Maps o Waze, PIN del pasajero y cobro en efectivo.
- Importes del día y de la semana, historial y cobro con Mercado Pago repartido entre conductor y plataforma.

**Operación** (panel web interno)

- Cola de conductores para aprobar, rechazar o suspender con motivo.
- Búsqueda de viajes con línea de tiempo, incidentes, métricas y liquidaciones con exportación CSV.
- Roles (lector, revisor y administrador) y auditoría de cada acción.

El inventario completo está en [FUNCIONES](docs/FUNCIONES.md).

## Arquitectura

```text
  App MOVI (Expo) ──┐
  Panel ops (Preact)┼──►  API (Hono + TypeScript)  ──►  Neon (Postgres)
                    │     Vercel · gru1 São Paulo
                    │           │
  Sitio (Astro)     │           ├──► Mercado Pago (cobros y reparto)
                    │           ├──► Google Maps / OpenStreetMap (mapas y rutas)
                    │           └──► Twilio (SMS) · Expo Push (avisos)
```

| Carpeta | Qué es | Stack |
| --- | --- | --- |
| [`mobile/`](mobile) | App única con modo pasajero (`src/app`) y modo conductor (`src/app/driver`, `src/driver`) | Expo SDK 58, React Native, TypeScript, Expo Router, React Query, Zustand, react-native-maps |
| [`api/`](api) | API REST, despacho de viajes, pagos, migraciones y pruebas | Hono, TypeScript, Zod, Neon serverless (Postgres), Vercel Functions |
| [`ops/`](ops) | Panel web de operación | Preact, Vite, TypeScript |
| [`site/`](site) | Sitio público y páginas legales | Astro, three.js, GSAP |
| [`design/`](design) | Marca, íconos, splash y capturas para las tiendas | SVG y PNG |
| [`docs/`](docs) | Estado, plan, decisiones, contratos de la API y evidencia de pruebas | Markdown |
| `codemagic.yaml` | Build y firma de iOS para TestFlight | Codemagic |

Algunas decisiones técnicas que vale la pena mirar:

- **Dos sesiones en una sola app.** Pasajero y conductor comparten tema, componentes y mapa, pero cada modo tiene su sesión y sus consultas (las claves de React Query del conductor empiezan con `'driver'`). Se pasa de un modo al otro sin repetir el código por SMS dentro de una ventana corta.
- **Despacho sin dobles asignaciones.** La aceptación de una oferta corre bajo un bloqueo en la base y tiene pruebas de concurrencia.
- **Datos sensibles cifrados.** Los documentos de los conductores se guardan con AES-256-GCM y los tokens de Mercado Pago de cada conductor van sellados.
- **Migraciones versionadas** en `api/db/migrations`, con un motor de migración propio y auditoría del esquema.
- **Guardas de entorno.** Los scripts que escriben datos se niegan a correr contra producción, y en producción se apagan el código de desarrollo, los conductores simulados y la aprobación automática.

Las decisiones con su motivo están en [DECISIONES](docs/DECISIONES.md), y el contrato de la API en [API](docs/API.md) y [API-ROUTES](docs/API-ROUTES.md).

## Cómo correrlo

Requisitos: Node.js 22 o superior y una base Postgres aislada para pruebas (por ejemplo, una rama de Neon).

```bash
# API
cd api
npm ci
cp .env.example .env.development.local   # completar DATABASE_URL y SECRET_KEY
npm run dev                               # http://localhost:8787

# App, en otra terminal
cd mobile
npm ci
cp .env.example .env.local                # EXPO_PUBLIC_API_URL apunta a la API
npm run start                             # Expo: iPhone, Android o web
```

Las migraciones (`npm run db:migrate`) y las suites de integración leen `api/.env.test.local` y solo corren contra la base de pruebas fijada en `api/integration-target.json`. Para usar otra base hay que cambiar ese archivo; el paso a paso está en [ENTORNOS](docs/ENTORNOS.md).

Con `OTP_DEV_MODE=true` el código de ingreso vuelve en la respuesta y no hace falta un proveedor de SMS. Con `SIMULATED_DRIVERS=true` un conductor simulado toma los viajes. Todas las variables están explicadas en [`api/.env.example`](api/.env.example). El seguimiento en segundo plano del conductor necesita una build propia, no Expo Go.

El panel (`ops/`) y el sitio (`site/`) se corren con `npm ci` y `npm run dev` en su carpeta; cada uno tiene su README.

## Pruebas y verificaciones

```bash
# api/
npm run typecheck
npm test                 # pruebas unitarias, sin base de datos

# mobile/
npm run typecheck
npm run lint:offline

# ops/
npm run typecheck
```

`api/scripts/run-integration.ts` reúne las suites de integración (pasajero, conductor, pagos, bloqueos, operación y otras), que crean y borran datos sintéticos en la base de pruebas. La evidencia de cada entrega está en [REGISTRO](docs/REGISTRO.md) y en [`docs/evidence`](docs/evidence).

## Despliegue

- **API:** Vercel, raíz `api/`, ejecución en `gru1` (São Paulo), cerca de la base en Neon. Un push a `main` despliega.
- **Panel:** Vercel, proyecto aparte con raíz `ops/`.
- **iOS:** Codemagic arma, firma y sube a TestFlight ([IOS](docs/IOS.md)).

Las credenciales viven en las variables de cada servicio, nunca en el repositorio.

## Cómo se trabaja en este repo

El proyecto se desarrolla con agentes de IA (Claude Code y Codex) que se reparten áreas y dejan todo documentado para retomar sin depender de un chat:

- [AGENTS.md](AGENTS.md) y [CLAUDE.md](CLAUDE.md): instrucciones compartidas.
- [PLAN](docs/PLAN.md), [TAREAS](docs/TAREAS.md) y [ESTADO](docs/ESTADO.md): qué falta, qué sigue y qué está verificado.
- [CALIDAD](docs/CALIDAD.md): criterios de UX y matriz de pruebas.
- [COORDINACION](docs/COORDINACION.md), [REPARTO](docs/REPARTO.md) y [BUZON](docs/BUZON.md): cómo conviven los agentes.

## Autor

Santino Martins · [github.com/santi-ms](https://github.com/santi-ms)
