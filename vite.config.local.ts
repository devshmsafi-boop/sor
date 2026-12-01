import { defineConfig, mergeConfig } from "vite";
import base from "./vite.config";
import { fileURLToPath, URL } from "node:url";

/**
 * Local development — `pnpm dev`
 * Serves the client with HMR and proxies `/api` to the Express server
 * running on :8787 (see scripts/dev.mjs).
 */
export default mergeConfig(
  base,
  defineConfig({
    server: {
      port: 5173,
      host: true,
      proxy: {
        "/api": {
          target: process.env.VITE_API_URL ?? "http://localhost:8787",
          changeOrigin: true,
        },
      },
    },
    define: {
      __API_BASE__: JSON.stringify(process.env.VITE_API_URL ?? "/api"),
    },
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./client/src", import.meta.url)),
      },
    },
  })
);
