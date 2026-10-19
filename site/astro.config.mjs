import { defineConfig } from 'astro/config';

// El dominio todavía no existe: cuando esté comprado se agrega `site: 'https://...'` (sitemap y enlaces canónicos).
export default defineConfig({ output: 'static' });
