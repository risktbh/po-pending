import { useEffect, useState } from "react";
import { Tabs } from "../components/ui";
import { useGame } from "../game/store";
import { calculate, cost } from "../game/math";
import { rp } from "../game/data";
export default function Calculator() {
  const [mode, choose] = useState("Standard"),
    [values, set] = useState([0, 1, 0, 11, 0]),
    [display, show] = useState("0"),
    [a, store] = useState(0),
    [op, operator] = useState(""),
    [fresh, reset] = useState(false),
    [history, record] = useState<string[]>([]);
  const active = useGame((g) =>
    g.windows.some((w) => w.appId === "Calculator" && w.isActive),
  );
  function press(k: string) {
    if (k === "C" || display === "Error") {
      show("0");
      operator("");
      reset(false);
      return;
    }
    if (k === "⌫") {
      const remaining = display.slice(0, -1);
      show(!remaining || remaining === "-" ? "0" : remaining);
      return;
    }
    if (k === "%") {
      show(
        String((Number(display) * (op === "+" || op === "-" ? a : 1)) / 100),
      );
      return;
    }
    if ("0123456789.".includes(k)) {
      const base = fresh ? "0" : display;
      if (k === "." && base.includes(".")) return;
      show(base === "0" && k !== "." ? k : base + k);
      reset(false);
      return;
    }
    if (!"+-×÷=".includes(k)) return;
    const result =
      op && !fresh ? calculate(a, op, Number(display)) : Number(display);
    if (op && !fresh)
      record([a + " " + op + " " + display + " = " + result, ...history]);
    show(Number.isFinite(result) ? String(result) : "Error");
    store(result);
    operator(k === "=" ? "" : k);
    reset(true);
  }
  useEffect(() => {
    if (!active || mode !== "Standard") return;
    function key(e: KeyboardEvent) {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector("dialog[open]") ||
        (e.target as Element).matches("input,textarea,select")
      )
        return;
      const k =
        (
          {
            Enter: "=",
            Backspace: "⌫",
            "*": "×",
            "/": "÷",
            Delete: "C",
            c: "C",
          } as Record<string, string>
        )[e.key] ?? e.key;
      if (k.length === 1 && "0123456789.%-+×÷=⌫C".includes(k)) {
        e.preventDefault();
        press(k);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const summary = cost(values);
  return (
    <div className="stack">
      <Tabs items={["Standard", "Procurement"]} value={mode} on={choose} />
      {mode === "Standard" ? (
        <>
          <output>
            {op && a} {op} {display}
          </output>
          <div className="grid grid-cols-4 gap-2">
            {"C ⌫ % ÷ 7 8 9 × 4 5 6 - 1 2 3 + 0 . =".split(" ").map((k) => (
              <button
                className={k === "=" ? "gold col-span-2" : ""}
                key={k}
                onClick={() => press(k)}
              >
                {k}
              </button>
            ))}
          </div>
          <b>History</b>
          {history.map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </>
      ) : (
        <>
          {["Unit price", "Quantity", "Discount %", "Tax %", "Shipping"].map(
            (v, i) => (
              <label key={v}>
                {v}
                <input
                  type="number"
                  min={i === 1 ? 1 : 0}
                  max={i === 2 ? 100 : undefined}
                  value={values[i]}
                  onChange={(e) =>
                    set(
                      values.map((n, j) =>
                        j === i
                          ? Math.min(
                              i === 2 ? 100 : Infinity,
                              Math.max(i === 1 ? 1 : 0, +e.target.value),
                            )
                          : n,
                      ),
                    )
                  }
                />
              </label>
            ),
          )}
          <h2>Total · {rp(summary.total)}</h2>Estimated savings ·{" "}
          {rp(summary.savings)}
        </>
      )}
    </div>
  );
}
