import { online } from "../api/client";
import { remote } from "../api/ports";
import { create } from "zustand";
import { produce } from "immer";
import type {
  AppId,
  GameSettings,
  GameState,
  Player,
  Notification,
} from "./model";
import { fresh, clock } from "./data";
import { launch } from "./windows";
import { repository } from "../services/storage";
import { advance } from "./clock";
const defaults: GameSettings = {
  sound: true,
  volume: 30,
  text: 14,
  scale: 100,
  speed: 1,
  dnd: false,
  reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
  wallpaper: "Jakarta",
};
interface State {
  game: GameState | null;
  settings: GameSettings;
  screen: "menu" | "boot" | "desktop";
  modal: string;
  confirm?: { message: string; action: () => void };
  route: Partial<Record<AppId, { id: number; request?: string }>>;
  toasts: string[];
  error: string;
}
function load(): State {
  const state: State = {
    game: null,
    settings: defaults,
    screen: "menu",
    modal: "",
    route: {},
    toasts: [],
    error: "",
  };
  try {
    if (online || globalThis.location?.pathname.startsWith("/demo"))
      return state;
    state.game = repository(localStorage).load();
    const s = JSON.parse(localStorage.getItem("po-settings") ?? "null");
    if (
      s &&
      ["Jakarta", "Office", "Sage"].includes(s.wallpaper) &&
      s.volume >= 0 &&
      s.volume <= 100 &&
      [1, 2, 4].includes(s.speed) &&
      s.text >= 12 &&
      s.text <= 20 &&
      s.scale >= 80 &&
      s.scale <= 125
    )
      state.settings = { ...defaults, ...s };
  } catch {
    state.error = "Could not read local data.";
  }
  return state;
}
export const useStore = create<State>(() => load());
export const get = useStore.getState;
export function useGame<T>(selector: (g: GameState) => T) {
  return useStore((s) => selector(s.game!));
}
export function edit(fn: (s: State) => void) {
  useStore.setState(
    produce((s: State) => {
      fn(s);
    }),
  );
}
export function editGame(fn: (g: GameState) => void) {
  edit((s) => {
    if (s.game) fn(s.game);
  });
}
export function show(modal: string) {
  edit((s) => {
    s.modal = modal;
  });
}
export function ask(message: string, action: () => void) {
  edit((s) => {
    s.confirm = { message, action };
  });
}
export function area() {
  const el = document.getElementById("work");
  return {
    width: el?.clientWidth || innerWidth,
    height: el?.clientHeight || Math.max(100, innerHeight - 104),
  };
}
export function objective(n: number) {
  editGame((g) => {
    if (n === g.step) g.step++;
  });
}
export function openApp(app: AppId, id?: number, request?: string) {
  edit((s) => {
    const g = s.game!;
    launch(g.windows, app, area());
    g.recent = [app, ...g.recent.filter((a) => a !== app)].slice(0, 4);
    if (id !== undefined) s.route[app] = { id, request };
    else delete s.route[app];
    if (
      ["MailBox", "", "ProcureERP", "", "SupplierHub", "", "OfficeChat"][
        g.step
      ] === app
    )
      g.step++;
  });
}
export function newNote() {
  const id = Date.now();
  editGame((g) => {
    g.notes.push({
      id,
      body: "",
      color: "#ffe690",
      check: false,
      pinned: false,
      x: 230,
      y: 55,
      done: [],
    });
  });
  openApp("Notes", id);
}
export function start(p: Player) {
  if (online) return remote.start(p);
  try {
    repository(localStorage).clear();
  } catch {
    edit((s) => {
      s.error = "Browser storage unavailable. Progress will be temporary.";
    });
  }
  edit((s) => {
    s.game = fresh(p);
    s.screen = "boot";
    s.modal = "";
    s.route = {};
    s.toasts = [];
  });
  save();
}
export function home() {
  if (online) return remote.home();
  save();
  edit((s) => {
    s.screen = "menu";
    s.modal = "";
    s.toasts = [];
  });
}
export function reset() {
  if (online) return remote.reset();
  try {
    repository(localStorage).clear();
  } catch {
    edit((s) => {
      s.error = "Browser storage unavailable.";
    });
  }
  edit((s) => {
    s.game = null;
    s.screen = "menu";
    s.modal = "";
    s.settings = defaults;
    s.route = {};
    s.toasts = [];
  });
}
export function save(manual = false) {
  if (online) return remote.save(manual);
  if (!get().game) return;
  try {
    if (manual) objective(9);
    repository(localStorage).save(get().game!);
    if (manual) notify("Game tersimpan.");
  } catch {
    edit((s) => {
      s.error = "Save failed. Check browser storage.";
    });
  }
}
useStore.subscribe((s, prev) => {
  if (
    !online &&
    !globalThis.location?.pathname.startsWith("/demo") &&
    s.settings !== prev.settings
  )
    try {
      localStorage.setItem("po-settings", JSON.stringify(s.settings));
    } catch {
      show("Storage unavailable");
    }
});
let audio: AudioContext | undefined;
export function beep(freq = 480) {
  const { sound, volume } = get().settings;
  if (!sound || !volume || !window.AudioContext) return;
  audio ??= new AudioContext();
  const o = audio.createOscillator(),
    v = audio.createGain();
  o.type = "triangle";
  o.frequency.value = freq;
  v.gain.value = volume / 600;
  v.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.09);
  o.connect(v).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.1);
}
export function toggleSound() {
  edit((s) => {
    s.settings.sound = !s.settings.sound;
  });
}
export async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    edit((s) => {
      s.error = "Fullscreen unavailable in this browser.";
    });
  }
}
export function push(n: Notification) {
  edit((s) => {
    s.game!.alerts.unshift(n);
    if (!s.settings.dnd) s.toasts = [n.id, ...s.toasts].slice(0, 3);
  });
  if (!get().settings.dnd) beep(860);
}
export function notify(
  body: string,
  app: AppId = "Settings",
  type: Notification["type"] = "System",
) {
  push({
    id: Date.now() + "-" + get().game!.alerts.length,
    app,
    type,
    body,
    time: clock(get().game!.minute),
    read: false,
  });
}
export function tick() {
  if (online) return remote.tick();
  const s = get();
  if (
    s.screen !== "desktop" ||
    s.modal ||
    s.confirm ||
    document.hidden ||
    document.querySelector("dialog[open]") ||
    s.game!.minute >= 1020
  )
    return;
  let alerts: Notification[] = [];
  editGame((g) => {
    alerts = advance(g, s.settings.speed);
  });
  alerts.forEach(push);
}
