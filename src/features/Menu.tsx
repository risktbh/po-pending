import { readProfile } from "../game/profile";
import { officeMode } from "../world/bridge";
import { online } from "../api/client";
import { Account } from "../api/Account";
import { useCloud, continueLatest, begin } from "../api/sync";
import { useEffect, useState } from "react";
import {
  Play,
  FolderOpen,
  Settings,
  BookOpen,
  Users,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  ChevronRight,
} from "lucide-react";
import { Avatar, Dialog } from "../components/ui";
import {
  useStore,
  edit,
  start,
  show,
  ask,
  toggleSound,
  fullscreen,
} from "../game/store";
import { company, role, rp } from "../game/data";
const choices = ["Relaxed", "Normal", "Challenging"];
function Register() {
  const [profileError, warn] = useState("");
  const [name, set] = useState(""),
    [avatar, pick] = useState(0),
    [campaign, mode] = useState("standard"),
    [world, explore] = useState(false),
    [intern, trainee] = useState(false),
    [difficulty, choose] = useState("Normal"),
    [id] = useState(() => "SKN-" + String(Date.now()).slice(-6));
  const close = () => show("");
  function submit() {
    officeMode(world);
    const create = () =>
      start({
        name: name.trim(),
        avatar,
        id,
        difficulty,
        campaign,
        intern,
        level: 1,
        energy: 100,
        xp: 0,
        reputation: 50,
        integrity: 100,
      });
    if (!online && useStore.getState().game)
      ask("Replace your saved career?", create);
    else create();
  }
  return (
    <Dialog title="Employee Registration" close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="row">
          <Avatar id={avatar} size={84} />
          <div>
            <h2>{company}</h2>
            {id} · Procurement
            <br />
            {intern ? "Procurement Intern" : role} ·{" "}
            {rp(intern ? 3000000 : 5500000)}/month
          </div>
        </div>
        <label>
          Employee name{" "}
          <input
            autoFocus
            required
            maxLength={24}
            value={name}
            onChange={(e) => set(e.target.value)}
            placeholder="Your name"
          />
        </label>
        <div className="row">
          {Array.from({ length: 8 }, (_, i) => (
            <button
              type="button"
              key={i}
              aria-label={"Avatar " + (i + 1)}
              className={avatar === i ? "gold" : ""}
              onClick={() => pick(i)}
            >
              <Avatar id={i} size={34} />
            </button>
          ))}
        </div>
        {online && (
          <div className="row">
            <label>
              Career{" "}
              <select
                aria-label="Career mode"
                value={campaign}
                onChange={(e) => mode(e.target.value)}
              >
                <option value="quick">Quick career · 5 days</option>
                <option value="standard">Standard · 120 days</option>
                <option value="endless">Endless</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={intern}
                onChange={(e) => trainee(e.target.checked)}
              />{" "}
              Start as Intern
            </label>
          </div>
        )}
        {online && (
          <label>
            <input
              type="checkbox"
              checked={world}
              onChange={(e) => explore(e.target.checked)}
            />
            Jelajahi kantor · Phaser
          </label>
        )}
        <details>
          <summary>Import profile · name, avatar and difficulty only</summary>
          <input
            type="file"
            accept=".json"
            aria-label="Import profile"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = "";
              try {
                if (file.size > 4096) throw Error();
                const prefs = readProfile(await file.text());
                set(prefs.name);
                pick(prefs.avatar);
                choose(prefs.difficulty);
                warn("");
              } catch {
                warn(
                  "Invalid profile. Choose a PO Pending profile file under 4 KB.",
                );
              }
            }}
          />
          {profileError && <p role="alert">{profileError}</p>}
        </details>
        <b>Difficulty · Energy used per request reviewed</b>
        <div className="row">
          {choices.map((v, i) => (
            <button
              key={v}
              type="button"
              className={v === difficulty ? "green" : ""}
              onClick={() => choose(v)}
            >
              {v} (−{[1, 3, 5][i]})
            </button>
          ))}
        </div>
        <p>Senin · 08:00 · Budget {rp(150000000)}</p>
        <div className="row justify-between">
          <button type="button" onClick={close}>
            Back
          </button>
          <button disabled={!name.trim()} className="gold">
            Start Working <ChevronRight />
          </button>
        </div>
      </form>
    </Dialog>
  );
}
const lines = [
  "Starting ProcurementOS…",
  "Loading employee profile…",
  "Connecting to company network…",
  "Synchronizing purchase requests…",
  "Checking pending approvals…",
  "Manager availability: Unknown.",
  "Welcome to your first day!",
];
export function Boot() {
  const [n, set] = useState(1);
  useEffect(() => {
    const timer = setTimeout(
      () => (n > lines.length ? enter() : set(n + 1)),
      370,
    );
    return () => clearTimeout(timer);
  }, [n]);
  return (
    <div className="boot">
      <h1>ProcurementOS</h1>
      {lines.slice(0, n).map((l) => (
        <div key={l}>› {l}</div>
      ))}
      <button onClick={enter}>Skip</button>
    </div>
  );
}
function enter() {
  edit((s) => {
    s.screen = "desktop";
    s.modal = "";
  });
}
export function Menu() {
  const local = useStore((s) => !!s.game),
    cloud = useCloud((s) => s.slots.length),
    saved = online ? cloud > 0 : local,
    sound = useStore((s) => s.settings.sound),
    modal = useStore((s) => s.modal);
  const [full, set] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const fn = () => set(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", fn);
    return () => document.removeEventListener("fullscreenchange", fn);
  }, []);
  const labels = ["New Game", "Continue", "Settings", "How to Play", "Credits"];
  return (
    <main className="menu">
      <div className="office">
        <i className="steam" />
        <i className="cloud" />
      </div>
      <div className="menuTools">
        {online && <Account />}
        <button
          aria-label="Toggle sound"
          aria-pressed={sound}
          onClick={toggleSound}
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button aria-label="Toggle fullscreen" onClick={fullscreen}>
          {full ? <Minimize /> : <Maximize />}
        </button>
      </div>
      <div className="front">
        <h1>
          PO <span>PENDING</span>
        </h1>
        <p>
          Everyone wants it today.
          <br />
          Nobody approved it yesterday.
        </p>
        <div className="choices">
          {[Play, FolderOpen, Settings, BookOpen, Users].map((I, i) => (
            <button
              key={i}
              disabled={i === 1 && !saved}
              className={!i ? "gold" : ""}
              onClick={() =>
                i === 1
                  ? online
                    ? continueLatest()
                    : enter()
                  : !i && online
                    ? begin()
                    : show(labels[i])
              }
            >
              <I fill={!i ? "currentColor" : "none"} />
              {labels[i]}
              <ChevronRight />
            </button>
          ))}
        </div>
      </div>
      <small>v0.6.0{!online && " · Offline demo"}</small>
      {modal === "New Game" && <Register />}
    </main>
  );
}
