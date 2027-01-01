import { options, respond, matchChoice } from "../game/choices";
import {
  coordination,
  availableLinks,
  destination,
  relevant,
  requestFor,
} from "../game/network";
import { Coordination } from "./Coordination";
import { activeStory, pendingStory, byKey } from "../game/stories";
import { online } from "../api/client";
import { useState, useEffect, useRef } from "react";
import { Avatar } from "../components/ui";
import { contacts, clock } from "../game/data";
import { editGame, useGame, useStore, objective, notify } from "../game/store";
export default function Chat() {
  const busy = useSim((s) => s.busy),
    sim = useSim((s) => s.data),
    focus = useSim((s) => s.focus);
  const route = useStore((s) => s.route.OfficeChat),
    [id, set] = useState(route?.id ?? 0),
    [topic, choose] = useState<Record<number, string>>({}),
    [category, switchCategory] = useState("utama"),
    game = useGame((g) => g),
    [typing, wait] = useState<number>(),
    messages = useGame((g) => g.messages),
    step = useGame((g) => g.step),
    npc = contacts[id];
  const work =
    id < 9
      ? relevant(game, id)
      : game.requests.filter(
          (r, i) =>
            r.vendor === id - 9 ||
            r.quotes?.[id - 9] !== undefined ||
            sim?.quotes.some((q) => q.supplier === id - 9 && q.product === i),
        );
  const thread = messages.filter((m) => m.contact === id);
  const latestStory = pendingStory(game, id);
  const recent = thread
    .slice()
    .reverse()
    .find((m) => /\bPR-\d+\b/.test(m.body))?.body;
  const pr =
    work.find((r) => r.id === topic[id]) ??
    work.find((r) => r.id === latestStory?.topic) ??
    requestFor(recent ?? "", work) ??
    work.find((r) => !["Completed", "Rejected"].includes(r.status)) ??
    work[0];
  const pending = activeStory(game, id, pr?.id) ?? latestStory;
  const canRefer = pr && availableLinks(game, id, pr).length > 0;
  const outgoing = thread.filter((m) => m.mine).at(-1)?.body ?? "";
  const target = (
    byKey(thread.filter((m) => m.mine).at(-1)?.key) ?? matchChoice(outgoing)
  )?.target;
  const linkedRequest = requestFor(outgoing, work);
  const nextKey = byKey(thread.filter((m) => m.mine).at(-1)?.key)?.next;
  const nextActor = byKey(nextKey)?.actor;
  const recipient =
    nextActor !== undefined &&
    linkedRequest &&
    linkedRequest === pr &&
    pendingStory(game, nextActor, linkedRequest.id)?.key === nextKey
      ? nextActor
      : target !== undefined && linkedRequest && linkedRequest === pr
        ? coordination(messages, linkedRequest).find(
            (row) =>
              row.contact === destination(target, linkedRequest) && !row.result,
          )?.contact
        : undefined;
  useEffect(() => {
    choose({});
    switchCategory("utama");
  }, [game.day]);
  const replies = options(
    game,
    id,
    pr,
    (category === "pr" && !pr) || (category === "link" && !canRefer)
      ? "utama"
      : category,
  );
  const active = useGame((g) =>
    g.windows.some((w) => w.appId === "OfficeChat" && w.isActive),
  );
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (route) {
      set(route.id);
      if (route.request) useSim.setState({ focus: "" });
      if (route.request)
        choose((old) => ({ ...old, [route.id]: route.request! }));
      switchCategory("utama");
    }
  }, [route]);
  useEffect(() => {
    if (!active) return;
    editGame((g) => {
      g.messages.forEach((m) => {
        if (m.contact === id) m.read = true;
      });
    });
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [active, id, messages.length, typing]);
  useEffect(() => {
    if (typing === undefined) return;
    const latest = messages.filter((m) => m.contact === typing).at(-1);
    const timer = setTimeout(
      () => wait(undefined),
      online && latest?.mine ? 14000 : 950,
    );
    return () => clearTimeout(timer);
  }, [typing, messages.length]);
  function send(body: string, key: string) {
    if (!body.trim() || typing !== undefined) return;
    editGame((g) => {
      g.messages.push({
        contact: id,
        key,
        day: g.day,
        topic: requestFor(body, g.requests)?.id,
        mine: true,
        time: clock(g.minute),
        body,
        read: true,
      });
      g.stats.sent++;
      if (!online) {
        const answer = respond(g, id, body);
        if (answer)
          g.messages.push({
            contact: id,
            mine: false,
            read: false,
            time: clock(g.minute),
            body: answer,
          });
      }
    });
    if (!online) notify(npc.name + " membalas pesan.", "OfficeChat", "Chat");
    if (!id) objective(7);
    switchCategory("utama");
    wait(id);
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
                const next = pendingStory(game, i);
                if (next?.topic) choose({ ...topic, [i]: next.topic });
                switchCategory("utama");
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
              {count || (pendingStory(game, i) ? " ↩" : "")}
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
          <small>
            Kepercayaan ·{" "}
            {sim?.npcs.find((n) => n.code === id)?.trust ??
              game.dialogue?.[id]?.trust ??
              50}
            /100 ·{" "}
            {sim?.npcs.find((n) => n.code === id)?.mood ??
              ((game.dialogue?.[id]?.trust ?? 50) < 48 ||
              game.dialogue?.[id]?.upsetDay === game.day
                ? "Kesal"
                : (game.dialogue?.[id]?.trust ?? 50) >= 55
                  ? "Akrab"
                  : "Netral")}
          </small>
          {sim && (
            <details>
              <summary>Relationship {id >= 9 ? "& negotiations" : ""}</summary>
              <Profile code={id} />
              {id >= 9 && <Trade code={id} />}
            </details>
          )}
          <div className="log" ref={log}>
            {thread
              .slice(0, typing === id && !thread.at(-1)?.mine ? -1 : undefined)
              .map((m, i) => (
                <p key={i} className={m.mine ? "mine" : ""}>
                  {m.body} <small>{m.time}</small>
                </p>
              ))}
            {typing === id && <i>{npc.name} sedang mengetik…</i>}
          </div>
          <div className="row">
            <b>Pilih balasan</b>
            {pr && (
              <select
                aria-label="Topik permintaan"
                value={pr.id}
                onChange={(e) => {
                  choose({ ...topic, [id]: e.target.value });
                  switchCategory("pr");
                }}
              >
                {work.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id} · {r.item}
                  </option>
                ))}
              </select>
            )}
          </div>
          {pr && (
            <Coordination
              request={pr}
              onSelect={(contact) => {
                set(contact);
                choose({ ...topic, [contact]: pr.id });
                switchCategory("utama");
              }}
            />
          )}
          <div className="row">
            {[
              "utama",
              ...(pr ? ["pr", ...(canRefer ? ["link"] : [])] : []),
              "santai",
            ].map((k) => (
              <button
                key={k}
                className={category === k ? "green" : ""}
                onClick={() => switchCategory(k)}
              >
                {k === "link"
                  ? "Libatkan rekan"
                  : k === "pr"
                    ? "Urusan PR"
                    : k === "utama"
                      ? "Percakapan"
                      : "Santai"}
              </button>
            ))}
          </div>
          {typing === undefined &&
            recipient !== undefined &&
            contacts[recipient] &&
            linkedRequest && (
              <button
                className="green"
                onClick={() => {
                  set(recipient);
                  choose({ ...topic, [recipient]: linkedRequest.id });
                  switchCategory("utama");
                }}
              >
                Lanjut ke {contacts[recipient].name} · {linkedRequest.id}
              </button>
            )}
          {pending &&
            category === "utama" &&
            typing === undefined &&
            (pending.topic && pending.topic !== pr?.id ? (
              <button
                className="gold"
                onClick={() => choose({ ...topic, [id]: pending.topic! })}
              >
                Bahas {pending.topic} · {pending.body}
              </button>
            ) : (
              <p aria-live="polite">
                <b>Menunggu jawaban</b> · {pending.body}
              </p>
            ))}
          <div
            className="dialogue-options"
            key={id + category + messages.length}
          >
            {replies.map(({ key, body }) => (
              <button
                key={key}
                disabled={busy || typing !== undefined}
                onClick={() => send(body, key)}
              >
                {body}
                {byKey(key)?.next && (
                  <small>
                    {" "}
                    · Lanjut ke{" "}
                    {contacts[byKey(byKey(key)?.next)?.actor ?? id]?.name}
                  </small>
                )}
                {key === "update" && <small> · Beri kabar</small>}
                {key === "promise" && <small> · Perlu ditindaklanjuti</small>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

import { useSim } from "../api/simulation";
import { Trade, Profile } from "./Simulation";
