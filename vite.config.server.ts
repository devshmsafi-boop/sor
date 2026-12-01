import { defineConfig } from "vite";
import { fileURLToPath, URL } from "node:url";

/**
 * Server build — `pnpm build:server`
 * Bundles the Express API to `dist-server/index.js` (ESM, Node 20+),
 * keeping npm dependencies external.
 */
export default defineConfig({
  build: {
    ssr: true,
    outDir: "dist-server",
    emptyOutDir: true,
    target: "node20",
    minify: false,
    rollupOptions: {
      input: fileURLToPath(new URL("./server/src/index.ts", import.meta.url)),
      output: { entryFileNames: "index.js", format: "esm" },
      external: ["express", "cors", "zod", "dotenv", "node:path", "node:url", "node:http", "node:fs"],
    },
  },
  resolve: {
    alias: {
      "@server": fileURLToPath(new URL("./server/src", import.meta.url)),
    },
  },
});
