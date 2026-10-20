import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

// Panel estático: no tiene servidor propio, habla con la API de MOVI por HTTPS con el token del operador.
export default defineConfig({
  plugins: [preact()],
  build: { target: 'es2022', sourcemap: false },
});
