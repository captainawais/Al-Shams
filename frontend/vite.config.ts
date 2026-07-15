// Imported from vitest/config (a superset of vite's) so the `test` block below
// is type-checked rather than rejected as an unknown key.
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

// Vite configuration for the Al Shams Traders ERP frontend.
// The `@` alias maps to `src` so imports stay stable regardless of file depth.
// `base: "./"` keeps asset paths relative, which is required for Electron
// packaging (file:// protocol) without changing the build for the web.
export default defineConfig({
  plugins: [react()],
  base: "./",
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    host: true,
  },
  preview: {
    port: 4173,
  },
  // Unit tests for pure business logic (the stock engine, cart maths). These
  // guard the arithmetic that money and inventory depend on.
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  build: {
    outDir: "dist",
    sourcemap: true,
    // Split heavy vendor libraries so the initial POS/dashboard load stays fast.
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-router-dom"],
          "query-vendor": ["@tanstack/react-query"],
          "chart-vendor": ["recharts"],
        },
      },
    },
  },
});
