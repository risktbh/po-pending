import { it, expect } from "vitest";
import { scoreOffer } from "./scoring";
it("caps savings, rejects invalid prices and preserves non-price weights", () => {
  const s = { quality: 100, delivery: 100, rating: 5 };
  expect([0, 70, 90, 100, 110, 120].map((v) => scoreOffer(v, 100, s))).toEqual([
    0, 100, 100, 80, 60, 60,
  ]);
  expect(scoreOffer(100, 100, { ...s, quality: 0 })).toBe(50);
  expect(scoreOffer(100, 0, s)).toBe(0);
});
