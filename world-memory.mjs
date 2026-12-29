import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";

const server = await createServer({
  plugins: [
    {
      name: "inspect-world",
      transform(code, id) {
        if (id.endsWith("/src/world/engine.ts"))
          return code + "\nexport { Phaser };";
      },
    },
  ],
  server: { host: "127.0.0.1", port: 0 },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/world-test.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<div style="height:700px"></div>',
    }),
  );
  await page.goto(server.resolvedUrls.local[0] + "world-test.html");
  const result = await page.evaluate(async () => {
    const { startWorld, Phaser } = await import("/src/world/engine.ts");
    const { maps } = await import("/src/world/nav.ts");
    const { setOffice } = await import("/src/world/bridge.ts");

    let game;
    const original = Phaser.Textures.TextureManager.prototype.addCanvas;
    Phaser.Textures.TextureManager.prototype.addCanvas = function (...args) {
      game = this.game;
      return original.apply(this, args);
    };
    const bridge = {
      avatar: 0,
      look: 0,
      minute: 600,
      player: "Test",
      weather: "HEAVY_RAIN",
      reduced: false,
      activities: {},
      ready: false,
      decor: [],
      onArrive() {},
      onUse() {},
    };
    const visit = (floor) => {
      const {
        spawn: [x, y],
        people,
      } = maps[floor];
      Object.assign(bridge, { floor, spawn: { x, y }, people });
    };
    const floors = Object.keys(maps);
    visit(floors[0]);
    const host = document.querySelector("div");
    const stop = startWorld(host, bridge);
    const until = async (check) => {
      const deadline = performance.now() + 10000;
      while (!check()) {
        if (performance.now() > deadline)
          throw Error("Timeout on " + bridge.floor + " look " + bridge.look);
        await new Promise(requestAnimationFrame);
      }
    };
    let peak = 0,
      changes = 0,
      visits = 0;
    for (let round = 0; round < 9; round++) {
      for (const floor of floors) {
        visit(floor);
        visits++;
        for (let i = 0; i < 6; i++) {
          bridge.look = (changes++ % (floors.length * 16)) + 1;
          await until(() => {
            const scene = game?.scene.scenes[0];
            return (
              scene?.floor === floor &&
              scene.children.list.some(
                (o) => o.texture?.key === "actor.0.5.idle." + bridge.look,
              )
            );
          });
          const scene = game.scene.scenes[0];
          for (const obj of scene.children.list) {
            const tex = obj.texture;
            if (
              tex?.key?.startsWith("actor.") &&
              (game.textures.get(tex.key) !== tex || !obj.frame.source)
            )
              throw Error("Detached actor frame");
          }
          peak = Math.max(
            peak,
            game.textures.getTextureKeys().filter((k) => k.startsWith("actor."))
              .length,
          );
        }
      }
    }
    for (let i = 0; i < 30; i++) {
      setOffice({ desk: true });
      if (game.loop.running) throw Error("Loop still running at desk");
      setOffice({ desk: false });
      if (!game.loop.running) throw Error("Loop failed to resume");
      await new Promise(requestAnimationFrame);
    }
    stop();
    await until(() => !host.querySelector("canvas"));
    return { peak, changes, visits, deskCycles: 30 };
  });
  console.log(result);
  assert.deepEqual(errors, []);
  assert.equal(result.peak, 64);
} finally {
  await browser?.close();
  await server.close();
}
