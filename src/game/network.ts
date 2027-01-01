import choices from "../../backend/internal/server/choices.json";
import type { ChatMessage, GameState, PurchaseRequest } from "./model";
import { contacts } from "./data";

// Map actors and messaging contacts occupy different ID spaces.
const officeRoutes: Record<number, number[]> = {
  0: [1, 5],
  1: [7, 0],
  2: [3, 5],
  3: [2, 5],
  4: [8, 5],
  5: [7, 0],
  6: [4, 5],
  7: [1, 5],
  8: [4, 5],
  14: [7, 1],
  15: [5, 0],
  30: [5, 7],
  31: [8, 4],
  32: [1, 4],
  33: [5, 7],
  34: [0, 1],
  35: [3, 5],
  36: [8, 4],
};
export function referrals(source: number, r: PurchaseRequest, office = false) {
  if (r.status === "Completed") return [];
  const laptop = /laptop|notebook/i.test(r.item);
  const targets = office
    ? (officeRoutes[source] ?? [5, 7])
    : source >= 9
      ? [8, 4]
      : (officeRoutes[source] ?? [5, 7]);
  const ordered = [
    ...(laptop && source === 2 ? [3] : []),
    ...(r.status === "Pending Approval" ? [0] : []),
    ...(r.status === "Approved" ? [4, 8] : []),
    ...(r.status === "Rejected" ? [5, 1] : []),
    ...targets,
    ...(r.status === "Approved" &&
    r.vendor !== undefined &&
    (office || source < 9)
      ? [9]
      : []),
    ...(r.employee < 7 ? [r.employee] : []),
  ];
  return [...new Set(ordered)]
    .filter(
      (n) =>
        n !== source &&
        (n !== 9 || contacts[9 + r.vendor!]) &&
        (![2, 3].includes(n) || laptop) &&
        (n !== 6 || r.employee === 6),
    )
    .map((n) => choices.find((c) => c.key === "link" + n)!);
}
export function destination(target: number, r: PurchaseRequest) {
  return target === 9 ? (r.vendor === undefined ? -1 : 9 + r.vendor) : target;
}
export function availableLinks(g: GameState, id: number, r: PurchaseRequest) {
  const source = contacts[id]?.name + (id >= 9 ? " (supplier)" : "");
  const sent = coordination(g.messages, r).filter(
    (row) => row.source === source && (!row.result || row.day === g.day),
  );
  return referrals(id, r).filter(
    (c) =>
      !sent.some((row) => row.contact === destination(c.target!, r)) &&
      !g.messages.some(
        (m) =>
          m.mine &&
          m.contact === id &&
          m.key === c.key &&
          m.topic === r.id &&
          m.day === g.day,
      ),
  );
}
export function requestFor(body: string, requests: PurchaseRequest[]) {
  const id = body.match(/\bPR-\d+\b/)?.[0];
  return requests.find((r) => r.id === id);
}
export function introduction(
  g: GameState,
  contact: number,
  r: PurchaseRequest,
) {
  const key = contact >= 9 ? 9 : contact;
  const incoming = choices.find((c) => c.key === "link" + key)?.incoming;
  if (!incoming) return;
  for (let i = g.messages.length - 1; i >= 0; i--) {
    const m = g.messages[i];
    if (m.contact !== contact) continue;
    if (
      m.mine &&
      ((m.key === "answer" + key && m.topic === r.id) ||
        m.body ===
          choices.find((c) => c.key === "answer" + key)?.line + " · " + r.id)
    )
      return;
    if (
      !m.mine &&
      ((m.key === "link" + key && m.topic === r.id) ||
        (m.body.startsWith(r.id + " · ") && m.body.endsWith(incoming)))
    )
      return m.body;
  }
}
export function relevant(g: GameState, contact: number) {
  const ids = new Set(
    g.messages
      .filter((m) => m.contact === contact)
      .map((m) => m.body.match(/\bPR-\d+\b/)?.[0]),
  );
  for (const mail of g.emails)
    if (
      mail.pr !== undefined &&
      [mail.to, mail.from].includes(contacts[contact]?.name)
    )
      ids.add(g.requests[mail.pr]?.id);
  return g.requests.filter(
    (r) =>
      [0, 1, 4, 5, 7, 8].includes(contact) ||
      r.employee === contact ||
      ids.has(r.id),
  );
}

export function coordination(messages: ChatMessage[], r: PurchaseRequest) {
  const rows = new Map<
    string,
    {
      source: string;
      contact: number;
      question: string;
      result?: string;
      day?: number;
    }
  >();
  const prefix = r.id + " · Info dari ";
  for (const m of messages) {
    const contact = m.contact;
    if (!contacts[contact]) continue;
    if (!m.mine && m.body.startsWith(prefix)) {
      const [source, question] = m.body.slice(prefix.length).split(" · ");
      if (!source || !question) continue;
      const key = source + "/" + contact;
      rows.delete(key);
      rows.set(key, { source, contact, question, day: m.day });
    } else if (m.mine && m.body.endsWith(" · " + r.id)) {
      const answer = choices.find(
        (c) => c.key === "answer" + Math.min(contact, 9),
      );
      if (
        answer &&
        (m.key === answer.key || m.body === answer.line + " · " + r.id)
      )
        for (const row of rows.values())
          if (row.contact === contact && !row.result) row.result = answer.reply;
    }
  }
  return [...rows.values()].reverse();
}
