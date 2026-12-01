import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  server: {
    port: 3003,
    host: true,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://138.252.125.236:8080',
        changeOrigin: true
      },
      '/icons': {
        target: 'http://138.252.125.236:8080',
        changeOrigin: true
      }
    }
  },
  plugins: [react(), tailwindcss()],
  build: { chunkSizeWarningLimit: 3300 },
});
