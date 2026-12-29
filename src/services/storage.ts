import { apps, statuses, type GameState } from "../game/model";
export interface SaveRepository {
  load(): GameState | null;
  save(game: GameState): void;
  clear(): void;
}
const slot = "po-pending-v1";
export function decode(raw: string | null): GameState | null {
  try {
    const { version, game: g } = JSON.parse(raw ?? "null") as {
      version: number;
      game: GameState;
    };
    if (
      version !== 1 ||
      typeof g.player.name !== "string" ||
      !Number.isInteger(g.day) ||
      g.day < 1 ||
      g.day > 30 ||
      !Number.isInteger(g.minute) ||
      g.minute < 480 ||
      g.minute > 1020 ||
      !g.positions ||
      !Array.isArray(g.stats.reviewed)
    )
      return null;
    if (
      ![
        g.messages,
        g.windows,
        g.requests,
        g.emails,
        g.events,
        g.files,
        g.notes,
        g.fired,
        g.alerts,
        g.recent,
        g.favorites,
      ].every(Array.isArray) ||
      g.requests.length !== 15 ||
      g.requests.some(
        (r) => !statuses.includes(r.status) || !Array.isArray(r.history),
      ) ||
      g.windows.some(
        (w) =>
          !apps.includes(w.appId) || !w.size || !w.position || !w.minimumSize,
      ) ||
      g.notes.some((n) => typeof n.body !== "string" || !Array.isArray(n.done))
    )
      return null;
    if (
      !Number.isInteger(g.step) ||
      g.step < 0 ||
      g.step > 11 ||
      !g.recent.every((id) => apps.includes(id)) ||
      !Array.isArray(g.stats.reviewed)
    )
      return null;
    if (
      g.emails.some(
        (m) =>
          typeof m.subject !== "string" ||
          typeof m.body !== "string" ||
          (m.pr !== undefined && !g.requests[m.pr]),
      )
    )
      return null;
    if (
      g.requests.some(
        (r) =>
          !Number.isFinite(r.budget) ||
          r.employee < 0 ||
          r.employee >= 9 ||
          !Number.isInteger(r.employee) ||
          (r.vendor !== undefined &&
            (!Number.isInteger(r.vendor) || r.vendor < 0 || r.vendor >= 12)) ||
          !r.history.length,
      )
    )
      return null;
    if (
      g.files.some((f) => typeof f.name !== "string") ||
      g.messages.some((m) => typeof m.body !== "string") ||
      g.alerts.some((n) => !apps.includes(n.app)) ||
      g.events.some(
        (e) => typeof e.date !== "string" || typeof e.label !== "string",
      )
    )
      return null;
    return g;
  } catch {
    return null;
  }
}
export function repository(storage: Storage): SaveRepository {
  return {
    load: () =>
      decode(storage.getItem(slot)) ??
      decode(storage.getItem(slot + "-backup")),
    save(game) {
      const old = storage.getItem(slot),
        raw = JSON.stringify({ version: 1, game });
      if (decode(old)) storage.setItem(slot + "-backup", old!);
      storage.setItem(slot, raw);
    },
    clear() {
      storage.removeItem(slot);
      storage.removeItem(slot + "-backup");
    },
  };
}
