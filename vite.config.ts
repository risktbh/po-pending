import { officePhaser } from "./scripts/office-phaser";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "**/.git/**",
        "**/*.{crt,pem}",
        "**/localtools/**",
        "**/backend/**",
        "**/backups/**",
        "**/*.dump",
        "**/coverage*/**",
      ],
    },
    watch: {
      ignored: [
        "**/localtools/**",
        "**/backend/**",
        "**/screens/**",
        "**/backups/**",
        "**/coverage*/**",
        "**/docs/**",
        "**/test-results/**",
        "**/playwright-report/**",
      ],
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          runtime: ["react", "react-dom", "react-dom/client"],
        },
      },
    },
  },
  css: { postcss: { plugins: [] } },
  plugins: [react(), tailwind(), officePhaser],
});
