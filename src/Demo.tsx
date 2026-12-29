import { useState, useRef, useEffect } from "react";
import { controls, setOffice } from "./world/bridge";
import { maps } from "./world/nav";
import { edit, openApp, useGame } from "./game/store";
import { fresh, suppliers, rp, budget } from "./game/data";
import { transition } from "./game/requests";
import { scoreOffer } from "./game/scoring";
import Desktop from "./components/Desktop";

if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  navigator.onLine &&
  import.meta.env.VITE_ENABLE_PWA !== "false"
)
  void navigator.serviceWorker.ready.then((reg) =>
    reg.active?.postMessage("demo"),
  );
const prices = [109500000, 118150000, 116000000],
  days = [4, 2, 3];
const game = fresh({
  id: "DEMO",
  avatar: 1,
  name: "Ayu",
  difficulty: "Normal",
  energy: 100,
  xp: 0,
  level: 3,
  reputation: 50,
  integrity: 100,
});
game.step = 11;
game.requests[0].allocation = 120000000;
game.requests[0].quotes = { ...prices };
edit((s) => {
  s.game = game;
  s.screen = "desktop";
  s.settings.wallpaper = "Sage";
});
const titles = [
  "Selamat datang, Ayu",
  "ProcurementOS",
  "PR-1001 · Laptop",
  "Supplier quotations",
  "OfficeChat",
  "Revised quotation",
  "Approval Center",
  "PO-1001",
  "Goods Receipt",
  "First Purchase Order",
];
export default function Demo() {
  const host = useRef<HTMLDivElement>(null);
  const [step, next] = useState(0),
    [paused, pause] = useState(false),
    [message, say] = useState(
      "Temui Dimas atau pilih meja. Klik lantai untuk berjalan.",
    ),
    [vendor, pick] = useState(1),
    [discount, ask] = useState(5),
    [qty, count] = useState("");
  const requests = useGame((g) => g.requests),
    r = requests[0];
  const total = Math.round(
    (prices[vendor] * (100 - Math.min(discount, 4))) / 100,
  );
  const office = step === 0;
  useEffect(() => {
    if (!office) return;
    let closed = false,
      stop: (() => void) | undefined;
    import("./world/engine")
      .then(({ startWorld }) => {
        if (closed || !host.current) return;
        stop = startWorld(host.current, {
          floor: "2",
          spawn: { x: 8, y: 9 },
          avatar: 1,
          look: 0,
          minute: 480,
          decor: [],
          player: "Ayu",
          weather: "CLEAR",
          ready: false,
          people: maps["2"].people,
          activities: {},
          reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
          onArrive() {},
          onUse(t) {
            if (t.kind === "desk") next(1);
            else
              say(
                t.code === 5
                  ? "Dimas · Budi butuh 10 laptop untuk tim baru. Cek MailBox di meja kamu, ya."
                  : t.label + " · Pilih Meja saya untuk mulai.",
              );
          },
        });
      })
      .catch(() => say("Grafik tidak tersedia. Pilih Skip intro."));
    return () => {
      closed = true;
      stop?.();
    };
  }, [office]);
  useEffect(() => {
    setOffice({ panel: paused ? "Pause" : "" });
    return () => setOffice({ panel: "" });
  }, [paused]);
  function advance() {
    const copy = structuredClone({ ...game, requests });
    if (
      step === 2 &&
      (!transition(copy, 0, "In Review", vendor) ||
        !transition(copy, 0, "RFQ", vendor))
    )
      return;
    if (step === 5) {
      copy.requests[0].quotes![vendor] = total;
      if (total > r.budget || !transition(copy, 0, "Pending Approval", vendor))
        return;
    }
    if (step === 6 && !transition(copy, 0, "Approved", vendor)) return;
    if (
      step === 8 &&
      (Number(qty) !== r.qty || !transition(copy, 0, "Completed", vendor))
    )
      return;
    edit((s) => {
      s.game!.requests = copy.requests;
    });
    if (step === 1) openApp("MailBox");
    if (step === 2 || step === 5) openApp("ProcureERP", 0);
    if (step === 6 || step === 8) openApp("Finance");
    next(step + 1);
  }
  return (
    <>
      {office ? (
        <div style={{ height: "100dvh" }} ref={host} />
      ) : (
        <div inert>
          <Desktop />
        </div>
      )}
      <aside className="guide" aria-label="Quick Demo">
        <small>QUICK DEMO · {step + 1}/10 · LOCAL ONLY</small>
        <h2>{paused ? "Paused" : titles[step]}</h2>
        {!paused && (
          <>
            {step === 0 && (
              <>
                <p>{message}</p>
                <button onClick={() => (controls.go = "npc5")}>
                  Temui Dimas
                </button>
                <button
                  className="gold"
                  onClick={() => (controls.go = "desk-7-8")}
                >
                  Meja saya
                </button>
                <button onClick={() => next(1)}>Skip intro</button>
              </>
            )}
            {step === 1 && (
              <>
                <p>1 email baru dari Budi · Laptop karyawan baru</p>
                <button onClick={advance}>Open MailBox</button>
              </>
            )}
            {step === 2 && (
              <>
                <p>
                  Budi · Mohon 10 laptop sebelum Jumat. Batas biaya{" "}
                  {rp(r.budget)}.
                </p>
                <button onClick={advance}>Review & send RFQ</button>
              </>
            )}
            {step === 3 && (
              <>
                <p>
                  Pilih pemasok. Skor dihitung dari harga 40%, kualitas 30%,
                  pengiriman 20%, dan rating 10%.
                </p>
                {prices.map((price, i) => {
                  const s = suppliers[i];
                  return (
                    <button
                      key={i}
                      onClick={() => {
                        pick(i);
                        next(4);
                      }}
                    >
                      {s.name} · {scoreOffer(price, r.budget, s)}/100
                      <br />
                      {rp(price)} · {days[i]} hari · Mutu {s.quality}% · Tepat
                      waktu {s.delivery}%
                    </button>
                  );
                })}
              </>
            )}
            {step === 4 && (
              <>
                <label>
                  {suppliers[vendor].name} · Diskon{" "}
                  <select
                    value={discount}
                    onChange={(e) => ask(+e.target.value)}
                  >
                    {[2, 5, 8].map((n) => (
                      <option value={n} key={n}>
                        {n}%
                      </option>
                    ))}
                  </select>
                </label>
                <button onClick={advance}>Send offer</button>
              </>
            )}
            {step === 5 && (
              <>
                <p>
                  “Untuk 10 unit, kami bisa potong {Math.min(4, discount)}%.
                  Pengiriman {days[vendor]} hari.”
                </p>
                <p>
                  {rp(total)} · Hemat {rp(prices[vendor] - total)}
                </p>
                <button onClick={advance}>Accept & request approval</button>
              </>
            )}
            {step === 6 && (
              <>
                <p>
                  Pak Bambang · Sesuai anggaran. Terbitkan pesanan untuk{" "}
                  {suppliers[vendor].name}.
                </p>
                <button disabled={total > budget(requests)} onClick={advance}>
                  Approve & issue PO
                </button>
              </>
            )}
            {step === 7 && (
              <>
                <p>
                  {suppliers[vendor].name} · 10 laptop
                  <br />
                  Committed {rp(total)} · Available {rp(budget(requests))}
                </p>
                <button onClick={advance}>Advance to delivery</button>
              </>
            )}
            {step === 8 && (
              <>
                <label>
                  Label kiriman · 10 laptop. Ketik jumlah diterima.{" "}
                  <input
                    type="number"
                    value={qty}
                    onChange={(e) => count(e.target.value)}
                  />
                </label>
                <button disabled={Number(qty) !== 10} onClick={advance}>
                  Verify & pay
                </button>
              </>
            )}
            {step === 9 && (
              <>
                <p>
                  {suppliers[vendor].name} · Tepat waktu ({days[vendor]} hari)
                </p>
                <p>
                  {rp(prices[vendor])} → {rp(total)}
                  <br />
                  Hemat {rp(prices[vendor] - total)}
                </p>
                <p>RFQ ✓ Negosiasi ✓ Approval ✓ Inspeksi ✓ Lunas ✓</p>
                <p>
                  Phaser A* · React desktop · Weighted scoring · Local rules
                </p>
              </>
            )}
          </>
        )}
        <nav>
          <button onClick={() => pause(!paused)}>
            {paused ? "Resume" : "Pause"}
          </button>
          {import.meta.env.VITE_STANDALONE_DEMO === "true" ? (
            <button onClick={() => location.reload()}>Replay</button>
          ) : (
            <>
              <a href="/demo">Replay</a>
              <a href="/play">Full career</a>
              <a href="/">Home</a>
            </>
          )}
        </nav>
      </aside>
    </>
  );
}
