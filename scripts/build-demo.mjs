import {officePhaser} from "./office-phaser.ts";
import { build } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

// One classic script, embedded fonts. Also works under file://.
const output = await build({
  configFile: false,
  envFile: false,
  publicDir: false,
  css: { postcss: { plugins: [] } },
  plugins: [
    officePhaser,
    {
      name: "sage-only",
      enforce: "pre",
      transform(code, id) {
        if (id.endsWith("/src/style.css"))
          return code
            .replaceAll('url("/office.png")', "none")
            .replaceAll('url("/city.png")', "none");
      },
    },
    react(),
    tailwind(),
  ],
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    "import.meta.env.VITE_STANDALONE_DEMO": JSON.stringify("true"),
    "import.meta.env.VITE_ENABLE_PWA": JSON.stringify("false"),
    "import.meta.env.VITE_DATA_MODE": JSON.stringify("api"),
  },
  build: {
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: Infinity,
    rollupOptions: {
      input: "src/standalone.tsx",
      output: { format: "iife", inlineDynamicImports: true },
    },
  },
});
const chunks = output.output.filter((item) => item.type === "chunk");
const sheet = output.output.find((item) => item.fileName.endsWith(".css"));
if (chunks.length !== 1 || !sheet) throw Error("Unexpected demo bundle");
const css = String(sheet.source);
const notices = [
  "@fontsource/ibm-plex-sans/LICENSE",
  "@fontsource/pixelify-sans/LICENSE",
  "phaser/LICENSE.md",
  "react/LICENSE",
  "react-dom/LICENSE",
  "lucide-react/LICENSE",
]
  .map((file) => file + "\n" + readFileSync("node_modules/" + file, "utf8"))
  .join("\n\n")
  .replaceAll("--", "—");
const js = chunks[0].code.replace(/<\/script/gi, "<\\/script");
const html = `<!doctype html>
<!-- ${notices} -->
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#254c45">
<meta name="description" content="Walk into a Jakarta office and negotiate a ten-laptop order in this playable procurement simulation by Riski Mardianto.">
<title>PO Pending · First Purchase Order</title>
<link rel="icon" href="data:image/svg+xml;base64,${readFileSync("public/icon.svg").toString("base64")}">
<style>${css}</style></head><body style="margin:0"><div id="root"></div><script>${js}</script></body></html>`;
mkdirSync("release/demo", { recursive: true });
writeFileSync("release/demo/index.html", html);
console.log(
  "Playable demo · release/demo/index.html ·",
  Buffer.byteLength(html),
  "bytes",
);
