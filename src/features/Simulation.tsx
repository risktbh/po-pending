import { useEffect, useState } from "react";
import { Avatar } from "../components/ui";
import { openApp, useGame } from "../game/store";
import { rp, clock, suppliers } from "../game/data";
import {
  useSim,
  total,
  live,
  type Session,
  type Quote,
  type Terms,
  type Incident,
} from "../api/simulation";
import { activeSave, simAction } from "../api/sync";
import { command, explain } from "../api/client";
import "./simulation.css";

const stamp = (v: number) =>
  "D" + (Math.floor(v / 540) + 1) + " · " + clock(480 + (v % 540));
const signed = (v: number) => (v > 0 ? "+" + v : String(v));
function focus(q: Quote) {
  useSim.setState({ focus: q.id, center: false, error: "" });
  openApp("OfficeChat", q.supplier + 9);
}
function ErrorLine() {
  const e = useSim((s) => s.error);
  return e ? (
    <button className="simError" onClick={() => useSim.setState({ error: "" })}>
      {e} ×
    </button>
  ) : null;
}
function TermsLine({ v }: { v: Terms }) {
  return (
    <div>
      {rp(v.Unit)} × {v.Qty} + {rp(v.Shipping)} freight · {v.Lead} days · NET{" "}
      {v.Net} · {v.Warranty} mo warranty · MOQ {v.MOQ}{" "}
      {v.Accessories && " · accessories"}
      {v.Installation && " · installation"}
      {v.Replacement && " · replacement"}
    </div>
  );
}
export function Profile({
  code,
  detail = false,
}: {
  code: number;
  detail?: boolean;
}) {
  const d = useSim((s) => s.data),
    n = d?.npcs.find((x) => x.code === code);
  if (!n || !d) return null;
  const sessions = d.sessions.filter((s) => s.code === code);
  return (
    <div className="simProfile">
      <b>{n.archetype}</b> · {n.mood} ·{" "}
      {n.availability.replaceAll("_", " ").toLowerCase()}{" "}
      <div>
        {n.level} <meter min="0" max="100" value={n.trust} /> {n.trust}/100
      </div>
      {detail && (
        <>
          {sessions.length} talks ·{" "}
          {sessions.filter((s) => s.status === "AGREED").length} agreed
          {sessions.map((s) => (
            <div key={s.id}>
              {s.quotation_number} · {s.status} ·{" "}
              {rp(total(s.original) - total(s.terms))}
            </div>
          ))}
          {d.memories
            .filter((m) => m.npc_id === n.id)
            .slice(0, 3)
            .map((m, i) => (
              <small key={i}>
                {m.summary} {signed(m.delta)}
              </small>
            ))}
        </>
      )}
    </div>
  );
}
export function Commercial({
  product,
  vendor,
}: {
  product: number;
  vendor: number;
}) {
  const d = useSim((s) => s.data),
    day = useGame((g) => g.day);
  if (!d) return null;
  return (
    <details className="simBox" open={product === 0}>
      <summary>Supplier terms · revision history</summary>
      {d.quotes
        .filter((q) => q.product === product)
        .map((q) => {
          const n = d.npcs.find((n) => n.code === q.supplier + 9),
            s = d.sessions.find((s) => s.quotation_id === q.id);
          const score = Math.round(
            40 * Math.min(1, q.estimated_budget / q.total_amount) +
              0.25 * suppliers[q.supplier].quality +
              0.2 * (n?.trust ?? 50) +
              Math.max(0, 15 - q.lead_time_days * 2),
          );
          return (
            <div className="simItem" key={q.id}>
              <div className="row">
                <b className="grow">
                  {q.supplier === vendor ? "◆ " : ""}
                  {suppliers[q.supplier].name} · {rp(q.unit_price)}/unit
                </b>
                {!["Approved", "Completed"].includes(q.progress) &&
                  (q.validity_day < day ? (
                    <button
                      onClick={() => simAction("quotations/" + q.id + "/renew")}
                    >
                      Renew at market
                    </button>
                  ) : (
                    <button onClick={() => focus(q)}>
                      {s ? "View negotiation" : "Negotiate"} ·{" "}
                      {q.quotation_number}
                    </button>
                  ))}
              </div>
              <small>
                R{q.revision} · {rp(q.total_amount)} · {q.lead_time_days} days ·
                valid D{q.validity_day} · score {score} · {n?.archetype}
              </small>
              {d.career.profile.Skills["6"] > 0 && (
                <small>
                  Selisih estimasi {rp(q.estimated_budget - q.total_amount)}
                </small>
              )}
              {d.career.profile.Skills["8"] > 0 && (
                <small>
                  Risiko kirim ·{" "}
                  {suppliers[q.supplier].delivery < 80 || q.lead_time_days > 4
                    ? "Tinggi"
                    : "Normal"}
                </small>
              )}
              {d.career.profile.Skills["9"] > 0 && (
                <small>
                  Biaya termasuk ongkir ·{" "}
                  {rp(Math.round(q.total_amount / q.quantity))}/unit
                </small>
              )}
              {d.career.profile.Skills["10"] > 0 &&
                q.total_amount ===
                  Math.min(
                    ...d.quotes
                      .filter(
                        (v) => v.product === q.product && v.validity_day >= day,
                      )
                      .map((v) => v.total_amount),
                  ) && <mark>Harga terendah yang masih berlaku</mark>}
              {q.revision > 0 && (
                <div>
                  Original {rp(q.original_total)}
                  {d.revisions
                    .filter((v) => v.quotation_id === q.id)
                    .map((v) => (
                      <div key={v.revision}>
                        R{v.revision} · {v.reason} · {rp(v.total)}
                        <TermsLine v={v.terms} />
                      </div>
                    ))}
                </div>
              )}
            </div>
          );
        })}
      <ErrorLine />
    </details>
  );
}
type Action = {
  Key: string;
  Label: string;
  Minutes: number;
  Energy: number;
  Patience: number;
};
type Preview = {
  intent?: string;
  proposal: { Strategy: string; Price: number };
  message: string;
  terms: Terms;
  total: number;
  savings: number;
};
function Bargain({ s, q }: { s: Session; q: Quote }) {
  const { data: d, busy } = useSim(),
    [actions, set] = useState<Action[]>([]),
    [strategy, pick] = useState("price"),
    [price, type] = useState(String(s.target || "")),
    [text, write] = useState(""),
    [preview, show] = useState<Preview>(),
    [confirm, ask] = useState(""),
    [why, note] = useState("");
  const minute = useGame((g) => g.minute),
    day = useGame((g) => g.day),
    now = (day - 1) * 540 + minute - 480;
  const path = "negotiations/" + s.id + "/",
    url = "saves/" + activeSave() + "/" + path;
  const waiting = s.status === "WAITING_SUPPLIER";
  useEffect(() => {
    let done = false;
    if (live(s) && !waiting)
      command(url + "available-actions", "GET")
        .then((v) => {
          if (!done) set(v as Action[]);
        })
        .catch((e) => useSim.setState({ error: explain(e) }));
    return () => {
      done = true;
    };
  }, [url, s.version, waiting, s.status]);
  async function check(free = false) {
    try {
      const v = (await command(
        url + (free ? "message" : "preview"),
        "POST",
        free
          ? { Message: text }
          : {
              Strategy: strategy,
              Price: ["price", "final"].includes(strategy) ? Number(price) : 0,
              Justification: why,
            },
      )) as Preview;
      if (v.intent === "ACCEPT_OFFER" || v.intent === "REJECT_OFFER") {
        if (s.status !== "COUNTER_OFFERED")
          throw new Error("Belum ada tawaran untuk dikonfirmasi.");
        ask(v.intent === "ACCEPT_OFFER" ? "accept" : "reject");
        return;
      }
      if (v.intent === "SMALL_TALK")
        throw new Error("Pagi! Untuk obrolan biasa, pilih Chat.");
      if (v.intent === "ASK_CLARIFICATION")
        throw new Error("Harga di atas per unit. Total sudah termasuk ongkir.");
      show(v);
      ask("");
      useSim.setState({ error: "" });
    } catch (e) {
      useSim.setState({
        error:
          explain(e) === "CLARIFY AMOUNT"
            ? "Maksudnya harga per unit atau total? Coba Rp11 juta per unit."
            : explain(e),
      });
    }
  }
  const a = actions.find(
    (v) => v.Key === (preview?.proposal.Strategy ?? strategy),
  );
  return (
    <>
      <div className="simItem">
        <b>
          {s.status.replaceAll("_", " ")} · Round {s.round}/{s.max_rounds}
        </b>{" "}
        {live(s) && " · " + Math.max(0, s.expires - now) + " min left"}
        <TermsLine v={s.terms} />
        <b>{rp(total(s.terms))}</b> · savings{" "}
        {rp(total(s.original) - total(s.terms))} · target {rp(s.target)}/unit
      </div>
      {d?.rounds
        .filter((r) => r.session_id === s.id)
        .map((r) => (
          <div className="simBubble" key={r.round}>
            <small>
              {stamp(r.due)} · #{r.round} · {r.proposal.Strategy}{" "}
              {r.proposal.Price ? rp(r.proposal.Price) : ""} → {r.decision}
            </small>
            {r.reply}
          </div>
        ))}
      {d && d.career.profile.Skills["2"] > 0 && (
        <small>
          Sinyal pemasok · {d.npcs.find((n) => n.code === s.code)?.mood} · sisa{" "}
          {s.max_rounds - s.round} ronde
        </small>
      )}
      {waiting ? (
        <b role="status">
          {s.name} sedang mengetik… {Math.max(0, s.due - now)} min
        </b>
      ) : live(s) ? (
        <>
          {confirm ? (
            <div className="simWarn">
              {confirm === "accept"
                ? "Issue revision for " +
                  rp(total(s.terms)) +
                  "? Any pending approval returns to RFQ."
                : "Close this discussion? This round cannot be reopened."}
              <div className="row">
                <button
                  className="gold"
                  disabled={busy}
                  onClick={() => simAction(path + confirm)}
                >
                  Confirm {confirm}
                </button>
                <button onClick={() => ask("")}>Back</button>
              </div>
            </div>
          ) : preview ? (
            <div className="simWarn">
              <b>Review offer · {preview.message}</b>
              <TermsLine v={preview.terms} />
              {rp(preview.total)} · potential savings {rp(preview.savings)} ·{" "}
              {a?.Minutes} min · −{a?.Energy} energy
              <div className="row">
                <button
                  className="gold"
                  disabled={busy}
                  onClick={() => simAction(path + "offer", preview.proposal)}
                >
                  Send offer
                </button>
                <button onClick={() => show(undefined)}>Edit</button>
              </div>
            </div>
          ) : (
            <>
              {s.status === "COUNTER_OFFERED" && (
                <button className="green" onClick={() => ask("accept")}>
                  Accept terms
                </button>
              )}
              {d && actions.length > 0 && (
                <div className="row">
                  {d.career.profile.Skills["1"] > 0 && (
                    <button
                      onClick={() => {
                        pick("price");
                        type(String(Math.floor(s.terms.Unit * 0.97)));
                      }}
                    >
                      Target −3%
                    </button>
                  )}
                  {(d.career.profile.Skills["4"] > 0 ||
                    d.career.profile.Path === "Specialist") && (
                    <button
                      onClick={() => {
                        pick("price");
                        type(String(Math.floor(s.terms.Unit * 0.94)));
                        note("Mohon pertimbangkan harga kontrak.");
                      }}
                    >
                      Kontrak −6%
                    </button>
                  )}
                  {d.career.profile.Skills["20"] > 0 &&
                    actions.some((a) => a.Key === "partnership") && (
                      <button
                        onClick={() => {
                          pick("partnership");
                          note("Mari bahas kemitraan untuk kebutuhan rutin.");
                        }}
                      >
                        Mitra strategis
                      </button>
                    )}
                </div>
              )}
              {!!actions.length && (
                <>
                  <div className="row">
                    <select
                      aria-label="Strategy"
                      value={a ? strategy : ""}
                      onChange={(e) => pick(e.target.value)}
                    >
                      <option value="" disabled>
                        Choose strategy
                      </option>
                      {actions.map((x) => (
                        <option value={x.Key} key={x.Key}>
                          {x.Label}
                        </option>
                      ))}
                    </select>
                    {["price", "final"].includes(strategy) && (
                      <input
                        type="number"
                        aria-label="Unit offer"
                        value={price}
                        onChange={(e) => type(e.target.value)}
                      />
                    )}
                    {strategy === "partnership" && (
                      <input
                        placeholder="Business justification"
                        value={why}
                        onChange={(e) => note(e.target.value)}
                      />
                    )}
                    <button disabled={!a} onClick={() => check()}>
                      Preview
                    </button>
                  </div>
                  {a && (
                    <small>
                      {a.Minutes} min · −{a.Energy} energy · patience cost{" "}
                      {a.Patience}
                    </small>
                  )}
                  <form
                    className="row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      check(true);
                    }}
                  >
                    <input
                      className="grow"
                      placeholder="Bisa Rp11 juta per unit?"
                      value={text}
                      onChange={(e) => write(e.target.value)}
                    />
                    <button disabled={!text.trim()}>Review message</button>
                  </form>
                </>
              )}
              <div className="row">
                {s.status === "COUNTER_OFFERED" && (
                  <button onClick={() => ask("reject")}>Reject</button>
                )}
                <button onClick={() => ask("withdraw")}>Withdraw</button>
                <button onClick={() => ask("end")}>End discussion</button>
              </div>
            </>
          )}
        </>
      ) : (
        <button onClick={() => openApp("ProcureERP", q.product)}>
          View in ProcureERP
        </button>
      )}
    </>
  );
}
export function Trade({ code }: { code: number }) {
  const { data: d, focus: id, busy } = useSim(),
    q = d?.quotes.find((x) => x.id === id && x.supplier + 9 === code),
    s = d?.sessions.find((x) => x.quotation_id === q?.id);
  const [target, set] = useState("");
  if (!d) return null;
  if (!q)
    return (
      <div className="row">
        {d.quotes
          .filter(
            (x) =>
              x.supplier + 9 === code &&
              !["Approved", "Completed"].includes(x.progress),
          )
          .map((x) => (
            <button key={x.id} onClick={() => focus(x)}>
              Negotiate {x.quotation_number}
            </button>
          ))}
      </div>
    );
  const suggested =
    q.quotation_number === "Q-0-1" ? 11000000 : Math.floor(q.unit_price * 0.95);
  return (
    <div className="simTrade">
      <div className="row">
        <b className="grow">
          {q.quotation_number} · {q.title}
        </b>
        <button onClick={() => useSim.setState({ focus: "" })}>Chat</button>
      </div>
      <div className="row">
        <Avatar id={code} />
        <b>
          {d.npcs.find((n) => n.code === code)?.name} ·{" "}
          {suppliers[q.supplier].name}
        </b>
      </div>
      <Profile code={code} />
      <div>
        Budget {rp(q.estimated_budget)} · valid D{q.validity_day} ·{" "}
        {rp(q.unit_price)} × {q.quantity} + {rp(q.shipping_cost)}
      </div>
      {s &&
      !(
        q.revision > s.base_revision &&
        d.revisions.find((v) => v.quotation_id === q.id)?.reason === "Renewal"
      ) ? (
        <Bargain key={s.id + s.version} s={s} q={q} />
      ) : (
        <>
          <b>
            {q.product === 0 && q.supplier === 1
              ? "Harga Sudah Mentok, Pak"
              : "Commercial negotiation"}
          </b>
          <label>
            Target per unit{" "}
            <input
              type="number"
              value={target || suggested}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button
            className="gold"
            disabled={busy}
            onClick={() =>
              simAction("negotiations", {
                quotation_id: q.id,
                target: Number(target || suggested),
              })
            }
          >
            Start negotiation
          </button>
        </>
      )}
      <ErrorLine />
    </div>
  );
}

