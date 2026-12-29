import { expect, it } from "vitest";
import { levelProgress } from "./levelProgress";

it("shows progress relative to the active level", () => {
  expect(levelProgress({ floor: 300, next: 500, profile: { Level: 3, XP: 345 } })).toEqual({ max: 200, value: 45 });
});

it("resets the meter when crossing a threshold", () => {
  expect(levelProgress({ floor: 500, next: 800, profile: { Level: 4, XP: 500 } }).value).toBe(0);
});

it("keeps a full meter at the level cap even with extra XP", () => {
  expect(levelProgress({ floor: 80000, next: 80000, profile: { Level: 50, XP: 80070 } })).toEqual({ max: 1, value: 1 });
});
