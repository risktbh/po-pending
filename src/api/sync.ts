import { controls, officeMode, ui, setOffice } from "../world/bridge";
import { useSim, type Simulation } from "./simulation";
import axios from "axios";
import { interpolate } from "./client";
import { create } from "zustand";
import { edit, get, useStore, show, objective, beep } from "../game/store";
import type { GameState, Player } from "../game/model";
import { repository } from "../services/storage";
import { remote } from "./ports";
import {
  slotSchema,
  clear,
  command,
  explain,
  http,
  login,
  online,
  queries,
  refresh,
  saves,
  type Slot,
  type User,
} from "./client";
import {
  settingsSchema,
  bootstrap,
  bootSchema,
  resources,
  settings,
  communications,
  noteBody,
  resolveID,
  type Boot,
} from "./resources";

interface Cloud {
  user?: User;
  slots: Slot[];
  panel: string;
  busy: string;
  error: string;
  state: string;
  slot: number;
}
export const useCloud = create<Cloud>(() => ({
  slots: [],
  panel: "",
  busy: "",
  error: "",
  state: "Connected",
  slot: 1,
}));
export const setCloud = useCloud.setState;
const cloud = useCloud.getState;
let boot: Boot | undefined;
export function activeSave() {
  return boot?.id;
}
let refs: Omit<Awaited<ReturnType<typeof resources>>, "game">;
let leaving = false,
  applying = false,
  running = false,
  blocked = false,
  syncTime = 0;
let last = 0,
  paused = true;
