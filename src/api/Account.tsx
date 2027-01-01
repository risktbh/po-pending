import { profileLink } from "../game/profile";
import { useState } from "react";
import { UserRound, Wifi, WifiOff } from "lucide-react";
import { Avatar, Dialog } from "../components/ui";
import { show, ask } from "../game/store";
import { clock } from "../game/data";
import { http, type Slot } from "./client";
import { bootstrap } from "./resources";
import type { Simulation } from "./simulation";
import {
  authenticate,
  useCloud,
  setCloud,
  reconnect,
  resume,
  manage,
  logout,
  migrate,
  dismissImport,
} from "./sync";
function panel(panel: string) {
  setCloud({ panel, error: "" });
}
export function Network() {
  const status = useCloud((s) => s.state);
  return (
    <button
      title={status + " · Company network"}
      aria-label={status}
      onClick={() => (status === "Save failed" ? reconnect() : show("Paused"))}
    >
      {status === "Save failed" ? <WifiOff /> : <Wifi />}
      <span>{status}</span>
    </button>
  );
}
export function Account() {
  const user = useCloud((s) => s.user);
  return (
    <button
      title={user?.username ?? "Account"}
      aria-label="Account and save slots"
      onClick={() => panel(user ? "Saves" : "Play")}
    >
      <UserRound />
    </button>
  );
}
type BetaStats = {
  scores: { band: number; players: number }[];
  badges: number;
  admin?: { accounts: number; saves: number; errors: number };
};
function BetaBoard() {
  const [stats, setStats] = useState<BetaStats>();
  const [status, report] = useState("");
  async function load() {
    report("Loading…");
    try {
      const { data } = await http.get<{ data: BetaStats }>("beta");
      setStats(data.data);
      report("");
    } catch {
      report("Leaderboard unavailable. Try again.");
    }
  }
  return (
    <details onToggle={(e) => { if (e.currentTarget.open) void load(); }}>
      <summary>Public Beta · Leaderboard & achievements</summary>
      <div className="stack">
        {status && <span role="status">{status}</span>}
        {stats && <>
          <b>Your achievements across saves · {stats.badges}</b>
          <small>Top XP groups · Best non-imported career per account</small>
          {!stats.scores.length && <span>No scores yet.</span>}
          {stats.scores.map(({band, players}, i) => (
            <div className="row" key={band}>
              <b>#{i+1}</b> {band}–{band+99} XP · {players} {players === 1 ? "player" : "players"}
            </div>
          ))}
          {stats.admin && <div>
            <b>Admin · Server status</b>
            <p>{stats.admin.accounts} accounts · {stats.admin.saves} saves · {stats.admin.errors} server errors since startup</p>
          </div>}
        </>}
        <button onClick={load} disabled={status === "Loading…"}>Refresh stats</button>
      </div>
    </details>
  );
}
function SlotRow({ slot, num }: { slot?: Slot; num: number }) {
  const [name, set] = useState(slot?.save_name ?? "");
  const [details, display] = useState<{
    name: string;
    avatar: number;
    info: string;
  } | null>(null);
  const [status, report] = useState("");
  async function inspect() {
    if (!slot) return;
    report("Loading…");
    try {
      const [boot, res] = await Promise.all([
        bootstrap(slot.id),
        http.get("saves/" + slot.id + "/simulation"),
      ]);
      const { office, career } = res.data.data as Simulation;
      display({
        name: boot.player.name,
        avatar: boot.player.avatar_id,
        info: [
          career.title,
          "Lv " + boot.player.level,
          "KPI " + Math.round(career.score.Total),
          office.state.Enabled
            ? "Floor " + office.state.Floor
            : "ProcurementOS",
        ].join(" · "),
      });
      report("");
    } catch {
      report("Unable to load details. Try again.");
    }
  }
  return (
    <div className="stack slot">
      <b>
        Slot {num}{" "}
        {slot &&
          " · Day " + slot.current_day + " · " + clock(slot.current_minute)}
      </b>
      {slot ? (
        <div className="row">
          <small>
            {slot.campaign} · {slot.difficulty}{" "}
            {slot.last_saved_at &&
              " · " + new Date(slot.last_saved_at).toLocaleString()}
          </small>
          <button
            disabled={status === "Loading…"}
            onClick={() => (details ? display(null) : void inspect())}
          >
            {details ? "Hide details" : "View details"}
          </button>
          {status && <span role="status">{status}</span>}
          {details && (
            <div className="row">
              <Avatar id={details.avatar} />
              {details.name} · {details.info}
              <a
                className="underline"
                download="po-profile.json"
                href={profileLink(
                  details.name,
                  details.avatar,
                  slot.difficulty,
                )}
              >
                Export profile
              </a>
            </div>
          )}
          <input
            aria-label={"Save name " + num}
            maxLength={32}
            value={name}
            onChange={(e) => set(e.target.value)}
          />
          <button onClick={() => resume(slot.id)} className="gold">
            Load
          </button>
          <button
            disabled={!name.trim() || slot.save_name === name}
            onClick={() => manage(slot, name.trim())}
          >
            Rename
          </button>
          <button
            onClick={() =>
              ask("Delete " + slot.save_name + " permanently?", () =>
                manage(slot),
              )
            }
          >
            Delete
          </button>
        </div>
      ) : (
        <button
          onClick={() => {
            setCloud({ slot: num, panel: "" });
            show("New Game");
          }}
        >
          New Game
        </button>
      )}
    </div>
  );
}
export function CloudDialogs() {
  const { panel: mode, user, slots, busy, error } = useCloud();
  const [name, set] = useState(""),
    [email, address] = useState(""),
    [password, pass] = useState("");
  const close = () => panel("");
  const login = mode === "Login";
  return (
    <>
      {mode && (
        <Dialog
          title={mode === "Play" ? "Company network" : mode}
          close={close}
        >
          <div className="stack">
            {mode === "Play" ? (
              <>
                <button
                  className="gold"
                  onClick={() => authenticate("guest", undefined, true)}
                >
                  Play as Guest
                </button>
                <button onClick={() => panel("Login")}>Login</button>
                <button onClick={() => panel("Register")}>Register</button>
                <small>
                  Guest saves rely on this browser’s session cookie. Register to
                  keep access across devices.
                </small>
              </>
            ) : mode === "Import" ? (
              <>
                <p>
                  Data permainan lokal ditemukan. Apakah kamu ingin memindahkan
                  progres permainan ke akun ini?
                </p>
                <p>
                  Profil, preferensi, catatan, tutorial dan status baca email
                  awal dapat dipindahkan. Hari, transaksi, anggaran, chat dan
                  statistik dimulai kembali. Data lokal tetap tersimpan.
                </p>
                <button className="gold" onClick={migrate}>
                  Import Progress
                </button>
                <button onClick={() => dismissImport(true)}>Start Fresh</button>
                <button onClick={() => dismissImport(false)}>
                  Decide Later
                </button>
              </>
            ) : mode === "Saves" ? (
              <>
                <div className="row">
                  <b>{user?.is_guest ? "Guest" : user?.username}</b>
                  {user?.is_guest && (
                    <button className="green" onClick={() => panel("Upgrade")}>
                      Upgrade account
                    </button>
                  )}
                  <button
                    onClick={() =>
                      ask(
                        user?.is_guest
                          ? "Logging out loses access to this guest. Upgrade first to keep your saves."
                          : "Log out?",
                        logout,
                      )
                    }
                  >
                    Logout
                  </button>
                </div>
                {import.meta.env.VITE_PUBLIC_BETA === "true" && <BetaBoard />}
                {[1, 2, 3].map((num) => {
                  const slot = slots.find((v) => v.slot_number === num);
                  return (
                    <SlotRow key={slot?.id ?? num} num={num} slot={slot} />
                  );
                })}
              </>
            ) : (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  authenticate(mode.toLowerCase(), {
                    username: login ? undefined : name,
                    email,
                    password,
                  });
                  pass("");
                }}
              >
                {!login && (
                  <label>
                    Username
                    <input
                      required
                      minLength={3}
                      maxLength={32}
                      pattern="[A-Za-z0-9]+"
                      value={name}
                      onChange={(e) => set(e.target.value)}
                    />
                  </label>
                )}
                <label>
                  Email
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => address(e.target.value)}
                  />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    autoComplete={login ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => pass(e.target.value)}
                  />
                </label>
                <button className="gold">{mode}</button>
              </form>
            )}
          </div>
        </Dialog>
      )}
      {busy && (
        <Dialog title="ProcurementOS">
          <progress /> {busy}
        </Dialog>
      )}
      {error && (
        <Dialog title="Company network" close={() => setCloud({ error: "" })}>
          <div className="stack">
            {error}
            <div className="row">
              {!error.includes("another tab") && (
                <button onClick={reconnect}>Retry</button>
              )}
              <button onClick={() => location.reload()}>
                Reload server copy
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
