import { it, expect } from "vitest";
import {
  iso,
  grid,
  maps,
  key,
  xy,
  things,
  route,
  step,
  portal,
  dist,
  dir,
  around,
} from "./nav";
it("round trips diamond centers at elevation, including zoomed screen picks", () => {
  for (let x = 0; x < 17; x++)
    for (let y = 0; y < 17; y++) {
      const p = xy(x, y),
        a = iso(p, 8);
      expect(grid(xy(((a.x + 12) * 1.5) / 1.5 - 12, a.y + 3), 8)).toEqual(p);
    }
});
it("finds a shortest diagonal path", () =>
  expect(route(6, new Set(), xy(0, 0), xy(4, 3))).toHaveLength(4));
it("blocks corners and blocked destinations", () => {
  const b = new Set(["1,0", "0,1"]);
  expect(step(3, b, xy(0, 0), xy(1, 1))).toBe(false);
  expect(route(3, b, xy(0, 0), xy(2, 2))).toBeNull();
  expect(route(3, b, xy(2, 2), xy(1, 0))).toBeNull();
});
it("keeps a consistent facing index for all eight directions", () =>
  around.forEach((a, i) => expect(dir(xy(0, 0), a)).toBe(i)));
it("routes through the appropriate portal", () => {
  expect(portal("P", "R")).toBe("door");
  expect(portal("G", "P")).toBe("exit");
  expect(portal("2", "G")).toBe("lift");
  expect(portal("3", "3")).toBe("");
});
for (const [f, m] of Object.entries(maps))
  it("reaches labeled objects without clipping on " + f, () => {
    const objects = things(f),
      blocked = new Set(objects.map(key)),
      start = xy(m.spawn[0], m.spawn[1]);
    expect(blocked.size).toBe(objects.length);
    expect(blocked.has(key(start))).toBe(false);
    for (const obj of objects.filter((t) => t.label)) {
      const path = route(m.size, blocked, start, obj, true);
      expect(path, obj.label).not.toBeNull();
      let a = start;
      for (const b of path!) {
        expect(step(m.size, blocked, a, b)).toBe(true);
        a = b;
      }
      expect(dist(a, obj)).toBe(1);
    }
  });