const ids = new Map<string, string>();
type Job = () => Promise<void>;
const jobs: Job[] = [];
let pendingPoll: string | undefined;
const delayed = new Map<string, { timer: number; run: () => void }>();
function apply(fn: () => void) {
  applying = true;
  try {
    fn();
  } finally {
    applying = false;
  }
}
function delay(name: string, run: () => void) {
  clearTimeout(delayed.get(name)?.timer);
  delayed.set(name, {
    timer: window.setTimeout(() => {
      delayed.delete(name);
      run();
    }, 330),
    run,
  });
  setCloud({ state: "Unsaved changes" });
}
function flush() {
  for (const { timer, run } of delayed.values()) {
    clearTimeout(timer);
    run();
  }
  delayed.clear();
}
async function run() {
  if (running || blocked) return;
  running = true;
  try {
    while (jobs.length) {
      setCloud({ state: "Saving" });
      await jobs[0]();
      jobs.shift();
      // A later write can supersede an in-flight inbox refresh. Retry after the queue drains.
      if (!jobs.length && pendingPoll) {
        if (boot?.id === pendingPoll && !leaving) jobs.push(poll);
        pendingPoll = undefined;
      }
    }
    setCloud({ state: delayed.size ? "Unsaved changes" : "Saved" });
  } catch (e) {
    blocked = true;
    setCloud({ state: "Save failed", error: explain(e) });
  } finally {
    running = false;
  }
}
function enqueue(job: Job) {
  jobs.push(job);
  void run();
}
function updateClock(next: Boot) {
  boot = next;
  last = performance.now();
  apply(() =>
    edit((s) => {
      if (!s.game) return;
      const g = s.game;
      g.day = next.current_day;
      g.minute = next.current_minute;
      if (g.requests[0]) g.requests[0].allocation = next.budget.total_budget;
      g.player.energy = next.player.energy;
      g.player.level = next.player.level;
      g.player.xp = next.player.experience;
      g.player.integrity = next.player.integrity;
      g.player.reputation = next.player.reputation;
      if (!jobs.slice(1).length) {
        g.stats = {
          read: next.emails_read,
          sent: next.messages_sent,
          reviewed: next.reviewed,
        };
      }
    }),
  );
}
async function simulation(id: string, project = false) {
  const data = (await command(
    "saves/" + id + "/simulation",
    "GET",
  )) as Simulation;
  if (project && boot?.id === id) {
    const files =
      useSim.getState().data?.revisions.length !== data.revisions.length
        ? (await resources(boot)).game.files
        : undefined;
    apply(() =>
      edit((s) => {
        if (!s.game) return;
        if (files) s.game.files = files;
        for (const q of data.quotes) {
          const r = s.game.requests[q.product];
          if (!r) continue;
          r.status = q.progress;
          r.priority = q.priority;
          r.vendor = q.vendor ?? undefined;
          r.history = q.history;
          r.quotes ??= {};
          r.quotes[q.supplier] = q.total_amount;
        }
      }),
    );
  }
  useSim.setState({ data });
}
export function simAction(path: string, data?: unknown, done?: () => void) {
  if (!boot || useSim.getState().busy) return;
  flush();
  const id = boot.id,
    key = crypto.randomUUID();
  useSim.setState({ busy: true, error: "" });
  enqueue(async () => {
    try {
      if (boot?.id !== id) return;
      const next = bootSchema.parse(
        await command(
          "saves/" + id + "/" + path,
          path === "desk/layout"
            ? "PUT"
            : path === "ai/preferences" || path === "world/character/appearance"
              ? "PATCH"
              : "POST",
          data,
          boot.version,
          key,
        ),
      );
      updateClock(next);
      await simulation(id, true);
      if (
        /^(meetings\/|attendance\/clock-in|world\/interactions\/(print|copier)\/execute)/.test(
          path,
        )
      ) {
        const refreshed = (await resources(next)).game;
        apply(() =>
          edit((s) => {
            if (s.game) {
              s.game.files = refreshed.files;
              s.game.events = refreshed.events;
            }
          }),
        );
      }
      if (path === "career/new-game-plus") setCloud({ slots: await saves() });
      if (
        path !== "world/checkpoint" &&
        !path.startsWith("world/interactions/desk/")
      ) {
        await poll();
        await queries.invalidateQueries({ queryKey: [id, "reports"] });
      }
      done?.();
    } catch (e) {
      useSim.setState({ error: explain(e) });
    } finally {
      useSim.setState({ busy: false });
    }
  });
}
async function poll() {
  if (!boot) return;
  const sid = boot.id;
  pendingPoll = sid;
  if (jobs.length > 1) return;
  const data = await communications(sid);
  if (jobs.length > 1 || boot?.id !== sid) return;
  pendingPoll = undefined;
  apply(() =>
    edit((s) => {
      const g = s.game!;
      const fresh = data.alerts.filter(
        (n) => !n.read && !g.alerts.some((old) => old.id === n.id),
      );
      if (!s.settings.dnd && fresh.length) {
        s.toasts = fresh.slice(0, 3).map((n) => n.id);
        beep(830);
      }
      Object.assign(g, data);
    }),
  );
}
function write(
  path: string | (() => Promise<string>),
  method = "POST",
  data?: unknown,
  fetchMessages = false,
) {
  const key = crypto.randomUUID(),
    sid = boot!.id;
  enqueue(async () => {
    if (boot?.id !== sid) return;
    const p = typeof path === "string" ? path : await path();
    const next = bootSchema.parse(
      await command("saves/" + sid + "/" + p, method, data, boot!.version, key),
    );
    updateClock(next);
    if (p === "clock/next-day") {
      await queries.invalidateQueries({ queryKey: [sid] });
      const { game, ...links } = await resources(next);
      refs = links;
      apply(() =>
        edit((s) => {
          if (s.game) {
            s.game.requests = game.requests;
            s.game.files = game.files;
          }
        }),
      );
    }
    if (p.startsWith("purchase-requests/"))
      await queries.invalidateQueries({ queryKey: [sid, "reports"] });
    await queries.invalidateQueries({ queryKey: [sid, p.split("/")[0]] });
    if (fetchMessages || p === "clock/next-day" || next.current_minute === 1020)
      await poll();
    if (
      fetchMessages ||
      /^(tutorial|purchase-requests|clock|conversations)\//.test(p)
    )
      await simulation(sid);
  });
}
function compareChanges(g: GameState, p: GameState) {
  if (
    g.windows !== p.windows ||
    g.positions !== p.positions ||
    g.recent !== p.recent
  )
    delay("layout", () =>
      write("desktop-layout", "PUT", {
        positions: g.positions,
        windows: g.windows,
        recent: g.recent,
      }),
    );
  if (g.step !== p.step)
    write(
      "tutorial/" +
        (g.step === 0 ? "replay" : g.step === 11 ? "skip" : "advance"),
    );
  if (g.stats.reviewed !== p.stats.reviewed)
    for (const id of g.stats.reviewed.filter(
      (i) => !p.stats.reviewed.includes(i),
    )) {
      const index = g.requests.findIndex((r) => r.id === id);
      write(
        "purchase-requests/" + refs.requests[index] + "/review",
        "POST",
        {},
      );
    }
  if (g.requests !== p.requests)
    g.requests.forEach((r, i) => {
      if (r.status !== p.requests[i].status)
        write(
          "purchase-requests/" + refs.requests[i] + "/review",
          "POST",
          {
            status: r.status,
            vendor: r.vendor,
          },
          r.status === "Approved" || r.status === "Rejected",
        );
    });
  if (g.favorites !== p.favorites)
    refs.suppliers.forEach((id, i) => {
      if (g.favorites.includes(i) !== p.favorites.includes(i))
        write(
          "suppliers/" + id + "/favorite",
          g.favorites.includes(i) ? "PUT" : "DELETE",
        );
    });
  if (g.messages !== p.messages && g.minute < 1020) {
    for (const m of g.messages.slice(p.messages.length))
      if (m.mine)
        write(
          "conversations/" + refs.conversations[m.contact] + "/messages",
          "POST",
          { body: m.body },
          true,
        );
    const read = new Set(
      g.messages
        .filter((m, i) => m.read && p.messages[i]?.read === false)
        .map((m) => m.contact),
    );
    for (const i of read)
      write("conversations/" + refs.conversations[i] + "/read", "PATCH");
  }
  if (g.notes !== p.notes) {
    for (const n of g.notes) {
      const old = p.notes.find((x) => x.id === n.id);
      if (!old) write("notes", "POST", noteBody(n));
      else if (old !== n)
        delay("note" + n.id, () =>
          write(record("notes", n), "PATCH", noteBody(n)),
        );
    }
    for (const n of p.notes)
      if (!g.notes.some((x) => x.id === n.id)) {
        flush();
        write(record("notes", n), "DELETE");
      }
  }
  if (g.events !== p.events) {
    for (const e of g.events) {
      const old = p.events.find((x) => x.rid === e.rid);
      if (old !== e)
        write(
          old ? "calendar/" + e.rid : "calendar",
          old ? "PATCH" : "POST",
          e,
        );
    }
    for (const e of p.events)
      if (!g.events.some((x) => x.rid === e.rid))
        write("calendar/" + e.rid, "DELETE");
  }
  if (g.files !== p.files)
    for (const old of p.files) {
      const f = g.files.find((v) => v.rid === old.rid);
      if (!f) write("recycle-bin/" + old.rid, "DELETE");
      else if (f.deleted !== old.deleted)
        write(
          "files/" + f.rid + (f.deleted ? "" : "/restore"),
          f.deleted ? "DELETE" : "POST",
        );
      else if (f.name !== old.name)
        write("files/" + f.rid, "PATCH", { name: f.name });
    }
  if (g.emails !== p.emails)
    for (const m of g.emails) {
      const old = p.emails.find((v) => v.id === m.id);
      if (old === m) continue;
      if (!old || old.folder === "Drafts") {
        write(
          old
            ? record("emails", m)
            : m.parent
              ? "emails/" + m.parent + "/" + m.action
              : "emails",
          old ? "PATCH" : "POST",
          {
            code: m.id,
            subject: m.subject,
            body: m.body,
            to: m.to,
            folder: m.folder,
          },
          m.folder === "Sent",
        );
        continue;
      }
      for (const k of ["read", "star", "folder"] as const)
        if (m[k] !== old[k])
          write(
            async () => (await record("emails", m)()) + "/" + k,
            "PATCH",
            k === "folder" ? { folder: m.folder } : { value: m[k] },
          );
    }
  if (g.alerts !== p.alerts) {
    if (!g.alerts.length) write("notifications", "DELETE");
    for (const n of g.alerts) {
      const old = p.alerts.find((x) => x.id === n.id);
      if (!old)
        write("notifications", "POST", {
          body: n.body,
          kind: n.type,
          app: n.app,
        });
      else if (!old.read && n.read && n.id.length === 36)
        write("notifications/" + n.id + "/read", "PATCH");
    }
  }
}
function record(path: "notes" | "emails", item: { rid?: string; id: number }) {
  return async () => {
    const key = path + item.id;
    const id =
      item.rid ?? ids.get(key) ?? (await resolveID(boot!.id, path, item.id));
    ids.set(key, id);
    return path + "/" + id;
  };
}

