import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { singleFile } from "./scripts/standalone-calculator.ts";

// A second build of the same calculator source: one HTML file that works offline,
// straight from disk. `npm run build:standalone` writes it to dist-standalone/.
export default defineConfig({
  base: "./",
  // Only the calculator ships: none of the portal's example questions or icons.
  publicDir: false,
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  plugins: [react(), singleFile()],
  build: {
    outDir: "dist-standalone",
    emptyOutDir: true,
    cssCodeSplit: false,
    // Fonts and images become data: URLs so the page needs no other file.
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    modulePreload: false,
    rollupOptions: {
      input: fileURLToPath(new URL("./standalone.html", import.meta.url)),
      output: { format: "iife", inlineDynamicImports: true },
    },
  },
});
