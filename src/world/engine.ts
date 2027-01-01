import { sound } from "./sound";
import Phaser from "phaser";
import {
  maps,
  iso,
  grid,
  xy,
  dir,
  key,
  dist,
  route,
  plus,
  around,
  step,
  things,
  type Point,
  type Thing,
} from "./nav";
import {
  controls,
  settings,
  useOffice,
  ui,
  setOffice,
  type Bridge,
} from "./bridge";
import { asset, actor, canvas } from "./art";
export function startWorld(host: HTMLElement, bridge: Bridge) {
  // Phaser keeps the same texture manager across floor restarts.
  const actorSheets = new Set<string>();
  const sheetLimit = 64;
  const keys = new Set<string>();
  const stop = () =>
    ui().desk ||
    !!ui().panel ||
    !!document.querySelector("dialog[open],input:focus,textarea:focus");
  function down(e: KeyboardEvent) {
    if (stop()) return;
    const k = e.key.toLowerCase();
    if (
      ["tab", " ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(
        k,
      )
    )
      e.preventDefault();
    keys.add(k);
    if (e.repeat) return;
    if (k === "e" || k === " ") controls.interact = true;
    const menu: Record<string, string> = {
      j: "Jurnal",
      m: "Peta",
      escape: "Opsi",
      tab: "Jurnal",
    };
    if (menu[k]) setOffice({ panel: menu[k] });
  }
  const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase()),
    clear = () => {
      keys.clear();
      controls.stick = -1;
    };
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", clear);
  class Office extends Phaser.Scene {
    floor = "";
    refresh = () => {};
    create() {
      const f = (this.floor = bridge.floor),
        m = maps[f],
        n = m.size,
        stuff = things(f, bridge.people),
        cam = this.cameras.main;
      const gfx = this.add.graphics().setDepth(-10),
        fx = this.add.graphics().setDepth(870);
      const outside = f === "P" || f === "R";
      const sky = this.add.graphics().setDepth(-100);
      sky.fillStyle(0x99c4ca).fillRect(-1700, -920, 3400, 2200);
      for (let i = -32; i <= 32; i++) {
        const x = i * 45,
          y = 40 + Math.sin(i * 19) * 74 + (f === "R" ? 30 : 65);
        sky.fillStyle(i % 2 ? 0x719598 : 0x61858e).fillRect(x, y, 45, 900);
        for (let j = 0; j < 12; j++)
          for (let l = 0; l < 4; l++)
            sky
              .fillStyle((i + j + l) % 5 === 0 ? 0xf4d490 : 0x97b6b7, 0.55)
              .fillRect(x + 5 + l * 10, y + j * 13 + 6, 6, 7);
      }
      for (let i = 0; i < n; i++)
        for (const l of [0, 1]) {
          const p = l ? iso(xy(n - 0.5, i)) : iso(xy(i, n - 0.5));
          for (let x = -16; x < 16; x++)
            sky
              .fillStyle(l ? 0x48605f : 0x3f565e)
              .fillRect(p.x + x, p.y + (l ? -x : x) * 0.5, 1, 22);
        }

      const shadow = this.add.graphics().setDepth(-15);
      const light = this.add
        .rectangle(0, 0, 4000, 3000, 0xffb852, 0.06)
        .setDepth(900);
      const texture = (name: string, draw: () => HTMLCanvasElement) => {
        if (!this.textures.exists(name)) this.textures.addCanvas(name, draw());
        return name;
      };
      function tex(k: string, v = 0) {
        return texture(k + v, () => asset(k, v));
      }
      const img = (p: Point, k: string, v = 0) => {
        const { x, y } = iso(p);
        return this.add
          .image(x, y, tex(k, v))
          .setOrigin(0.5, 104 / 128)
          .setDepth(y);
      };
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const p = xy(i, j);
          const tile =
            f === "P"
              ? i < 4 || i > 8
                ? 4
                : 0
              : f === "R"
                ? i >= 5 && i <= 7
                  ? 3
                  : 5
                : f === "G"
                  ? i >= 8
                    ? 4
                    : 2
                  : f === "3"
                    ? i < 7
                      ? 6
                      : 0
                    : f === "4"
                      ? i < 10
                        ? 3
                        : 7
                      : i > 11 && j < 6
                        ? 2
                        : i < 7 && j >= 12
                          ? 3
                          : i >= 3 && i <= 11 && j >= 4 && j <= 10
                            ? 1
                            : 0;
          img(p, "tile", tile).setDepth(-50);
        }
        if (f === "P" && i > 1 && i < 11) {
          for (let j = 0; j < 2; j++) {
            const side = img(
              xy(i, -0.5),
              i === 2 || i === 10 || i === 6 ? "wall" : "window",
            );
            side.y -= j * 72;
            side.setDepth(-30);
          }
        }
        if (f !== "R" && f !== "P")
          for (const l of [0, 1]) {
            const p = l ? xy(-0.5, i) : xy(i, -0.5);
            img(p, i % 4 === 0 ? "wall" : "window")
              .setFlipX(!!l)
              .setDepth(-30);
          }
      }
      const label = (s: string, p: Point, h: number, color = "#254944") => {
        const a = iso(p, h);
        return this.add
          .text(a.x, a.y, s, {
            fontFamily: "monospace",
            fontSize: "11px",
            fontStyle: "bold",
            color: "#fff6d9",
            backgroundColor: color,
            padding: { x: 5, y: 3 },
          })
          .setOrigin(0.5, 1)
          .setDepth(950);
      };
      const blocked = new Set(stuff.map(key));
      let pos = bridge.spawn,
        face = controls.face,
        path: Point[] = [],
        goal: Thing | undefined,
        fast = false,
        elapsed = 0,
        lastTap = -500,
        frame = 0,
        lastPose = "",
        near = "",
        lastArrival = "",
        pinch = 0;
      const player = this.add.image(0, 0, "__DEFAULT").setOrigin(0.5, 60 / 64);
      const pointer = this.add
        .triangle(0, 0, 0, 0, 10, 0, 5, 6, 0xffcc50)
        .setDepth(910);
      const build = (t: Thing) => {
        const a = iso(t),
          sprite =
            t.code === undefined
              ? img(t, t.kind)
              : this.add
                  .image(a.x, a.y, "__DEFAULT")
                  .setOrigin(0.5, 60 / 64)
                  .setDepth(a.y);
        if (t.kind === "desk") label(bridge.player, t, 49);
        if (t.kind === "lift") label(m.name + "  •  " + f, t, 70);
        if (t.kind === "door") label("SKN  •  LOBI", t, 74);
        if (t.kind === "scan") label("Absensi", t, 52);
        if (t.kind === "box" && bridge.ready) label("Agus · Kiriman", t, 46);
        if (t.kind === "coffee") label("Kopi", t, 48);
        const tag =
          t.code !== undefined ? label(t.label, t, 55, "#46516b") : undefined;
        return { t, sprite, tag, walk: [] as Point[], facing: 5 };
      };
      const nodes = stuff.map(build);
      const desk = stuff.find((t) => t.kind === "desk");
      const decor = desk
        ? [-17, 16, 23, -6].map((x, i) => {
            const p = iso(desk);
            return this.add
              .image(p.x + x, p.y - [29, 17, 27, 18][i], tex("plant"))
              .setScale(0.31)
              .setOrigin(0.5, 104 / 128)
              .setDepth(p.y + 0.1);
          })
        : [];
      let schedule = bridge.people;
      const updatePeople = () => {
        const wanted = things(f, bridge.people).filter(
          (t) => t.code !== undefined,
        );
        for (const v of nodes.slice()) {
          if (v.t.code === undefined) continue;
          const goal = wanted.find((t) => t.id === v.t.id);
          if (!goal) {
            v.sprite.destroy();
            v.tag?.destroy();
            blocked.delete(key(v.t));
            nodes.splice(nodes.indexOf(v), 1);
            stuff.splice(stuff.indexOf(v.t), 1);
            continue;
          }
          if (!v.walk.length && key(goal) !== key(v.t)) {
            const b = new Set(blocked);
            b.add(key(pos));
            v.walk = route(n, b, v.t, goal) || [];
          }
        }
        for (const t of wanted)
          if (!stuff.some((v) => v.id === t.id) && key(pos) !== key(t)) {
            stuff.push(t);
            blocked.add(key(t));
            nodes.push(build(t));
          }
        schedule = bridge.people;
      };
      const zoom = () =>
        innerWidth < 620 ? 1.25 : innerWidth >= 1600 ? 2 : 1.5;
      cam.setZoom(zoom()).setRoundPixels(true);
      cam.setBounds(-n * 32 - 230, -300, n * 64 + 460, n * 32 + 600);
      const a = iso(pos);
      cam.centerOn(a.x, a.y - 28);
      let sampleStart = performance.now(),
        draws = 0;
      const follow = true;
      const go = (q: Point, target?: Thing) => {
        const r = route(n, blocked, pos, q, !!target);
        if (!r) {
          setOffice({ message: "Jalur tertutup. Pilih sisi lain." });
          return;
        }
        elapsed = 0;
        path = r;
        goal = target;
        setOffice({ message: "" });
      };
      const pick = (p: Phaser.Input.Pointer) => {
        if (
          stop() ||
          settings.movement === "Keyboard" ||
          this.input.pointer2.isDown
        )
          return;
        const a = cam.getWorldPoint(p.x, p.y);
        const hit = nodes
          .filter(
            ({ t, sprite: s }) =>
              t.label &&
              Math.abs(s.x - a.x) < (t.code !== undefined ? 15 : 26) &&
              a.y <= s.y + 6 &&
              a.y >
                s.y - (t.kind === "lift" ? 69 : t.code !== undefined ? 54 : 40),
          )
          .sort((a, b) => b.sprite.depth - a.sprite.depth)[0]?.t;
        const q = grid(a),
          t = hit || stuff.find((t) => t.label && key(t) === key(q));
        fast = this.time.now - lastTap < 300;
        lastTap = this.time.now;
        go(t || q, t);
      };
      if (!this.input.pointer2) this.input.addPointer(1);
      this.input.on("pointerdown", pick);
      this.input.on(
        "wheel",
        (_: unknown, __: unknown, ___: number, y: number) => {
          if (!stop()) controls.zoom = -Math.sign(y);
        },
      );
      this.refresh = () => {
        if (bridge.floor !== f) {
          this.input.off("pointerdown", pick);
          this.input.off("wheel");
          this.scene.restart();
          return;
        }
        if (stop()) {
          clear();
          return;
        }
        if (schedule !== bridge.people || frame % 120 === 0) updatePeople();
        const now = this.time.now,
          dt = Math.min(64, this.game.loop.delta);
        for (const v of nodes)
          if (v.walk.length) {
            const dest = v.walk[0];
            if (
              key(dest) === key(pos) ||
              blocked.has(key(dest)) ||
              path.some((a) => key(a) === key(dest))
            )
              continue;
            const a = iso(dest),
              s = v.sprite;
            const len = Math.hypot(a.x - s.x, a.y - s.y),
              k = Math.min(1, (dt * 0.09) / Math.max(1, len));
            v.facing = dir(v.t, dest);
            s.setPosition(
              s.x + (a.x - s.x) * k,
              s.y + (a.y - s.y) * k,
            ).setDepth(s.y);
            v.tag?.setPosition(s.x, s.y - 55);
            if (k === 1) {
              blocked.delete(key(v.t));
              Object.assign(v.t, dest);
              blocked.add(key(dest));
              v.walk.shift();
              if (goal === v.t) go(v.t, v.t);
            }
          }
        if (performance.now() - sampleStart >= 1000) {
          host.dataset.fps = (
            (1000 * draws) /
            (performance.now() - sampleStart)
          ).toFixed(1);
          host.dataset.recommendation =
            Number(host.dataset.fps) < 30 ? "Low" : "Medium";
          draws = 0;
          sampleStart = performance.now();
        }
        draws++;
        const p1 = this.input.pointer1,
          p2 = this.input.pointer2;
        if (p1.isDown && p2.isDown) {
          const l = Math.hypot(p1.x - p2.x, p1.y - p2.y);
          if (pinch)
            cam.setZoom(Phaser.Math.Clamp((cam.zoom * l) / pinch, 0.75, 2));
          pinch = l;
          path = [];
          goal = undefined;
        } else pinch = 0;
        if (controls.zoom) {
          cam.setZoom(
            controls.zoom === 99
              ? zoom()
              : Phaser.Math.Clamp(cam.zoom + 0.25 * controls.zoom, 0.75, 2),
          );
          controls.zoom = 0;
        }
        if (controls.go === "cancel") {
          controls.go = "";
          goal = undefined;
          path = [];
          elapsed = 0;
        }
        if (controls.go) {
          const t = stuff.find((s) => s.id === controls.go);
          controls.go = "";
          fast = true;
          if (t) go(t, t);
          else setOffice({ message: "Tujuan berpindah. Buka peta kembali." });
        }
        const axis = (a: string, b: string) =>
          Number(keys.has(a) || keys.has(b));
        const dx = axis("d", "arrowright") - axis("a", "arrowleft"),
          dy = axis("s", "arrowdown") - axis("w", "arrowup");
        const d =
          controls.stick >= 0
            ? controls.stick
            : settings.movement === "Klik"
              ? -1
              : dir(xy(0, 0), xy(dx + dy, dy - dx));
        if (d >= 0 && elapsed === 0) {
          const q = plus(pos, around[d]);
          face = d;
          goal = undefined;
          fast = keys.has("shift");
          path = step(n, blocked, pos, q) ? [q] : [];
        }
        if (!path.length) elapsed = 0;
        let foot = iso(pos);
        if (path.length && !step(n, blocked, pos, path[0])) {
          go(goal || path[path.length - 1], goal);
          if (!step(n, blocked, pos, path[0] || pos)) path = [];
        }
        if (path.length) {
          face = dir(pos, path[0]);
          const b = iso(path[0]),
            len = Math.hypot(b.x - foot.x, b.y - foot.y);
          elapsed += dt * (fast ? 0.255 : 0.145);
          const t = Math.min(1, elapsed / len);
          foot = xy(foot.x + (b.x - foot.x) * t, foot.y + (b.y - foot.y) * t);
          if (t === 1) {
            pos = path.shift()!;
            sound(f === "2" ? "step" : "tile");
            elapsed = 0;
          }
        }
        const nearby = stuff
          .filter((t) => t.label && dist(pos, t) <= 1)
          .sort(
            (a, b) =>
              Number(dir(pos, b) === face) - Number(dir(pos, a) === face),
          )[0];
        if (near !== (nearby?.id || "")) {
          near = nearby?.id || "";
          setOffice({ prompt: nearby });
        }
        if (!path.length && lastArrival !== key(pos)) {
          lastArrival = key(pos);
          setOffice({ pos });
          bridge.onArrive(pos, face);
        }
        if (controls.interact || (!path.length && goal)) {
          const target = controls.interact ? nearby : goal;
          path = [];
          elapsed = 0;
          goal = undefined;
          controls.interact = false;
          if (target && dist(target, pos) <= 1) {
            face = dir(pos, target);
            bridge.onUse(target);
          } else setOffice({ message: "Dekati benda atau rekan kerja dulu." });
        }
        controls.face = face;
        const pose = path.length
          ? fast
            ? "run"
            : "walk"
          : performance.now() < controls.until
            ? controls.pose
            : "idle";
        const tick =
          pose === "sit" || pose === "stand"
            ? Phaser.Math.Clamp(
                7 - Math.floor((controls.until - performance.now()) / 90),
                0,
                7,
              )
            : Math.floor(
                now / (pose === "idle" ? 240 : pose === "run" ? 80 : 115),
              ) % 8;
        const sprite = (id: number, d: number, pose: string, l = 0) => {
          const name = ["actor", id, d, pose, l].join(".");
          if (!this.textures.exists(name)) {
            const sheet = canvas(48 * 8, 64),
              ctx = sheet.getContext("2d")!;
            for (let i = 0; i < 8; i++)
              ctx.drawImage(actor(id, d, pose, i, l), 48 * i, 0);
            const atlas = this.textures.addCanvas(name, sheet)!;
            for (let i = 0; i < 8; i++) atlas.add(i, 0, i * 48, 0, 48, 64);
            actorSheets.add(name);
          }
          return name;
        };
        const pk = sprite(bridge.avatar, face, pose, bridge.look);
        if (pk !== lastPose) {
          player.setTexture(pk, tick);
          lastPose = pk;
        } else player.setFrame(tick);
        player
          .setPosition(Math.round(foot.x), Math.round(foot.y))
          .setDepth(foot.y + 0.2);
        pointer.setPosition(
          player.x,
          player.y - 63 + (bridge.reduced ? 0 : Math.sin(now / 225) * 2),
        );
        if (follow) {
          const k =
            bridge.reduced || settings.reduced ? 1 : 1 - Math.exp(-dt / 85);
          cam.scrollX += (foot.x - cam.midPoint.x) * k;
          cam.scrollY += (foot.y - 28 - cam.midPoint.y) * k;
        }
        gfx.clear();
        for (const p of path) {
          const a = iso(p);
          gfx.fillStyle(0xffed9c, 1).fillCircle(a.x, a.y, 3);
        }
        const sun = bridge.minute >= 900,
          high = settings.quality === "High",
          low = settings.quality === "Low" || bridge.reduced,
          rain =
            settings.weather &&
            bridge.weather.endsWith("_RAIN") &&
            bridge.weather !== "AFTER_RAIN";
        if (frame % (low ? 14 : 4) === 0) {
          fx.clear();
          shadow.clear();
          if (!low)
            for (const { sprite: s, t } of nodes)
              if (t.code === undefined && cam.worldView.contains(s.x, s.y)) {
                const reach = sun || bridge.minute < 600 ? 22 : 10;
                for (let i = 0; i < reach; i++)
                  shadow
                    .fillStyle(0x283451, high ? 0.15 : 0.09)
                    .fillRect(s.x - 14 + (sun ? -i : i), s.y + i, 28, 1);
              }

          if (high && !low)
            for (let i = 0; i < 8; i++) {
              const x = i * 128 - 440;
              fx.fillStyle(0xfffceb, 0.25).fillRect(
                x,
                Math.abs(x) * 0.5 - 70,
                3,
                26,
              );
            }
          if (rain && !low)
            for (
              let i = 0;
              i <
              (bridge.weather === "HEAVY_RAIN"
                ? high
                  ? 225
                  : 150
                : high
                  ? 95
                  : 70);
              i++
            ) {
              const x = ((i * 83) % 1040) - 520,
                y = outside
                  ? ((i * 47 + now * 0.36) % 650) - 70
                  : Math.abs(x) / 2 - 85 + ((i * 51 + now * 0.22) % 36);
              fx.fillStyle(0xd2efff, 0.65).fillRect(x, y, 1, 5);
            }
          for (const [i, s] of decor.entries()) {
            const id = bridge.decor[i] || "";
            s.setVisible(!!id).setFlipX(id.endsWith("R"));
            if (id) s.setTexture(tex("decor", parseInt(id)));
          }
        }
        light.setFillStyle(
          rain ? 0x4774b4 : sun ? 0xff813e : 0xffc564,
          rain
            ? 0.15
            : sun
              ? Math.min(0.22, (bridge.minute - 900) * 0.002)
              : bridge.minute < 600
                ? 0.06
                : 0,
        );
        if (frame++ % (low ? 9 : 4) === 0)
          for (const { t, sprite: s, tag, walk, facing } of nodes) {
            if (
              !cam.worldView.contains(s.x, s.y - 15) &&
              !cam.worldView.contains(s.x, s.y - 60)
            )
              continue;
            if (t.kind === "box")
              s.setTexture(tex(bridge.ready ? "box" : "pallet"));
            if (t.kind === "scan" || t.kind === "lift" || t.kind === "door")
              s.setTexture(
                tex(
                  t.kind,
                  Number(
                    t.kind === "scan"
                      ? Math.sin(now / 330) > 0
                      : dist(pos, t) <= 1,
                  ),
                ),
              );
            if (t.kind === "coffee" && !low)
              for (let i = 0; i < 3; i++)
                fx.fillStyle(0xffffff, 0.65).fillRect(
                  s.x - 9 + i * 3,
                  s.y - 34 - ((now / 75 + i * 5) % 15),
                  2,
                  3,
                );
            if (t.kind === "print" && !low && Math.floor(now / 1000) % 6 === 0)
              fx.fillStyle(0xffffff).fillRect(
                s.x - 15,
                s.y - 19,
                13,
                (now / 85) % 10,
              );

            if (t.code !== undefined) {
              s.setTexture(
                sprite(
                  (t.code + 1) % 8,
                  walk.length ? facing : 5,
                  walk.length
                    ? "walk"
                    : dist(t, pos) < 2
                      ? "talk"
                      : bridge.activities[t.code]?.Activity || "idle",
                ),
                Math.floor(now / 190 + t.x) % 8,
              );
              tag?.setVisible(
                (dist(t, pos) <= 5 && Math.abs(s.y - player.y + 5) > 10) ||
                  dist(t, pos) <= 2,
              );
            } else {
              s.setAlpha(
                s.y > foot.y && s.y - foot.y < 55 && Math.abs(s.x - foot.x) < 27
                  ? 0.48
                  : 1,
              );
              if (t.kind === "desk")
                s.setTexture(tex(t.kind, Number(dist(t, pos) <= 1)));
            }
          }
        if (actorSheets.size > sheetLimit) {
          // Offscreen NPCs can still hold a frame from an earlier update.
          const active = new Set([player.texture.key]);
          for (const { t, sprite } of nodes)
            if (t.code !== undefined) active.add(sprite.texture.key);
          for (const name of actorSheets) {
            if (active.has(name)) continue;
            this.textures.remove(name);
            actorSheets.delete(name);
            if (actorSheets.size <= sheetLimit) break;
          }
        }
      };
    }
    update() {
      this.refresh();
    }
  }
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: host,
    backgroundColor: "#638c91",
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: host.clientWidth,
      height: host.clientHeight,
    },
    scene: Office,
    plugins: { default: ["Clock", "InputPlugin"] },
    audio: { noAudio: true },
    // Allow for refresh quantization (e.g. two 144 Hz ticks or one 60 Hz tick).
    fps: { target: 60, limit: settings.quality === "Low" ? 32 : 75 },
  });
  const unsub = useOffice.subscribe((s, prev) => {
    if (s.desk !== prev.desk) {
      if (s.desk) game.loop.sleep();
      else game.loop.wake();
    }
  });
  return () => {
    unsub();
    if (!game.loop.running) game.loop.wake();
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", clear);
    game.destroy(true);
  };
}
