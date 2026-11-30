import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const VPS = "http://138.252.125.236";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, "VITE_");
  if (mode === "vps" && !env.VITE_BARIKOI_API_KEY)
    throw new Error("VITE_BARIKOI_API_KEY is missing: add it to .env.local");

  return {
    server: {
      port: 3003,
      // `npm run dev:vps` runs this code against the live GPS server.
      proxy:
        mode === "vps"
          ? {
              "/api": VPS,
              "/ws": { target: VPS, ws: true },
              "^/icons/vehicle/(motorcycle|truck|car|bus).*": VPS,
            }
          : undefined,
    },
    plugins: [react(), tailwindcss()],
    build: { chunkSizeWarningLimit: 3300 },
  };
});
