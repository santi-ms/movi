import { defineConfig } from 'astro/config';

// El dominio todavía no existe: cuando esté comprado se agrega `site: 'https://...'` (sitemap y enlaces canónicos).
// three.js va en un trozo aparte que se baja después de que la página ya se ve; por eso se sube el límite del aviso de tamaño.
export default defineConfig({ output: 'static', vite: { build: { chunkSizeWarningLimit: 700 } } });
