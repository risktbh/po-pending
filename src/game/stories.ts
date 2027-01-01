import catalogue from "../../backend/internal/server/choices.json";
import type { ChatMessage, GameState, PurchaseRequest } from "./model";
import { clock, contacts } from "./data";

const entries = new Map(catalogue.map((c) => [c.key, c]));
export const byKey = (key?: string) => entries.get(key ?? "");
export function currentTopic(key: string | undefined, r?: PurchaseRequest) {
  if (!r) return true;
  if (r.status === "Completed") return false;
  if (key === "revise" || key === "reviewRejection")
    return r.status === "Rejected";
  if (r.status === "Rejected") return false;
  if (r.status === "Approved")
    return ["dispatch", "dock", "truck", "managerCheck"].includes(key ?? "");
  return !["dispatch", "dock", "truck"].includes(key ?? "");
}
export function pendingStory(g: GameState, id: number, topic?: string) {
  const answered = new Set<string>();
  for (let i = g.messages.length - 1; i >= 0; i--) {
    const m = g.messages[i];
    if (m.contact !== id || !m.key || (m.day ?? 0) < g.day - 1) continue;
    const entry = byKey(m.key);
    if (m.mine && entry?.scene)
      answered.add(entry.scene + "/" + (m.topic ?? ""));
    if (m.mine || !entry?.picks || answered.has(m.key + "/" + (m.topic ?? "")))
      continue;
    if (topic !== undefined && (m.topic ?? "") !== topic) continue;
    if (
      m.topic &&
      !currentTopic(
        m.key,
        g.requests.find((r) => r.id === m.topic),
      )
    )
      continue;
    return m;
  }
}

export function activeStory(g: GameState, id: number, topic?: string) {
  return pendingStory(g, id, topic) ?? pendingStory(g, id, "");
}

export function decisions(m?: ChatMessage, g?: GameState) {
  const topic = m?.topic;
  return (byKey(m?.key)?.picks ?? [])
    .filter((key) => {
      const next = byKey(byKey(key)?.next);
      if (
        !g ||
        !topic ||
        next?.actor === undefined ||
        !hasPrompt(g, next.key, topic)
      )
        return true;
      return pendingStory(g, next.actor, topic)?.key === next.key;
    })
    .map((key) => ({
      key,
      body: byKey(key)!.line + (topic ? " · " + topic : ""),
    }));
}

export function hasPrompt(g: GameState, key: string, topic: string) {
  return g.messages.some(
    (m) =>
      !m.mine &&
      m.key === key &&
      m.topic === topic &&
      (m.day ?? 0) >= g.day - 1,
  );
}

export function invite(g: GameState, key: string, pr?: PurchaseRequest) {
  const scene = byKey(key);
  if (!scene?.lines || scene.actor === undefined) return;
  if (scene.actor < 0 && pr?.vendor === undefined) return;
  if (pr && hasPrompt(g, key, pr.id)) return;
  const actor = scene.actor < 0 ? pr!.vendor! + 9 : scene.actor;
  if (!contacts[actor]) return;
  const count = g.messages.filter((m) => m.key === key && !m.mine).length;
  const body =
    (pr ? pr.id + " · " : "") + scene.lines[count % scene.lines.length];
  g.messages.push({
    body,
    day: g.day,
    key,
    topic: pr?.id,
    contact: actor,
    read: false,
    mine: false,
    time: clock(g.minute),
  });
  return contacts[actor].name + " · " + body;
}

export function recordDecision(
  g: GameState,
  contact: number,
  topic: string,
  key: string,
  score: number,
) {
  const decisions = (g.teamDecisions ??= []);
  if (decisions.some((d) => d.topic === topic && d.day === g.day)) return;
  decisions.push({ day: g.day, topic, key, score, contact });
  g.player.reputation = Math.max(0, Math.min(100, g.player.reputation + score));
}

export function storyResponse(
  g: GameState,
  id: number,
  key: string,
  pr?: PurchaseRequest,
) {
  const entry = byKey(key)!;
  if (entry.next) invite(g, entry.next, pr);
  if (entry.score && pr) recordDecision(g, id, pr.id, key, entry.score);
  return entry.reply;
}

