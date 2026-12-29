import { officeMode } from "../world/bridge";
import { changeProfile } from "../api/sync";
import { Avatar } from "../components/ui";
import { online } from "../api/client";
import { useEffect, useState } from "react";
import { Tabs, Select } from "../components/ui";
import { useStore, edit, fullscreen, ask, reset, show } from "../game/store";
import type { GameSettings } from "../game/model";
function Profile() {
  const player = useStore((s) => s.game!.player);
  const [name, set] = useState(player.name),
    [avatar, pick] = useState(player.avatar);
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        changeProfile(name, avatar);
      }}
    >
      <label>
        Employee name
        <input
          required
          maxLength={24}
          value={name}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="row">
        {Array.from({ length: 8 }, (_, i) => (
          <button
            type="button"
            key={i}
            title={"Avatar " + (i + 1)}
            className={i === avatar ? "gold" : ""}
            onClick={() => pick(i)}
          >
            <Avatar id={i} size={30} />
          </button>
        ))}
      </div>
      <button
        disabled={
          !name.trim() || (name === player.name && avatar === player.avatar)
        }
      >
        Update profile
      </button>
    </form>
  );
}
export default function Settings() {
  const [tab, set] = useState("Display"),
    s = useStore((s) => s.settings),
    route = useStore((s) => s.route.Settings),
    playing = useStore((s) => s.screen === "desktop");
  useEffect(() => {
    if (route) set("Display");
  }, [route]);
  function change(values: Partial<GameSettings>) {
    edit((state) => {
      Object.assign(state.settings, values);
    });
  }
  function slider(
    label: string,
    k: "text" | "scale" | "volume",
    min: number,
    max: number,
  ) {
    return (
      <label>
        {label} · {s[k]}
        <input
          type="range"
          min={min}
          max={max}
          value={s[k]}
          onChange={(e) => change({ [k]: +e.target.value })}
        />
      </label>
    );
  }
  return (
    <div className="stack">
      <Tabs
        items={[
          "Display",
          "Audio",
          "Gameplay",
          "Accessibility",
          "Save Data",
          ...(online && playing ? ["Profile"] : []),
        ]}
        value={tab}
        on={set}
      />
      {tab === "Gameplay" && playing && <Extras app="Settings" />}
      {tab === "Profile" && playing && <Profile />}
      {tab === "Display" && (
        <>
          <label>
            Wallpaper
            <Select
              label="Wallpaper"
              items={["Jakarta", "Office", "Sage"]}
              value={s.wallpaper}
              on={(wallpaper) => change({ wallpaper })}
            />
          </label>
          {slider("UI scale %", "scale", 85, 120)}
          <button onClick={fullscreen}>Toggle fullscreen</button>
        </>
      )}
      {tab === "Audio" && (
        <>
          <label>
            Sound effects
            <input
              type="checkbox"
              checked={s.sound}
              onChange={() => change({ sound: !s.sound })}
            />
          </label>
          {slider("Volume", "volume", 0, 100)}
        </>
      )}
      {tab === "Gameplay" && (
        <>
          <label>
            Game speed
            <Select
              label="Speed"
              items={["1", "2", "4"]}
              value={String(s.speed)}
              on={(v) => change({ speed: +v })}
            />
          </label>
          {playing && (
            <button
              onClick={() =>
                edit((s) => {
                  s.game!.step = 0;
                  s.game!.windows = [];
                  s.route = {};
                })
              }
            >
              Replay tutorial
            </button>
          )}
        </>
      )}
      {tab === "Accessibility" && (
        <>
          <label>
            {online && playing && (
              <button
                onClick={() => {
                  show("");
                  officeMode(true);
                }}
              >
                Jelajahi kantor
              </button>
            )}
            Reduced motion
            <input
              type="checkbox"
              checked={s.reduced}
              onChange={() => change({ reduced: !s.reduced })}
            />
          </label>
          {slider("Text size", "text", 12, 20)}
        </>
      )}
      {tab === "Save Data" && (
        <>
          <button
            onClick={() =>
              ask("Reset window and icon positions?", () => {
                edit((s) => {
                  if (s.game) {
                    s.game.positions = {};
                    s.game.windows = [];
                    s.route = {};
                  }
                });
                show("");
              })
            }
          >
            Reset desktop layout
          </button>
          <button
            disabled={online && !playing}
            onClick={() =>
              ask(
                online
                  ? "Permanently erase this save slot?"
                  : "Permanently erase career and settings?",
                reset,
              )
            }
          >
            Reset game data
          </button>
        </>
      )}
    </div>
  );
}

import { Extras } from "./Simulation";
