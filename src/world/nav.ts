import layout from "./maps.json";
export type Point = { x: number; y: number };
export type Thing = Point & {
  kind: string;
  id: string;
  label: string;
  code?: number;
};
export type Floor = {
  name: string;
  size: number;
  spawn: number[];
  items: string;
  people: string;
};
export const maps: Record<string, Floor> = layout;
export const xy = (x: number, y: number) => ({ x, y });
export const key = (p: Point) => p.x + "," + p.y;
export const iso = ({ x, y }: Point, z = 0) =>
  xy((x - y) * 32, (x + y) * 16 - z);
export const grid = ({ x, y }: Point, z = 0) =>
  xy(Math.round((y + z) / 32 + x / 64), Math.round((y + z) / 32 - x / 64));
export const dist = (a: Point, b: Point) =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export function things(f: string, people = maps[f].people): Thing[] {
  return [maps[f].items, people].flatMap((s, i) =>
    s
      ? s.split("|").map((line) => {
          const [k, x, y, ...name] = line.split(" ");
          return {
            kind: i ? "person" : k,
            x: +x,
            y: +y,
            id: i ? "npc" + k : k + "-" + x + "-" + y,
            label: name.join(" "),
            code: i ? +k : undefined,
          };
        })
      : [],
  );
}
export const around = [
  xy(0, -1),
  xy(1, 0),
  xy(0, 1),
  xy(-1, 0),
  xy(1, -1),
  xy(1, 1),
  xy(-1, 1),
  xy(-1, -1),
];
export const dir = (a: Point, b: Point) =>
  around.findIndex(
    (p) => p.x === Math.sign(b.x - a.x) && p.y === Math.sign(b.y - a.y),
  );
export const plus = (a: Point, b: Point) => xy(a.x + b.x, a.y + b.y);
export function free(n: number, blocked: Set<string>, p: Point) {
  return p.x >= 0 && p.y >= 0 && p.x < n && p.y < n && !blocked.has(key(p));
}
export function step(n: number, b: Set<string>, p: Point, q: Point) {
  return (
    dist(p, q) === 1 &&
    free(n, b, q) &&
    free(n, b, xy(q.x, p.y)) &&
    free(n, b, xy(p.x, q.y))
  );
}
type Node = Point & { g: number; f: number; prev?: Node };
class Heap {
  data: Node[] = [];
  push(v: Node) {
    let i = this.data.length;
    while (i) {
      const j = (i - 1) >> 1;
      if (this.data[j].f <= v.f) break;
      this.data[i] = this.data[j];
      i = j;
    }
    this.data[i] = v;
  }
  pop() {
    const a = this.data,
      r = a[0],
      v = a.pop()!;
    if (a.length) {
      let i = 0;
      while (i * 2 + 1 < a.length) {
        let j = i * 2 + 1;
        if (a[j + 1]?.f < a[j].f) j++;
        if (a[j].f >= v.f) break;
        a[i] = a[j];
        i = j;
      }
      a[i] = v;
    }
    return r;
  }
}
export function route(
  n: number,
  b: Set<string>,
  start: Point,
  end: Point,
  near = false,
) {
  const heap = new Heap(),
    seen = new Map<string, number>();
  heap.push({ ...start, g: 0, f: 0 });
  while (heap.data.length) {
    const p = heap.pop();
    if (seen.has(key(p))) continue;
    seen.set(key(p), p.g);
    if (dist(p, end) <= Number(near)) {
      const path: Point[] = [];
      for (let t = p; t.prev; t = t.prev) path.unshift(xy(t.x, t.y));
      return path;
    }
    for (const d of around) {
      const q = plus(p, d);
      if (!step(n, b, p, q) || seen.has(key(q))) continue;
      const g = p.g + (d.x * d.y ? 14 : 10),
        x = Math.max(0, Math.abs(q.x - end.x) - Number(near)),
        y = Math.max(0, Math.abs(q.y - end.y) - Number(near));
      heap.push({
        ...q,
        g,
        f: g + 10 * Math.max(x, y) + 4 * Math.min(x, y),
        prev: p,
      });
    }
  }
  return null;
}
export function portal(from: string, to: string) {
  return from === to
    ? ""
    : from === "P"
      ? "door"
      : to === "P" && from === "G"
        ? "exit"
        : "lift";
}