// Review only the five completed working days. Older saves may lack contact IDs.
export function weeklyFeedback(g: GameState) {
  if (g.day <= 1 || (g.day - 1) % 5 !== 0) return;
  const totals = new Map<number, { net: number; topic: string }>();
  for (const d of g.teamDecisions ?? []) {
    if (d.day < g.day - 5 || d.day >= g.day) continue;
    const id = d.contact ?? byKey(byKey(d.key)?.scene)?.actor;
    if (id === undefined || !contacts[id]) continue;
    totals.set(id, {
      net: (totals.get(id)?.net ?? 0) + d.score,
      topic: d.topic,
    });
  }
  for (const [id, { net, topic }] of totals) {
    const token = "weekly/" + g.day + "/" + id;
    if (!net || g.fired.includes(token)) continue;
    const state = (g.dialogue ??= {});
    const memory = (state[id] ??= { trust: 50, gain: -100, promises: {} });
    const before = memory.trust;
    memory.trust = Math.min(
      100,
      Math.max(0, before + Math.max(-3, Math.min(3, net))),
    );
    g.fired.push(token);
    const delta = memory.trust - before;
    const feedback =
      net > 0
        ? "Minggu lalu koordinasi kita lancar. Aku lebih yakin mengandalkanmu."
        : "Minggu lalu koordinasi kita kurang lancar. Tolong kabari aku lebih awal kalau ada risiko.";
    g.messages.push({
      day: g.day,
      topic,
      contact: id,
      read: false,
      mine: false,
      time: clock(g.minute),
      body:
        topic +
        " · " +
        feedback +
        " (Kepercayaan " +
        (delta > 0 ? "+" : "") +
        delta +
        ")",
    });
  }
}

export function initiate(g: GameState, minute: number) {
  if (minute === 555) {
    const sceneFor = (r: PurchaseRequest) =>
      r.status === "Approved"
        ? "dock"
        : r.status === "Rejected"
          ? "revise"
          : r.status === "Pending Approval"
            ? "managerCheck"
            : /laptop/i.test(r.item)
              ? "rush"
              : "due";
    const eligible = g.requests.filter(
      (r) =>
        !["Draft", "Completed"].includes(r.status) &&
        !g.messages.some(
          (m) =>
            m.topic === r.id &&
            ((m.mine && byKey(m.key)?.scene === sceneFor(r)) ||
              ((m.day ?? 0) >= g.day - 2 && byKey(m.key)?.picks)),
        ),
    );
    const priority = (r: PurchaseRequest) =>
      r === g.requests[0] && g.day === 1
        ? 0
        : r.status === "Approved"
          ? 1
          : r.deadline <= g.day
            ? 2
            : r.priority === "Urgent"
              ? 3
              : 4;
    const r = eligible.sort(
      (a, b) => priority(a) - priority(b) || a.deadline - b.deadline,
    )[0];
    if (r) return invite(g, sceneFor(r), r);
  }
  if (minute === 720) {
    const seen = (...keys: string[]) =>
      g.messages.some((m) => m.key && keys.includes(m.key));
    let key = ["coffee", "photo", "group"][(g.day - 1) % 3];
    if (key === "coffee" && seen("taste", "milk") && !seen("coffeeAgain"))
      key = "coffeeAgain";
    if (key === "photo" && seen("stamp", "mug") && !seen("album"))
      key = "album";
    if (
      !g.messages.some(
        (m) => m.day === g.day && m.contact === byKey(key)?.actor && !m.read,
      )
    )
      return invite(g, key);
  }
}

export function variation(
  g: GameState,
  id: number,
  key: string,
  trust: number,
  reply: string,
) {
  const entry = byKey(key);
  if (!entry) return reply;
  const n = Math.max(
    0,
    g.messages.filter((m) => m.contact === id && m.mine && m.key === key)
      .length - 1,
  );
  if (entry.guarded && (trust < 48 || g.dialogue?.[id]?.upsetDay === g.day))
    return entry.guarded;
  if (entry.warm && trust >= 55 && n % 2 === 0) return entry.warm;
  const lines = [reply, ...(entry.variants ?? [])];
  return lines[n % lines.length];
}
