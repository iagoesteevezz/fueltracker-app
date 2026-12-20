import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // rutas relativas: vale en la raíz y en iagoestevez.com/fueltracker-app/
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
  build: { chunkSizeWarningLimit: 900 },
});