let retry: Job | undefined;
export async function task(message: string, job: Job) {
  if (cloud().busy) return;
  setCloud({ busy: message, error: "", state: "Synchronizing" });
  try {
    await job();
    retry = undefined;
    setCloud({ state: "Connected" });
  } catch (e) {
    retry = job;
    setCloud({ error: explain(e), state: "Disconnected" });
  } finally {
    setCloud({ busy: "" });
  }
}
export function reconnect() {
  setCloud({ error: "", state: "Reconnecting" });
  if (blocked) {
    blocked = false;
    void run();
  } else if (retry) void task("Reconnecting…", retry);
}
export function localCareer() {
  try {
    return repository(localStorage).load();
  } catch {
    return null;
  }
}
function migrationKey() {
  return "po-import-" + cloud().user?.id;
}
export async function session(user: User) {
  localStorage.setItem("po-has-session", "1");
  await queries.cancelQueries();
  queries.clear();
  const [slots, prefs] = await Promise.all([saves(), settings()]);
  setCloud({ user, slots, panel: "" });
  apply(() =>
    edit((s) => {
      s.settings = prefs;
      s.game = null;
    }),
  );
  if (
    localCareer() &&
    !slots.some((v) => v.imported) &&
    !localStorage.getItem(migrationKey())
  )
    setCloud({ panel: "Import" });
}
export function dismissImport(fresh: boolean) {
  if (fresh) localStorage.setItem(migrationKey(), "declined");
  setCloud({ panel: "" });
}
function free() {
  return [1, 2, 3].find((i) => !cloud().slots.some((s) => s.slot_number === i));
}
export function begin() {
  if (!cloud().user) {
    setCloud({ panel: "Play" });
    return;
  }
  if (!free()) {
    setCloud({ panel: "Saves" });
    return;
  }
  setCloud({ slot: free()!, panel: "" });
  show("New Game");
}
export function authenticate(mode: string, body?: unknown, play = false) {
  void task("Connecting to company network…", async () => {
    const user = await login(mode, body);
    await session(user);
    if (play && !cloud().panel) begin();
  });
}
export function logout() {
  void task("Signing out…", async () => {
    await http.post("auth/logout");
    localStorage.removeItem("po-has-session");
    clear();
    boot = undefined;
    setCloud({ user: undefined, slots: [], panel: "" });
    apply(() =>
      edit((s) => {
        s.game = null;
        s.route = {};
      }),
    );
  });
}
export function manage(slot: Slot, name?: string) {
  void task("Updating save slots…", async () => {
    await command(
      "saves/" + slot.id,
      name ? "PATCH" : "DELETE",
      name ? { name } : undefined,
      slot.version,
    );
    setCloud({ slots: await saves() });
  });
}
async function load(id: string, fresh = false) {
  const initial = await bootstrap(id);
  const b = bootSchema.parse(
    await command(
      "saves/" + id + "/clock/start",
      "POST",
      undefined,
      initial.version,
    ),
  );
  const { game, ...links } = await resources(b);
  useSim.setState({ focus: "", center: false, error: "", busy: false });
  await simulation(id);
  const office = useSim.getState().data!.office.state;
  officeMode(fresh ? ui().enabled : office.Enabled);
  setOffice({ pos: { x: office.X, y: office.Y }, track: office.Track });
  ids.clear();
  refs = links;
  boot = b;
  leaving = false;
  last = syncTime = performance.now();
  paused = false;
  setCloud({ panel: "", error: "" });
  apply(() =>
    edit((s) => {
      s.settings.speed = b.game_speed;
      s.game = game;
      s.route = {};
      s.toasts = [];
      s.screen = fresh ? "boot" : "desktop";
      s.modal = "";
    }),
  );
}
export function changeProfile(name: string, avatar: number) {
  if (!boot || !name.trim()) return;
  write("player/profile", "PATCH", { name: name.trim(), avatar });
  enqueue(async () =>
    apply(() =>
      edit((s) => {
        s.game!.player.name = boot!.player.name;
        s.game!.player.avatar = boot!.player.avatar_id;
      }),
    ),
  );
}
export function resume(id: string) {
  void task("Loading procurement database…", () => load(id));
}
export function continueLatest() {
  const latest = cloud().slots[0];
  if (latest) resume(latest.id);
}
function createSlot(p: Player, imported?: GameState) {
  const key = crypto.randomUUID(),
    slot = imported ? free() : cloud().slot;
  void task("Synchronizing employee profile…", async () => {
    if (!slot)
      throw Error("No free save slots. Delete a slot before importing.");
    const saved = slotSchema.parse(
      await command(
        "saves",
        "POST",
        {
          name: p.name,
          difficulty: p.difficulty,
          campaign: imported ? "legacy" : p.campaign,
          intern: p.intern,
          avatar: p.avatar,
          slot,
          import: imported
            ? {
                notes: imported.notes.map(noteBody),
                step: imported.step,
                read: imported.emails
                  .filter((e) => e.read && e.id >= 0 && e.id < 15)
                  .map((e) => e.id),
              }
            : undefined,
        },
        undefined,
        key,
      ),
    );
    if (imported) {
      localStorage.setItem(migrationKey(), "imported");
      await command(
        "settings",
        "PATCH",
        settingsSchema.parse(
          JSON.parse(localStorage.getItem("po-settings") ?? "null") ??
            get().settings,
        ),
      );
    }
    setCloud({ slots: await saves() });
    await load(saved.id, true);
  });
}
export function migrate() {
  const g = localCareer();
  if (g) createSlot(g.player, g);
}
function leave(remove = false) {
  if (!boot || leaving) return;
  flush();
  write("clock/pause");
  leaving = true;
  enqueue(async () => {
    if (remove)
      await command("saves/" + boot!.id, "DELETE", undefined, boot!.version);
    const slots = await saves();
    boot = undefined;
    leaving = false;
    queries.clear();
    setCloud({ slots });
    apply(() =>
      edit((s) => {
        s.game = null;
        s.screen = "menu";
        s.modal = "";
        s.toasts = [];
        s.route = {};
      }),
    );
  });
}
function syncPause() {
  const state = get();
  if (leaving || !boot || state.screen !== "desktop") return;
  const stop = !!(
    (ui().enabled && !useSim.getState().data?.office.state.In) ||
    state.modal ||
    state.confirm ||
    document.hidden ||
    document.querySelector("dialog[open]")
  );
  if (stop !== paused && state.game!.minute < 1020) {
    paused = stop;
    flush();
    write(stop ? "clock/pause" : "clock/resume");
  }
}

