import type { Supplier } from "./model";
// Price meets the target at 90% of budget. A 10% overrun scores zero.
export function scoreOffer(
  total: number,
  budget: number,
  s: Pick<Supplier, "delivery" | "quality" | "rating">,
) {
  if (
    !Number.isSafeInteger(total) ||
    total <= 0 ||
    !Number.isSafeInteger(budget) ||
    budget <= 0
  )
    return 0;
  const price = Math.max(0, Math.min(100, 550 - (500 * total) / budget));
  return Math.round(
    0.4 * price + 0.3 * s.quality + 0.2 * s.delivery + 2 * s.rating,
  );
}
