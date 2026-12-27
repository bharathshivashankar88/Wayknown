import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Only our own scripts may run, and data may only go to our own database.
 * Built pages only: the dev server needs inline scripts. Once the host can send headers,
 * move this there and add frame-ancestors, which a meta tag can't set.
 */
const contentSecurityPolicy = (server: string): Plugin => ({
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: `default-src 'self'; connect-src 'self' ${server}; img-src 'self' data: blob: https://lh3.googleusercontent.com; style-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'`,
      },
    },
  ],
});

// Served from GitHub Pages at /Wayknown/ (override with BASE_PATH for other hosts)
export default defineConfig(({ mode }) => ({
  base: process.env.BASE_PATH ?? '/Wayknown/',
  plugins: [react(), tailwindcss(), contentSecurityPolicy(loadEnv(mode, process.cwd()).VITE_SUPABASE_URL)],
}));
