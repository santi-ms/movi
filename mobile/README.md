# MOVI · app

App única de MOVI (Expo SDK 58 + React Native + TypeScript), con modo pasajero y modo conductor. El modo pasajero vive en `src/app` y el modo conductor en `src/app/driver` (rutas `/driver/...`) y `src/driver`. La descripción general del proyecto está en el [README principal](../README.md).

```bash
npm ci
cp .env.example .env.local   # EXPO_PUBLIC_API_URL apunta a la API
npm run start                # Expo: escaneá el QR con el iPhone o abrí la versión web
npm run typecheck            # tipos
npm run lint:offline         # lint sin conexión, cero advertencias
```

El seguimiento en segundo plano del conductor necesita una build propia; Expo Go y la web no lo cubren. La build de iOS se arma con Codemagic ([IOS](../docs/IOS.md)). Las reglas para trabajar en esta carpeta están en [AGENTS.md](AGENTS.md).