export function EventKey() {
  const d = useSim((s) => s.data);
  if (!d) return null;
  return (
    <button
      title="Event Center & recovery"
      className="eventKey"
      onClick={() => useSim.setState((s) => ({ center: !s.center, error: "" }))}
    >
      Events {d.events.filter((e) => e.status === "ACTIVE").length} · Stress{" "}
      {d.state.stress}
    </button>
  );
}
function Decision({ e, now }: { e: Incident; now: number }) {
  const { busy, data } = useSim(),
    [choice, pick] = useState(-1),
    t = e.template,
    v = t.Choices[choice],
    order = data?.orders.find((o) => o.id === e.entity),
    quote = data?.quotes.find((q) => q.id === e.entity),
    left = Math.max(0, e.expires - now),
    energy = useGame((g) => g.player.energy);
  const canFinish = (c: typeof v) =>
    c.Minutes + (e.code === 23 ? 1 : 0) <= left &&
    (now % 540) + c.Minutes < 540;
  return (
    <article className={"simBox" + (t.Critical ? " simCritical" : "")}>
      <div className="row">
        <Avatar id={e.npc_code} size={42} />
        <div className="grow">
          <small>
            {data?.npcs.find((n) => n.code === e.npc_code)?.name} · {t.Category}{" "}
            {t.Chain && " · " + e.stage + "/3"}
          </small>
          <b>{t.Title}</b>
        </div>
        <mark>
          {t.Critical ? "! " : ""}
          {left} min
        </mark>
      </div>
      {t.Chain && (
        <>
          <small>{t.Chain}</small>
          <div className="simSteps" aria-label={e.stage + " of 3"}>
            {[1, 2, 3].map((n) => (
              <i key={n} className={n <= e.stage ? "lit" : ""} />
            ))}
          </div>
        </>
      )}
      {order && (
        <div className="simProfile">
          {order.po_number} · {rp(order.total_amount)} · ETA D
          {order.expected_delivery_day}
        </div>
      )}
      {quote && (
        <div className="simProfile">
          {quote.quotation_number} · {quote.title} · {rp(quote.total_amount)} ·
          valid D{quote.validity_day}
        </div>
      )}
      {e.code === 17 && data && (
        <div className="simProfile">
          Committed {rp(data.budget.committed_amount)} · Available{" "}
          {rp(data.budget.available_budget)}
          <br />
          Savings target{" "}
          {rp(
            e.stage === 1
              ? Math.floor(data.budget.available_budget / 5)
              : data.state.savings_target,
          )}
        </div>
      )}
      <p>{t.Body}</p>
      {t.Choices.map((c, i) => (
        <button
          key={i}
          disabled={!canFinish(c)}
          className={choice === i ? "green" : ""}
          onClick={() => pick(i)}
        >
          {c.Label} · {c.Minutes}m
        </button>
      ))}
      {v && (
        <div className="simWarn">
          Energy −{v.Energy} · Stress {signed(v.Stress)} · Trust{" "}
          {signed(v.Trust)} · Rep {signed(v.Reputation)} · Integrity{" "}
          {signed(v.Integrity)}{" "}
          {energy < v.Energy && <b>Take a break first.</b>}
          {v.Integrity < 0 && <b> Risiko audit meningkat.</b>}
          <button
            disabled={busy || !canFinish(v) || energy < v.Energy}
            className="gold"
            onClick={() =>
              simAction("events/" + e.id + "/resolve", { Choice: choice })
            }
          >
            Confirm choice
          </button>
        </div>
      )}
    </article>
  );
}
export function Center() {
  const { center, data: d, busy } = useSim(),
    minute = useGame((g) => g.minute),
    day = useGame((g) => g.day),
    step = useGame((g) => g.step),
    energy = useGame((g) => g.player.energy);
  if (!center || !d) return null;
  const now = (day - 1) * 540 + minute - 480,
    active = d.events.filter((e) => e.status === "ACTIVE");
  return (
    <aside className="eventCenter" onPointerDown={(e) => e.stopPropagation()}>
      <div className="row simBar">
        <b className="grow">
          Event Center · D{day} · {clock(minute)}
        </b>
        <button onClick={() => useSim.setState({ center: false })}>
          Close
        </button>
      </div>
      <div className="simTrade">
        <div>
          <b>{d.state.label}</b> · Stress {d.state.stress} · Energy {energy} ·
          Integrity {d.state.integrity}
        </div>
        <details className="simBox">
          <summary>Take a break</summary>
          {[
            "coffee",
            "lunch",
            "short-walk",
            "organize-tasks",
            "coworker-break",
          ].map((k, i) => (
            <button
              key={k}
              disabled={busy}
              onClick={() => simAction("player/actions/" + k)}
            >
              {k.replaceAll("-", " ")} · {[10, 35, 15, 10, 20][i]}m · +
              {[8, 24, 10, 4, 12][i]} energy
            </button>
          ))}
        </details>
        <ErrorLine />
        {active.map((e) => (
          <Decision key={e.id} e={e} now={now} />
        ))}
        {!active.length && (
          <p>No pending decisions. The clock keeps running.</p>
        )}
        <details className="simBox">
          <summary>Story scenarios</summary>
          {step < 10 ? (
            <p>Finish or skip the tutorial to start stories.</p>
          ) : (
            <>
              <button
                onClick={() => {
                  const q = d.quotes.find(
                    (q) => q.quotation_number === "Q-0-1",
                  );
                  if (q) focus(q);
                }}
              >
                Harga Sudah Mentok, Pak
              </button>
              {[2, 39, 23, 17, 1, 6, 25].map((k, i) => (
                <div key={k}>
                  <button
                    disabled={busy || !d.stories[k]}
                    onClick={() => simAction("events/story", { Code: k })}
                  >
                    {
                      [
                        "Besok Harus Sudah Ada",
                        "Titipan Supplier",
                        "Pak Bambang Lagi Meeting",
                        "Budget Dipotong 20 Persen",
                        "Pengiriman tertahan",
                        "Spesifikasi meleset",
                        "Audit Internal Mendadak",
                      ][i]
                    }
                  </button>
                  <small>
                    {
                      [
                        "Open PR-1010",
                        "Active negotiation",
                        "09.00–10.05 or 14.30–15.15 · pending approval due within 2 days",
                        "Review the Finance ledger",
                        "Active PO",
                        "Uncommitted quotation",
                        "Review your records",
                      ][i]
                    }
                  </small>
                </div>
              ))}
            </>
          )}
        </details>
        <b>Decision history</b>
        {d.events
          .filter((e) => e.status !== "ACTIVE")
          .map((e) => (
            <div key={e.id} className="simItem">
              <small>
                {e.resolved != null && stamp(e.resolved)} · {e.status}{" "}
                {e.template.Chain && " · " + e.stage + "/3"}
              </small>
              {e.template.Title} · {e.result}
              {e.choice != null && (
                <small>
                  {e.template.Choices[e.choice]?.Label} ·{" "}
                  {e.template.Choices[e.choice]?.Minutes}m{" "}
                  {e.trust_delta != null && " · Trust " + signed(e.trust_delta)}
                </small>
              )}
            </div>
          ))}
      </div>
    </aside>
  );
}
export function Extras({ app }: { app: string }) {
  const { data: d, busy } = useSim();
  if (!d) return null;
  const w = d.state,
    save = (v: object) => simAction("ai/preferences", v),
    agreed = d.sessions.filter((s) => s.status === "AGREED"),
    savings = agreed.reduce(
      (a, s) => a + total(s.original) - total(s.terms),
      0,
    );
  if (app === "Settings")
    return (
      <div className="simBox">
        <b>Dialogue & difficulty</b>
        {d.ai.local_chat && <small>OfficeChat · {w.mode === "RULE_BASED" ? "Aturan lokal. Pilih AUTO untuk Qwen3." : "Qwen3 4B lokal untuk obrolan santai. Jika model tidak tersedia, NPC memakai aturan lokal."}</small>}
        <div className="row">
          <select
            aria-label="Dialogue mode"
            value={w.mode}
            disabled={busy}
            onChange={(e) => save({ Mode: e.target.value })}
          >
            {["RULE_BASED", "AUTO", "AI_ASSISTED"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <label>
            <input
              type="checkbox"
              checked={w.external_ai}
              disabled={busy}
              onChange={(e) => save({ External: e.target.checked })}
            />{" "}
            Allow OpenAI to select greetings from generic decision labels
          </label>
          <label>
            <input
              type="checkbox"
              checked={w.adaptive}
              disabled={busy}
              onChange={(e) => save({ Adaptive: e.target.checked })}
            />{" "}
            Adaptive difficulty
          </label>
          <label>
            <input
              type="checkbox"
              checked={w.frequency === "Low"}
              disabled={busy}
              onChange={(e) =>
                save({ Frequency: e.target.checked ? "Normal" : "Low" })
              }
            />{" "}
            Fewer event alerts
          </label>
        </div>
        <small>
          {d.ai.available ? "OpenAI greetings configured" : "OpenAI greetings off"}{" "}
          · {d.usage.requests} requests · {d.usage.tokens} tokens. Market
          indices update daily. Fixed orders stay locked.
        </small>
        <ErrorLine />
      </div>
    );
  if (app === "Hub")
    return (
      <details className="simBox">
        <summary>Market intelligence · 8 sectors</summary>
        {d.market.map((m) => (
          <div className="simItem" key={m.category}>
            <b>
              {m.category} · {m.price_index / 100} · {signed(m.change)} bp
            </b>{" "}
            {d.career.profile.Skills["7"] > 0 && (
              <small>
                Indeks rata-rata{" "}
                {(
                  d.markets
                    .filter((x) => x.category === m.category)
                    .reduce((s, x) => s + x.price_index, 0) /
                  d.markets.filter((x) => x.category === m.category).length /
                  100
                ).toFixed(2)}
              </small>
            )}
            {m.condition.replaceAll("_", " ")} · supply {m.supply} · demand{" "}
            {m.demand}
            <div className="simTrend">
              {d.markets
                .filter((x) => x.category === m.category)
                .map((x) => (
                  <i
                    key={x.day}
                    title={"D" + x.day + " · " + x.price_index / 100}
                    style={{ height: (x.price_index - 7800) / 125 }}
                  />
                ))}
            </div>
          </div>
        ))}
      </details>
    );
  if (app === "Calendar")
    return (
      <details className="simBox">
        <summary>Deadlines & inspections</summary>
        {d.sessions.filter(live).map((s) => (
          <div key={s.id}>
            {s.quotation_number} ·{" "}
            {s.due ? "Follow up " + stamp(s.due) + " · " : ""}expires{" "}
            {stamp(s.expires)}
          </div>
        ))}
        {d.events
          .filter((e) => e.status === "ACTIVE")
          .map((e) => (
            <div key={e.id}>
              {e.template.Title} · {stamp(e.expires)}
            </div>
          ))}
        {d.orders
          .filter((o) => !o.verified)
          .map((o) => (
            <div key={o.po_number}>
              Inspect {o.po_number} · D{o.expected_delivery_day}
            </div>
          ))}
        <p>Bambang · meetings 09.00–10.20 and 14.30–15.30</p>
      </details>
    );
  const resolved = d.events.filter((e) => e.status === "RESOLVED").length;
  return (
    <details className="simBox" open>
      <summary>Negotiated savings · {rp(savings)}</summary>
      {app === "Finance" ? (
        <>
          <p>
            Savings target {rp(w.savings_target)} · additional quotation costs{" "}
            {rp(
              d.revisions.reduce(
                (a, v) => a + Math.max(0, v.total - v.previous_total),
                0,
              ),
            )}
          </p>
          <small>
            Estimated avoidance across offers, before PO commitment. Market
            movement in basis points
          </small>
          {d.market.map((m) => m.category + " " + signed(m.change)).join(" · ")}
          {d.orders.map((o) => (
            <div key={o.po_number}>
              {o.po_number} R{o.accepted_revision} · {rp(o.total_amount)} ·{" "}
              {o.verified ? "Reconciled" : "Committed"}
            </div>
          ))}
        </>
      ) : (
        <>
          <p>
            Agreement{" "}
            {Math.round((100 * agreed.length) / Math.max(1, d.sessions.length))}
            % · average discount{" "}
            {(
              (100 *
                agreed.reduce(
                  (a, s) => a + 1 - total(s.terms) / total(s.original),
                  0,
                )) /
              Math.max(1, agreed.length)
            ).toFixed(1)}
            % · events resolved {resolved}/{d.events.length}
          </p>
          {d.wellness.slice(0, 8).map((h, i) => (
            <small key={i}>
              {stamp(h.stamp)} · {h.reason} · stress {h.stress} · integrity{" "}
              {h.integrity}
            </small>
          ))}
          {d.memories.slice(0, 6).map((m, i) => (
            <div key={i}>
              {d.npcs.find((n) => n.id === m.npc_id)?.name} · {m.summary} ·
              trust {signed(m.delta)}
            </div>
          ))}
        </>
      )}
    </details>
  );
}
