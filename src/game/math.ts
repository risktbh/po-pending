export function calculate(a: number, op: string, b: number) {
  const n =
    op === "+"
      ? a + b
      : op === "-"
        ? a - b
        : op === "×"
          ? a * b
          : op === "÷"
            ? a / b
            : b;
  return Number.isFinite(n) ? Number(n.toPrecision(14)) : NaN;
}
export function cost([unit, qty, discount, tax, shipping]: number[]) {
  const base = unit * qty,
    savings = (base * discount) / 100;
  return {
    total: Number(((base - savings) * (1 + tax / 100) + shipping).toFixed(2)),
    savings,
  };
}