function tick() {
  if (leaving || !boot || get().screen !== "desktop" || blocked) return;
  syncPause();
  if (paused || boot.current_minute >= 1020) return;
  const now = performance.now();
  if (
    now - syncTime >=
      (useSim
        .getState()
        .data?.sessions.some((s) => s.status === "WAITING_SUPPLIER")
        ? 2400
        : 16000) ||
    (boot.current_minute + ((now - last) * boot.game_speed) / 1000 >= 1020 &&
      !running)
  ) {
    syncTime = now;
    write(
      boot.is_paused ? "clock/resume" : "clock/sync",
      "POST",
      undefined,
      true,
    );
  }
  if (!boot.is_paused)
    apply(() =>
      edit((s) => {
        s.game!.minute = interpolate(
          boot!.current_minute,
          now - last,
          boot!.game_speed,
        );
      }),
    );
}
function manual(saveNow: boolean) {
  if (!boot || leaving) return;
  if (saveNow) objective(9);
  flush();
  if (
    ui().enabled &&
    !ui().desk &&
    useSim.getState().data?.office.state.Enabled
  ) {
    const { pos, track } = ui();
    const state = useSim.getState().data!.office.state;
    if (useSim.getState().busy) {
      if (saveNow)
        setOffice({ message: "Tunggu aksi selesai, lalu simpan lagi." });
      return;
    }
    if (
      saveNow ||
      pos.x !== state.X ||
      pos.y !== state.Y ||
      controls.face !== state.Facing ||
      track !== state.Track
    )
      write(
        "world/checkpoint",
        "POST",
        {
          Facing: controls.face,
          X: pos.x,
          Y: pos.y,
          Floor: useSim.getState().data!.office.state.Floor,
          Track: track,
        },
        true,
      );
  } else write("checkpoint", "POST", undefined, true);
  if (saveNow)
    enqueue(async () => {
      setCloud({ state: "Saved" });
      beep(870);
    });
}
export function connect() {
  if (!online) return;
  Object.assign(remote, {
    start: createSlot,
    save: manual,
    tick,
    home: () => leave(),
    reset: () => leave(true),
    next: () => write("clock/next-day", "POST", undefined, true),
    end: () => write("clock/end-day", "POST", undefined, true),
    compare: (indices: number[], onSuccess: () => void) => {
      if (!boot) return;
      const sid = boot.id;
      const ids = indices.map((i) => refs.suppliers[i]);
      const key = crypto.randomUUID();
      void task("Comparing suppliers…", async () => {
        if (boot?.id !== sid) return;
        await command("saves/" + sid + "/suppliers/compare", "POST", { ids }, undefined, key);
        if (boot?.id === sid) onSuccess();
      });
    },
  });
  useStore.subscribe((s, prev) => {
    if (applying || leaving) return;
    if (s.settings !== prev.settings && cloud().user) {
      const uid = cloud().user?.id;
      delay("settings", () =>
        enqueue(async () => {
          if (cloud().user?.id === uid)
            await command("settings", "PATCH", s.settings);
        }),
      );
      if (boot && s.settings.speed !== prev.settings.speed)
        write("clock/speed", "PATCH", { speed: s.settings.speed });
    }
    if (s.game && prev.game && boot && s.game !== prev.game)
      compareChanges(s.game, prev.game);
    if (s.modal !== prev.modal || s.confirm !== prev.confirm)
      queueMicrotask(syncPause);
  });
  document.addEventListener("visibilitychange", syncPause);
  window.addEventListener("online", () => {
    if (blocked && cloud().error.startsWith("Connection lost")) reconnect();
  });
  void task("Connecting to company network…", async () => {
    const beta = import.meta.env.VITE_PUBLIC_BETA === "true";
    const hasSession = !!localStorage.getItem("po-has-session");
    if (beta || !hasSession) {
      for (let attempt = 0; ; attempt++) {
        try {
          await http.get("version", { timeout: 20000 });
          break;
        } catch (err) {
          if (!beta || attempt >= 3 || !axios.isAxiosError(err) ||
            (err.response && err.response.status < 500)) throw err;
          setCloud({ busy: "Public Beta · Waking up the server. This can take a minute…" });
          await new Promise((resolve) => setTimeout(resolve, 1500 * 2 ** attempt));
        }
      }
      if (!hasSession) return;
    }
    try {
      await session(await refresh());
    } catch (e) {
      if (!axios.isAxiosError(e) || e.response?.status !== 401) throw e;
      localStorage.removeItem("po-has-session");
      setCloud({ panel: "Play" });
    }
  });
}
