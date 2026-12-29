import { createServer } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
process.env.VITE_DATA_MODE = "mock";
const server = await createServer({
  cacheDir: "node_modules/.vite-mock",
  server: { port: 5190, host: "127.0.0.1", strictPort: true, hmr: false },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 900 },
  });
  const client = await p.context().newCDPSession(p);
  const pending = new Set(),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => pending.add(r));
  p.on("requestfinished", (r) => pending.delete(r));
  p.on("requestfailed", (r) => pending.delete(r));
  await p.goto("http://127.0.0.1:5190/play", { timeout: 120000 });
  const click = (s) => p.getByText(s, { exact: true }).first().click();
  await click("New Game");
  await p.getByPlaceholder("Your name").fill("Ayu");
  await click("Start Working");
  await click("Skip");
  await click("Skip tutorial");
  await p.locator(".shortcut").first().waitFor();
  assert.equal(await p.locator(".shortcut").count(), 12);
  for (let round = 1; round <= 30; round++) {
    await p.evaluate(async () => {
      const wait = async (predicate) => {
        const end = performance.now() + 15000;
        while (!predicate()) {
          if (performance.now() > end) throw Error("Window transition timeout");
          await new Promise(requestAnimationFrame);
        }
      };
      for (const el of document.querySelectorAll(".shortcut")) {
        el.click();
        await wait(
          () => document.querySelector(".active .content")?.children.length > 0,
        );
        document.querySelector('.active [aria-label^="Close "]').click();
        await wait(() => !document.querySelector(".frame"));
      }
    });
    if ([1, 5, 15, 30].includes(round)) {
      await p.waitForTimeout(500);
      await client.send("HeapProfiler.collectGarbage");
      const { usedSize } = await client.send("Runtime.getHeapUsage");
      const { nodes, jsEventListeners } = await client.send(
        "Memory.getDOMCounters",
      );
      console.log(
        JSON.stringify({
          round,
          usedSize,
          nodes,
          jsEventListeners,
          requests: pending.size,
        }),
      );
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
