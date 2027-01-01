import catalogue from "../../backend/internal/server/choices.json";
import type { GameState, PurchaseRequest } from "./model";
import { clock, dateLabel, contacts } from "./data";
import {
  destination,
  introduction,
  availableLinks,
  requestFor,
} from "./network";
import { progress } from "./conversation";
import {
  byKey,
  decisions,
  activeStory,
  storyResponse,
  weeklyFeedback,
  recordDecision,
  variation,
} from "./stories";

export const choice = (key: string) => catalogue.find((c) => c.key === key)!;
export const message = (key: string, request?: PurchaseRequest) =>
  choice(key).line + (request ? " · " + request.id : "");
export const matchChoice = (body: string) =>
  catalogue.find((c) => c.line === body.split(" · ")[0]);

const branches: Record<string, string[]> = {
  help: ["cost", "timing"],
  "0": ["fast", "cheap"],
  "2": ["batch"],
  "5": ["priority"],
  late: ["repair"],
  lunch: ["join", "skip"],
  vendor: ["unit", "shipping"],
  social: ["same"],
};
export function canPromise(g: GameState, id: number, pr: PurchaseRequest) {
  return (
    !["Completed", "Rejected"].includes(pr.status) &&
    !g.messages.some(
      (m) =>
        m.contact === id &&
        m.mine &&
        m.day === g.day &&
        m.key === "promise" &&
        m.topic === pr.id,
    )
  );
}

export function options(
  g: GameState,
  id: number,
  pr?: PurchaseRequest,
  category = "utama",
) {
  const history = g.messages.filter((m) => m.contact === id);
  const sent = history.filter((m) => m.mine).at(-1);
  const previous = sent?.body ?? "";
  const last = byKey(sent?.key) ?? matchChoice(previous);
  const incoming = history.at(-1)?.body ?? "";
  const sentTopic = sent?.topic || requestFor(previous, g.requests)?.id;
  const reminder =
    pr &&
    history
      .slice()
      .reverse()
      .find(
        (m) =>
          (m.body.includes("janji kasih kabar") ||
            (m.mine && m.key === "update")) &&
          (m.topic || requestFor(m.body, g.requests)?.id) === pr.id,
      );
  if (category === "link" && pr)
    return availableLinks(g, id, pr).map((c) => ({
      key: c.key,
      body: message(c.key, pr),
    }));
  const answer =
    pr && introduction(g, id, pr) ? ["answer" + Math.min(id, 9)] : [];
  const linked = incoming.toLowerCase().includes("rehat sebentar")
    ? ["break", "later"]
    : last &&
        (!sentTopic || sentTopic === pr?.id) &&
        (incoming === last.reply ||
          incoming === last.warm ||
          (incoming === last.guarded &&
            !["social", "lunch"].includes(last.key)) ||
          last.variants?.includes(incoming) ||
          incoming.endsWith(" " + last.reply))
      ? last.key.startsWith("sales")
        ? [last.key.replace("sales", "detail")]
        : (branches[last.key] ?? [])
      : [];
  const work = pr
    ? [
        "status",
        "deadline",
        "update",
        ...(canPromise(g, id, pr) ? ["promise"] : []),
        "late",
      ]
    : [];
  const role =
    pr?.status === "Completed"
      ? ["close", "lessons"]
      : id >= 9
        ? ["sales" + (id - 9), "vendor", "terms"]
        : id === 0
          ? ["manager", "0"]
          : id === 2 && pr && !/laptop|notebook/i.test(pr.item)
            ? ["spec", "help"]
            : id === 2
              ? ["budi", "2"]
              : [String(id)];
  const social = id < 7 ? ["social", "lunch", "thanks"] : ["thanks", "social"];
  const keys = [
    ...new Set(
      category === "santai"
        ? ["social", "lunch", "thanks", "break", "later"]
        : category === "pr"
          ? work
          : [
              ...answer,
              ...linked,
              ...(reminder &&
              !reminder.mine &&
              (reminder.day ?? g.day) === g.day
                ? ["update"]
                : []),
              ...role,
              ...work.slice(0, 2),
              ...social,
            ],
    ),
  ]
    .filter(
      (k) =>
        answer.includes(k) ||
        (sent?.day !== undefined && sent.day < g.day) ||
        !(last?.key === k && (!sentTopic || sentTopic === pr?.id)),
    )
    .slice(0, 5);
  const urgent =
    category === "utama" ? decisions(activeStory(g, id, pr?.id), g) : [];
  return [
    ...urgent,
    ...keys.map((key) => ({
      key,
      body: message(
        key,
        work.includes(key) ||
          answer.includes(key) ||
          key === "spec" ||
          key === "help"
          ? pr
          : undefined,
      ),
    })),
  ].slice(0, 5);
}

