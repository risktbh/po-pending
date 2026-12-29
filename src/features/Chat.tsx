import { mockReply } from "../game/mockChat";
import { simAction } from "../api/sync";
import { online } from "../api/client";
import { useState, useEffect, useRef } from "react";
import { Avatar } from "../components/ui";
import { contacts, clock } from "../game/data";
import {
  editGame,
  useGame,
  useStore,
  objective,
  notify,
  get,
} from "../game/store";
export default function Chat() {
  const busy = useSim((s) => s.busy),
    sim = useSim((s) => s.data),
    focus = useSim((s) => s.focus);
  const route = useStore((s) => s.route.OfficeChat),
    [id, set] = useState(route?.id ?? 0),
    [text, type] = useState(""),
    [typing, wait] = useState<number>(),
    messages = useGame((g) => g.messages),
    step = useGame((g) => g.step),
    npc = contacts[id];
  const active = useGame((g) =>
    g.windows.some((w) => w.appId === "OfficeChat" && w.isActive),
  );
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (route) set(route.id);
  }, [route]);
  useEffect(() => {
    if (!active) return;
    editGame((g) => {
      g.messages.forEach((m) => {
        if (m.contact === id) m.read = true;
      });
    });
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [active, id, messages.length]);
  useEffect(() => {
    if (typing === undefined) return;
    if (online) {
      const latest = messages.filter((m) => m.contact === typing).at(-1);
      const tid = setTimeout(
        () => wait(undefined),
        latest && !latest.mine ? 0 : 14000,
      );
      return () => clearTimeout(tid);
    }
    const timer = setTimeout(() => {
      editGame((g) => {
        g.messages.push({
          contact: typing,
          mine: false,
          time: clock(g.minute),
          body: mockReply(typing, g.messages, g.requests),
          read: false,
        });
      });
      notify(contacts[typing].name + " membalas pesan.", "OfficeChat", "Chat");
      wait(undefined);
    }, 1100);
    return () => clearTimeout(timer);
  }, [typing, messages]);
  function send(body: string) {
    if (!body.trim() || typing !== undefined) return;
    editGame((g) => {
      g.messages.push({
        contact: id,
        mine: true,
        time: clock(g.minute),
        body,
        read: true,
      });
      g.stats.sent++;
    });
    type("");
    if (!id) objective(7);
    if ((online || npc.online) && get().screen === "desktop") wait(id);
  }
  return (
    <div className="split">
      <nav className="contacts">
        {contacts.map((c, i) => {
          const count = messages.filter(
            (m) => m.contact === i && !m.read,
          ).length;
          return (
            <button
              key={i}
              title={c.role + " · " + c.personality}
              className={
                (id === i ? "green " : "") + (step === 7 && !i ? "target" : "")
              }
              onClick={() => {
                set(i);
                useSim.setState({ focus: "" });
              }}
            >
              <Avatar id={i} size={30} />
              {c.online ? "●" : "○"} {c.name}{" "}
              {sim?.sessions.some(
                (s) =>
                  s.code === i &&
                  ["ACTIVE", "WAITING_SUPPLIER", "COUNTER_OFFERED"].includes(
                    s.status,
                  ),
              )
                ? "◆ "
                : ""}
              {count || ""}
            </button>
          );
        })}
      </nav>
      {sim?.quotes.some((q) => q.id === focus && q.supplier + 9 === id) ? (
        <div className="grow">
          <Trade key={focus} code={id} />
        </div>
      ) : (
        <div className="grow stack">
          <div className="row">
            <Avatar id={id} />
            <b>{npc.name}</b>
            {npc.role} · {npc.department} ·{" "}
            {sim?.npcs.find((n) => n.code === id)?.availability ??
              (npc.online ? "Online" : "Offline")}
          </div>
          {sim?.ai.local_chat &&
            (sim.state.mode === "RULE_BASED" ? (
              <button
                disabled={busy || typing !== undefined}
                onClick={() =>
                  simAction("ai/preferences", { Mode: "AUTO", External: false })
                }
              >
                Aktifkan Qwen3 lokal
              </button>
            ) : (
              <small>Obrolan lokal · Qwen3 4B + aturan game</small>
            ))}
          {sim && (
            <details>
              <summary>Relationship {id >= 9 ? "& negotiations" : ""}</summary>
              <Profile code={id} />
              {id >= 9 && <Trade code={id} />}
            </details>
          )}
          <div className="log" ref={log}>
            {messages
              .filter((m) => m.contact === id)
              .map((m, i) => (
                <p key={i} className={m.mine ? "mine" : ""}>
                  {m.body} <small>{m.time}</small>
                </p>
              ))}
            {typing === id && <i>{npc.name} sedang mengetik…</i>}
          </div>
          <div className="row">
            {[
              "Siap, saya cek dulu ya.",
              id === 0
                ? "Bisa dibantu approval-nya, Pak?"
                : id >= 9
                  ? "Bisa nego harga?"
                  : id === 4 || id === 8
                    ? "Barangnya sudah sampai?"
                    : "Gimana kabarnya?",
            ].map((v) => (
              <button
                key={v}
                disabled={typing !== undefined}
                onClick={() => send(v)}
              >
                {v}
              </button>
            ))}
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
          >
            <input
              className="grow"
              value={text}
              onChange={(e) => type(e.target.value)}
              maxLength={2000}
              placeholder="Message…"
            />
            <button
              disabled={!text.trim() || typing !== undefined}
              className="gold"
            >
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

import { useSim } from "../api/simulation";
import { Trade, Profile } from "./Simulation";
