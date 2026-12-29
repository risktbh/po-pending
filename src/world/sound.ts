import { settings, ui } from "./bridge";
import { get } from "../game/store";
let ctx: AudioContext | undefined;
export function sound(kind: string, distance = 0) {
  if (!ctx || !get().settings.sound || document.hidden) return;
  const f: Record<string, number> = {
    bell: 820,
    coffee: 190,
    chair: 87,
    printer: 350,
    step: 110,
    tile: 165,
    door: 70,
    typing: 480,
    click: 550,
    paper: 210,
  };
  const osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    t = ctx.currentTime;
  osc.type = kind === "bell" ? "sine" : "triangle";
  osc.frequency.value = f[kind] || 100;
  const duration =
    kind === "bell" ? 0.6 : kind === "step" || kind === "typing" ? 0.055 : 0.17;
  osc.frequency.exponentialRampToValueAtTime(
    kind === "bell" ? 800 : 50,
    t + duration,
  );
  gain.gain.value = (0.001 * settings.volume) / (1 + distance);
  gain.gain.exponentialRampToValueAtTime(0.00001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(t + duration);
}
export function ambience(floor: string, rain: boolean) {
  let gain: GainNode | undefined, source: AudioBufferSourceNode | undefined;
  function start() {
    if (!get().settings.sound || gain) return;
    ctx ??= new AudioContext();
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
      samples = b.getChannelData(0);
    let v = 0;
    for (let i = 0; i < samples.length; i++) {
      v = v * 0.94 + Math.random() * 0.12 - 0.06;
      samples[i] = v;
    }
    source = ctx.createBufferSource();
    source.buffer = b;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.frequency.value = rain
      ? 3000
      : floor === "4"
        ? 950
        : floor === "G"
          ? 550
          : 240;
    gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }
  const timer = setInterval(() => {
    if (gain && ctx)
      gain.gain.setTargetAtTime(
        get().settings.sound && !document.hidden
          ? settings.volume * 0.001 * (ui().desk ? 0.08 : rain ? 2 : 1)
          : 0,
        ctx.currentTime,
        0.15,
      );
  }, 250);
  window.addEventListener("pointerdown", start);
  window.addEventListener("keydown", start);
  return () => {
    clearInterval(timer);
    source?.stop();
    gain?.disconnect();
    window.removeEventListener("pointerdown", start);
    window.removeEventListener("keydown", start);
  };
}