export function respond(g: GameState, id: number, body: string) {
  const c = matchChoice(body);
  if (!c) return;
  const pr = g.requests.find((r) => body.endsWith(" · " + r.id));
  if (c.target !== undefined && pr) {
    const contact = destination(c.target, pr);
    if (!contacts[contact] || contact === id)
      return "Kontaknya belum tersedia.";
    const line =
      pr.id +
      " · Info dari " +
      contacts[id].name +
      (id >= 9 ? " (supplier)" : "") +
      " · " +
      c.incoming;
    const token = ["refer", g.day, id, contact, pr.id].join("/");
    if (g.fired.includes(token))
      return "Sudah saya teruskan hari ini. Cek percakapannya di OfficeChat.";
    g.fired.push(token);
    g.messages.push({
      contact,
      key: c.key,
      topic: pr.id,
      day: g.day,
      body: line,
      read: false,
      mine: false,
      time: clock(g.minute),
    });
    return c.reply;
  }
  const state: NonNullable<GameState["dialogue"]> = (g.dialogue ??= {});
  const memory: (typeof state)[number] = (state[id] ??= {
    trust: 50,
    gain: -100,
    promises: {},
  });
  const now = g.day * 540 + g.minute;
  if (c.scene || c.delta < 0 || now - memory.gain >= 60) {
    memory.trust = Math.min(100, Math.max(0, memory.trust + c.delta));
    if (c.delta > 0) memory.gain = now;
  }
  if (c.key === "late") memory.upsetDay = g.day;
  if (c.key === "repair") delete memory.upsetDay;
  if (c.scene) return storyResponse(g, id, c.key, pr);
  if (c.key === "promise" && pr) memory.promises[pr.id] ??= g.day + 1;
  if (c.key === "update" && pr && memory.promises[pr.id] <= g.day) {
    delete memory.promises[pr.id];
    recordDecision(g, id, pr.id, "kept", 1);
    return (
      "Makasih sudah memberi kabar sesuai janji. " + pr.id + " " + progress(pr)
    );
  }
  if (c.key === "status" && pr) return pr.id + " " + progress(pr);
  if (c.key === "deadline" && pr)
    return (
      "Target " +
      pr.id +
      " " +
      dateLabel(pr.deadline) +
      ". Itu tanggal kebutuhan, ya."
    );
  return variation(g, id, c.key, memory.trust, c.reply);
}

export function morningMessages(g: GameState) {
  weeklyFeedback(g);
  for (const [id, memory] of Object.entries(g.dialogue ?? {})) {
    for (const [pr, day] of Object.entries(memory.promises)) {
      const done = g.requests.find((r) => r.id === pr)?.status === "Completed";
      if (day < g.day && done) {
        delete memory.promises[pr];
        continue;
      }
      if (day < g.day) {
        memory.trust = Math.max(0, memory.trust - 2);
        recordDecision(g, Number(id), pr, "missed", -1);
        delete memory.promises[pr];
        g.messages.push({
          contact: Number(id),
          mine: false,
          read: false,
          time: clock(g.minute),
          body:
            "Kemarin aku menunggu kabar soal " +
            pr +
            ". Kalau belum ada perubahan, bilang saja ya.",
        });
        continue;
      }
      if (day !== g.day) continue;
      const token = ["reminder", g.day, id, pr].join("/");
      if (g.fired.includes(token)) continue;
      g.fired.push(token);
      g.messages.push({
        day: g.day,
        topic: pr,
        contact: Number(id),
        mine: false,
        read: false,
        time: clock(g.minute),
        body: done
          ? pr + " sudah selesai. Terima kasih sudah mengurusnya!"
          : "Pagi! Kemarin kamu janji kasih kabar. Gimana perkembangan " +
            pr +
            "?",
      });
      if (done) delete memory.promises[pr];
    }
  }
}
