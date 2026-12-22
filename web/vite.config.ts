import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Served from GitHub Pages at /Wayknown/ (override with BASE_PATH for other hosts)
export default defineConfig({
  base: process.env.BASE_PATH ?? '/Wayknown/',
  plugins: [react(), tailwindcss()],
});
