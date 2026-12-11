import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// The dev server forwards API calls to the local API, so the app uses one origin (no CORS).
const API_TARGET = process.env.API_PROXY_TARGET ?? "http://localhost:3000";

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { "/v1": API_TARGET } },
  preview: { port: 4173, strictPort: true },
  test: { include: ["src/**/*.test.{ts,tsx}"] },
});
