import { describe, it, expect } from "vitest";
import { fresh, key, date, budget, rp, transactions } from "../game/data";
import { calculate, cost } from "../game/math";
import { advance } from "../game/clock";
import { transition } from "../game/requests";
import { repository, decode } from "../services/storage";
import { fit, focus, launch, maximize, minimize } from "../game/windows";
const game = () =>
  fresh({
    name: "Ayu",
    id: "01",
    difficulty: "Normal",
    energy: 100,
    level: 1,
    integrity: 100,
    reputation: 50,
    xp: 0,
    avatar: 0,
  });
describe("clock", () => {
  it("advances at speed and caps at 17:00", () => {
    const g = game();
    advance(g, 4);
    expect(g.minute).toBe(484);
    g.minute = 1019;
    advance(g, 4);
    expect(g.minute).toBe(1020);
  });
  it("skips weekends", () => {
    expect(date(6).getDay()).toBe(1);
    expect(date(30).getDay()).toBe(5);
  });
  it("fires once across a speed boundary", () => {
    const g = game();
    g.minute = 719;
    expect(advance(g, 4)[0].type).toBe("Reminder");
    g.minute = 718;
    expect(advance(g, 2)).toEqual([]);
    g.minute = 989;
    expect(advance(g, 2)[0].type).toBe("Warning");
  });
});
const area = { width: 1280, height: 620 };
describe("windows", () => {
  it("raises one instance", () => {
    const w = game().windows;
    launch(w, "Notes", area);
    launch(w, "Calendar", area);
    launch(w, "Notes", area);
    expect(w.length).toBe(2);
    expect(w[0].zIndex).toBeGreaterThan(w[1].zIndex);
    expect(w[1].isActive).toBe(false);
  });
  it("minimizes and restores", () => {
    const w = game().windows;
    launch(w, "Notes", area);
    minimize(w, "Notes");
    expect(w[0].isMinimized).toBe(true);
    focus(w, "Notes");
    expect(w[0].isActive && !w[0].isMinimized).toBe(true);
  });
  it("clamps bounds and restores size", () => {
    const w = game().windows;
    launch(w, "Notes", area);
    const b = w[0].size;
    maximize(w[0], area);
    maximize(w[0], area);
    expect(w[0].size).toEqual(b);
    expect(
      fit({ position: { x: -5, y: 100 }, size: area }, area).position,
    ).toEqual({ x: 0, y: 0 });
  });
});
it("validates data and recovers a backup", () => {
  const mem = new Map<string, string>();
  const repo = repository({
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
    removeItem: (k) => mem.delete(k),
    key: () => null,
    length: 0,
    clear: () => mem.clear(),
  });
  const g = game();
  repo.save(g);
  expect(repo.load()).toEqual(g);
  g.day = 3;
  repo.save(g);
  mem.set("po-pending-v1", "{");
  expect(repo.load()?.day).toBe(1);
  expect(decode("{}")).toBeNull();
  repo.clear();
  expect(repo.load()).toBeNull();
});
it("calculates decimals and procurement totals", () => {
  expect(calculate(0.1, "+", 0.2)).toBe(0.3);
  expect(calculate(5, "÷", 0)).toBeNaN();
  expect(cost([100, 2, 10, 10, 5])).toEqual({ savings: 20, total: 203 });
});
it("schedules a personal reminder only once", () => {
  const g = game();
  g.events.push({ date: key(date(1)), at: "08:03", label: "Meeting" });
  expect(advance(g, 4)[0].body).toContain("Meeting");
  expect(advance(g, 4).filter((n) => n.type === "Reminder")).toHaveLength(0);
});
it("formats IDR", () =>
  expect(rp(5500000).replace(/\s/g, "")).toBe("Rp5.500.000"));
it("reserves once and refuses invalid transitions", () => {
  const g = game();
  expect(transition(g, 0, "Completed", 0)).toBe(false);
  expect(transition(g, 1, "Approved", 3)).toBe(true);
  const remaining = budget(g.requests);
  expect(remaining).toBe(150000000 - transactions(g.requests)[0].order.total);
  transition(g, 1, "Completed", 3);
  expect(budget(g.requests)).toBe(remaining);
  expect(transactions(g.requests)[0].paid).toBe(true);
});
