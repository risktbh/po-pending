import { create } from "zustand";
import type { Point, Thing } from "./nav";
export const useOffice = create<{
  enabled: boolean;
  desk: boolean;
  panel: string;
  target?: Thing;
  prompt?: Thing;
  track: string;
  pos: Point;
  message: string;
}>(() => ({
  enabled: false,
  desk: false,
  panel: "",
  track: "",
  pos: { x: 8, y: 9 },
  message: "",
}));
export const setOffice = useOffice.setState;
export const ui = useOffice.getState;
export const controls = {
  go: "",
  face: 5,
  stick: -1,
  interact: false,
  zoom: 0,
  pose: "",
  until: 0,
};
function preferences() {
  try {
    return JSON.parse(localStorage.getItem("worldPrefs") || "{}");
  } catch {
    return {};
  }
}
export const settings = {
  movement: "Hybrid",
  quality: "Medium",
  volume: 25,
  weather: true,
  reduced: false,
  ...preferences(),
} as {
  movement: string;
  quality: string;
  volume: number;
  weather: boolean;
  reduced: boolean;
};
export function officeMode(enabled: boolean) {
  setOffice({
    enabled,
    desk: false,
    panel: "",
    track: "",
    message: "",
    target: undefined,
    prompt: undefined,
  });
}
export type Bridge = {
  floor: string;
  avatar: number;
  look: number;
  player: string;
  spawn: Point;
  minute: number;
  reduced: boolean;
  people: string;
  activities: Record<string, { Activity: string }>;
  ready: boolean;
  weather: string;
  decor: string[];
  onArrive: (p: Point, d: number) => void;
  onUse: (t: Thing) => void;
};
