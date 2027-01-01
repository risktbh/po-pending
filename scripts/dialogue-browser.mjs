import { build } from "esbuild";
import { chromium } from "playwright";
import assert from "node:assert/strict";

// Mount production React components in Chrome without changing a player's save.
// Only the 3D office transport is substituted. Chat and Mail use the local game.
const bundle = await build({
  entryPoints: ["scripts/dialogue-cases.jsx"],
  bundle: true,
  write: false,
  outdir: "test-results",
  jsx: "automatic",
  loader: { ".css": "empty" },
  define: {
    "import.meta.env": JSON.stringify({ VITE_DATA_MODE: "mock" }),
    "process.env.NODE_ENV": '"production"',
  },
  plugins: [
    {
      name: "office-transport",
      setup(b) {
        b.onResolve({ filter: /^\.\.\/api\/sync$/ }, ({ importer }) =>
          importer.endsWith("Office.tsx")
            ? { path: "sync", namespace: "office" }
            : undefined,
        );
        b.onLoad({ filter: /.*/, namespace: "office" }, () => ({
          contents:
            "export const simAction=(...args)=>window.officeAction(...args)",
        }));
      },
    },
  ],
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "log") console.log(m.text());
  });
  await p.route("**/*", (r) =>
    r.fulfill({ contentType: "text/html", body: "<main></main>" }),
  );
  await p.goto("http://localhost/dialogue-test");
  await p.addScriptTag({
    content: bundle.outputFiles.find((f) => f.path.endsWith(".js")).text,
  });
  assert.deepEqual(errors, []);
  await p.evaluate(() => window.runCases());
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
