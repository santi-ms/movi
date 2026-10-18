# MOVI

App de viajes tipo Uber/DiDi pensada para **ciudades chicas de Argentina**: autos, motos y remises con **precio cerrado** antes de subir, pago en efectivo o Mercado Pago.

App nativa para iPhone (y Android con el mismo código), hecha con **Expo + React Native** (TypeScript). Backend propio sobre **Neon** (Postgres).

```
MOVI/
├── mobile/          App (Expo SDK 58, React Native 0.88, expo-router)
│   ├── src/app/         Pantallas (cada archivo es una ruta)
│   ├── src/features/    Flujo del viaje (paneles, hooks)
│   ├── src/components/  Sistema de diseño, mapa, ilustraciones
│   ├── src/theme/       Colores, tipografía, animaciones (claro/oscuro)
│   └── app.config.ts    Nombre, bundle ID, permisos, ícono
├── api/             API (Hono + Neon), lista para Vercel
│   ├── src/routes/      auth, me, places, quotes, rides, webhooks
│   ├── src/services/    rutas, direcciones, simulador de conductores, SMS
│   └── db/migrations/   esquema y datos iniciales (ciudades, tarifas, flota)
└── codemagic.yaml   Compilación y subida a TestFlight (basado en Piki)
```

## Qué incluye

**Pasajero (v1)**
- Bienvenida animada, ingreso con celular argentino y código SMS (autocompletado de iOS), nombre.
- Se puede ver el mapa y **cotizar sin cuenta**; la cuenta se pide recién al confirmar (guía 5.1.1 de Apple).
- Mapa con autos cerca, búsqueda de direcciones (prioriza tu ciudad), elegir punto en el mapa, Casa/Trabajo y recientes.
- Moto, Auto, Remis y XL con precio cerrado, hora de llegada y tiempo de espera.
- Búsqueda de conductor con radar, conductor en camino con **PIN de seguridad**, patente Mercosur, chat, compartir viaje, centro de seguridad con 911.
- Viaje en curso con progreso y hora de llegada; llegada con confeti, calificación, etiquetas y propina.
- Historial con recorrido y recibo; cuenta, lugares guardados, forma de pago, modo claro/oscuro, **borrado de cuenta** (obligatorio en App Store).
- Liquid Glass en iOS 26, vibraciones, animaciones a 60/120 fps y ícono en el formato nuevo de iOS 26.

**Backend**
- Base real en Neon (proyecto `movi`, región São Paulo).
- Ciudades con tarifas propias y modo `COVERAGE_MODE`, y lista de espera para ciudades nuevas.
- **Conductores simulados**: mientras no exista la app de conductor, el servidor asigna un conductor y lo mueve sobre la ruta real. No necesita ningún proceso en segundo plano.
- Rutas y direcciones: Google si cargás la clave; si no, OpenStreetMap (solo para desarrollo).

## Probarlo ya en tu iPhone (sin compilar nada)

1. Instalá **Expo Go** desde la App Store.
2. En una terminal, levantá la API:
   ```bash
   cd api && npm install && npm run dev
   ```
3. En otra terminal, levantá la app:
   ```bash
   cd mobile && npm install && npx expo start
   ```
4. Escaneá el QR con la cámara del iPhone. El celular y la PC tienen que estar en la **misma Wi‑Fi**: la app detecta sola la IP de tu PC.

En desarrollo no se mandan SMS: la pantalla del código te muestra el código para completarlo con un toque. El simulador mueve los autos 4 veces más rápido (`SIM_TIME_SCALE`).

Para correr de nuevo la prueba de punta a punta de la API contra la base real:

```bash
cd api && npm run smoke
```

## Publicar

### 1. API en internet
La app compilada necesita una URL pública. La forma más simple es Vercel:

```bash
cd api && npx vercel --prod
```

Cargá estas variables en Vercel: `DATABASE_URL` (Neon), `SECRET_KEY` (un valor largo y aleatorio), `OTP_DEV_MODE=false`, `REVIEW_PHONE` y `REVIEW_CODE`, `COVERAGE_MODE`, `SIM_TIME_SCALE=1` y, cuando los tengas, `GOOGLE_MAPS_API_KEY`, `TWILIO_*` y `MP_ACCESS_TOKEN`. Ver `api/.env.example`.

### 2. iPhone con Codemagic (desde Windows)
1. Subí el proyecto a un repositorio de GitHub y conectalo en Codemagic.
2. En App Store Connect creá la app **MOVI** con el bundle ID `ar.movi.app`.
3. En Codemagic, creá el grupo de variables `movi` con `EXPO_PUBLIC_API_URL`. La integración `piki_asc` y el grupo `default` (certificado) se reutilizan de Piki.
4. Cada `push` a `main` compila y sube a **TestFlight** (`workflows.ios-release`).

### 3. Revisión de Apple: checklist
- **Cuenta de prueba**: en las notas de revisión poné el celular `REVIEW_PHONE` y el código `REVIEW_CODE`. Ese número entra siempre con ese código, sin SMS.
- **Privacidad (App Privacy)**: ubicación precisa (funcionalidad de la app), número de teléfono y nombre (cuenta). Sin rastreo publicitario.
- Borrado de cuenta dentro de la app: ✅ (Cuenta → Eliminar cuenta).
- Funciona sin señal sin quedar en blanco (guía 2.1): ✅ mensajes claros de "Sin conexión".
- Antes de enviar a revisión, reemplazá los links de Términos y Privacidad (`mobile/src/config.ts`) y el WhatsApp de soporte por los reales.

## Próximos pasos recomendados
1. **App de conductor**: recibir pedidos, navegar, ganancias. La API ya separa conductores simulados de los reales (`drivers.is_simulated`).
2. **SMS reales** con Twilio (o WhatsApp): completar `TWILIO_*`.
3. **Google Maps** (Places + Routes) para direcciones precisas en ciudades chicas.
4. **Mercado Pago**: cargar `MP_ACCESS_TOKEN`; el cobro y el webhook ya están programados.
5. Notificaciones push ("Tu conductor llegó") y seguimiento en la Dynamic Island (Live Activities).
