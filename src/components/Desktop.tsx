import { remote } from "../api/ports";
import { online } from "../api/client";
import { Network } from "../api/Account";
import { useEffect, useState } from "react";
import { Rnd } from "react-rnd";
import {
  Bell,
  Volume2,
  VolumeX,
  Wifi,
  Pause,
  BatteryFull,
  Star,
  Monitor,
} from "lucide-react";
import { apps, type AppId, type Point } from "../game/model";
import { focus, minimize } from "../game/windows";
import {
  openApp,
  useGame,
  useStore,
  edit,
  editGame,
  show,
  ask,
  area,
  save,
  toggleSound,
  home,
  newNote,
} from "../game/store";
import { role, rp, clock, dateLabel, budget } from "../game/data";
import { Avatar, Icon } from "./ui";
import { WindowManager } from "./Windows";
import { Notifications } from "./Notifications";
import { Tutorial } from "../features/Tutorial";
import { CareerKey, CareerWindow, openCareer } from "../features/Career";
import { useSim } from "../api/simulation";
function HUD() {
  const career = useSim((s) => s.data?.career),
    position = career?.title ?? role;
  const p = useGame((g) => g.player),
    day = useGame((g) => g.day),
    minute = useGame((g) => g.minute),
    available = useSim((s) => s.data?.budget.available_budget),
    money = useGame((g) => available ?? budget(g.requests)),
    speed = useStore((s) => s.settings.speed);
  return (
    <div className="bar hud">
      <Avatar
        id={
          career?.profile.Equipped.Avatar
            ? Number(career.profile.Equipped.Avatar) % 8
            : p.avatar
        }
      />
      <div className="playerName" title={p.name + " · " + position}>
        <b>{p.name}</b>
        <small>{position}</small>
      </div>
      {career ? (
        <CareerKey data={career} />
      ) : (
        <div title={p.xp + " XP of 100"}>
          Lv. {p.level}
          <progress value={p.xp} max={100} />
        </div>
      )}
      <div
        className="grow text-center"
        title={
          "Working day " + day + " of " + (career ? career.limit || "∞" : 30)
        }
      >
        {career && <b>D{day} </b>}
        {dateLabel(day)} <time title="In-game time">{clock(minute)}</time>
      </div>
      <div title="Remaining energy">
        <BatteryFull /> {p.energy}
        <progress max={100} value={p.energy} />
      </div>
      <EventKey />
      <b title="Available procurement budget">{rp(money)}</b>
      <span title="Reputation">
        <Star />
        {p.reputation}
      </span>
      <button
        title="Pause game"
        aria-label="Pause"
        onClick={() => show("Paused")}
      >
        <Pause />
      </button>
      {[1, 2, 4].map((n) => (
        <button
          key={n}
          title={"Game speed " + n + "×"}
          className={speed === n ? "green" : ""}
          onClick={() =>
            edit((s) => {
              s.settings.speed = n;
            })
          }
        >
          {n}×
        </button>
      ))}
    </div>
  );
}
function Taskbar({ popup, set }: { popup: string; set: (v: string) => void }) {
  const wins = useGame((g) => g.windows),
    minute = useGame((g) => g.minute),
    alerts = useGame((g) => g.alerts.filter((v) => !v.read).length),
    sound = useStore((s) => s.settings.sound),
    step = useGame((g) => g.step);
  return (
    <div className="bar task" onPointerDown={(e) => e.stopPropagation()}>
      <button
        className={"green " + (step === 9 ? "target" : "")}
        onClick={() => set(popup === "start" ? "" : "start")}
      >
        <Monitor />
        <span>ProcurementOS</span>
      </button>
      {apps.slice(0, 3).map((a) => (
        <button className="pin" key={a} title={a} onClick={() => openApp(a)}>
          <Icon app={a} />
        </button>
      ))}
      <div className="flex grow gap-1 overflow-auto">
        {wins.map((w) => (
          <button
            key={w.id}
            title={w.id}
            className={w.isActive ? "gold" : w.isMinimized ? "dim" : ""}
            onClick={() =>
              editGame((g) =>
                w.isActive
                  ? minimize(g.windows, w.appId)
                  : focus(g.windows, w.appId),
              )
            }
          >
            <Icon app={w.appId} />
            <span>{w.id}</span>
          </button>
        ))}
      </div>
      {online ? (
        <Network />
      ) : (
        <Wifi className="pin" aria-label="Company network connected" />
      )}
      <button aria-label="Sound" onClick={toggleSound}>
        {sound ? <Volume2 /> : <VolumeX />}
      </button>
      <button
        aria-label="Notifications"
        onClick={() => set(popup === "alerts" ? "" : "alerts")}
      >
        <Bell />
        {alerts || ""}
      </button>
      <time title="In-game time">{clock(minute)}</time>
      <button
        className="peek"
        title="Show desktop"
        onClick={() =>
          editGame((g) => {
            g.windows.forEach((w) => {
              w.isMinimized = true;
              w.isActive = false;
            });
          })
        }
      />
    </div>
  );
}
function StartMenu() {
  const p = useGame((g) => g.player),
    recent = useGame((g) => g.recent),
    step = useGame((g) => g.step);
  return (
    <div className="popup start stack">
      <div className="row">
        <Avatar id={p.avatar} />
        <b>{p.name}</b>
        {p.id}
      </div>
      {!!recent.length && (
        <div className="row">
          Recent{" "}
          {recent.map((a) => (
            <button title={a} key={a} onClick={() => openApp(a)}>
              <Icon app={a} />
            </button>
          ))}
        </div>
      )}
      {online && (
        <div className="row">
          {["My Career", "Achievements", "My Wallet", "OfficeMart"].map((n) => (
            <button key={n} onClick={() => openCareer(n)}>
              {n}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-1">
        {apps.map((a) => (
          <button key={a} onClick={() => openApp(a)}>
            <Icon app={a} />
            {a}
          </button>
        ))}
      </div>
      <button className={step === 9 ? "target" : ""} onClick={() => save(true)}>
        Save Game
      </button>
      <button onClick={() => show("How to Play")}>How to Play</button>
      <button onClick={() => ask("Save and return to main menu?", home)}>
        Return to Main Menu
      </button>
      <button
        className="gold"
        onClick={() =>
          ask("End this workday now?", () =>
            online
              ? remote.end()
              : editGame((g) => {
                  g.minute = 1020;
                }),
          )
        }
      >
        End Workday
      </button>
    </div>
  );
}

function Shortcuts({
  selected,
  select,
  context,
}: {
  selected: string;
  select: (a: string) => void;
  context: (p: Point, a: AppId) => void;
}) {
  const pos = useGame((g) => g.positions),
    mail = useGame(
      (g) => g.emails.filter((m) => !m.read && m.folder === "Inbox").length,
    ),
    chat = useGame((g) => g.messages.filter((m) => !m.read).length),
    step = useGame((g) => g.step);
  const a = area(),
    rows = Math.max(1, Math.floor(a.height / 85)),
    width = Math.min(100, Math.floor(a.width / Math.ceil(12 / rows))),
    height = Math.min(96, Math.floor(a.height / rows));
  const cells = Array.from(
    { length: Math.floor(a.width / width) * rows },
    (_, i) => ({ x: Math.floor(i / rows) * width, y: (i % rows) * height }),
  );
  const used: Point[] = [];
  return apps.map((app, i) => {
    const p =
      cells.find(
        (c) => c.x === pos[app]?.x && c.y === pos[app]?.y && !used.includes(c),
      ) ?? cells.find((c) => !used.includes(c))!;
    used.push(p);
    const count = i === 0 ? mail : i === 1 ? chat : 0;
    return (
      <Rnd
        key={app}
        disableDragging={matchMedia("(pointer:coarse)").matches}
        position={p}
        size={{ width, height }}
        bounds="parent"
        enableResizing={false}
        onDragStop={(_, d) => {
          const dest = cells.find(
            (c) =>
              c.x === Math.round(d.x / width) * width &&
              c.y === Math.round(d.y / height) * height,
          );
          if (dest && !used.includes(dest))
            editGame((g) => {
              g.positions = Object.fromEntries(
                apps.map((v, j) => [v, j === i ? dest : used[j]]),
              );
            });
        }}
      >
        <button
          className={
            "shortcut " +
            (selected === app ? "selected " : "") +
            ([0, -1, 2, -1, 3, -1, 1, -1, 2][step] === i ? "target" : "")
          }
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            context({ x: e.clientX, y: e.clientY }, app);
          }}
          onClick={(e) => {
            select(app);
            if (e.detail === 0 || matchMedia("(pointer:coarse)").matches)
              openApp(app);
          }}
          onDoubleClick={() => openApp(app)}
        >
          <Icon app={app} size={44} />
          {app}
          {count > 0 && <em>{count}</em>}
        </button>
      </Rnd>
    );
  });
}
export default function Desktop() {
  const [popup, set] = useState(""),
    [point, move] = useState<Point>({ x: 0, y: 0 }),
    [selected, select] = useState(""),
    [refresh, rerender] = useState(0);
  const equipped = useSim((s) => s.data?.career?.profile.Equipped);
  const notes = useGame((g) => g.notes),
    wall = useStore((s) => s.settings.wallpaper),
    phase = useGame((g) =>
      g.minute < 720 ? 0 : g.minute < 900 ? 1 : g.minute < 1020 ? 2 : 3,
    );
  useEffect(() => {
    const resize = () => rerender((n) => n + 1);
    window.addEventListener("resize", resize);
    resize();
    return () => window.removeEventListener("resize", resize);
  }, []);
  function menu(p: Point, app = "") {
    move(p);
    select(app);
    set("context");
  }
  return (
    <main
      className="desktop"
      data-theme={equipped?.Theme}
      data-wall={equipped?.Wallpaper}
      data-cursor={equipped?.Cursor}
      onPointerDown={() => set("")}
      onKeyDown={(e) => {
        if (e.key === "Escape") set("");
      }}
    >
      <div className={"wall phase" + phase + " " + wall}>
        <i className="cloud" />
        {wall === "Jakarta" && <i className="car" />}
      </div>
      <HUD />
      <Center />
      <CareerWindow />
      <div
        id="work"
        onContextMenu={(e) => {
          if (e.target === e.currentTarget) {
            e.preventDefault();
            menu({ x: e.clientX, y: e.clientY });
          }
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) select("");
        }}
      >
        <Shortcuts
          key={refresh}
          selected={selected}
          select={select}
          context={menu}
        />
        {notes
          .filter((n) => n.pinned)
          .map((n) => (
            <Rnd
              key={n.id}
              bounds="parent"
              enableResizing={false}
              size={{ width: 222, height: 172 }}
              position={{
                x: Math.max(0, Math.min(area().width - 242, n.x)),
                y: Math.max(0, Math.min(area().height - 172, n.y)),
              }}
              onDragStop={(_, d) =>
                editGame((g) => {
                  Object.assign(
                    g.notes.find((v) => v.id === n.id)!,
                    { x: d.x, y: d.y },
                  );
                })
              }
            >
              <div
                className="paper"
                style={{ background: n.color }}
                onDoubleClick={() => openApp("Notes", n.id)}
              >
                <button
                  title="Edit note"
                  onClick={() => openApp("Notes", n.id)}
                >
                  ✎
                </button>
                {n.body.split("\n").map((l, i) => (
                  <div
                    key={i}
                    className={n.done.includes(i) ? "line-through" : ""}
                  >
                    {l}
                  </div>
                ))}
              </div>
            </Rnd>
          ))}
        <WindowManager />
      </div>
      <Taskbar popup={popup} set={set} />
      <div onPointerDown={(e) => e.stopPropagation()} onClick={() => set("")}>
        {popup === "start" && <StartMenu />}
        {popup === "context" && (
          <div
            className="popup stack fixed"
            style={{
              left: Math.min(point.x, innerWidth - 190),
              top: Math.max(0, Math.min(point.y, innerHeight - 300)),
            }}
          >
            {selected && (
              <button onClick={() => openApp(selected as AppId)}>
                Open {selected}
              </button>
            )}
            <button onClick={() => rerender((n) => n + 1)}>Refresh</button>
            <button
              onClick={() =>
                editGame((g) => {
                  g.positions = {};
                })
              }
            >
              Arrange icons
            </button>
            <button onClick={() => openApp("Settings", 0)}>
              Change wallpaper
            </button>
            <button onClick={newNote}>New note</button>
            <button onClick={() => openApp("Settings")}>Settings</button>
          </div>
        )}
      </div>
      <Notifications history={popup === "alerts"} close={() => set("")} />
      <Tutorial />
    </main>
  );
}

import { Center, EventKey } from "../features/Simulation";
