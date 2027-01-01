import { CloudDialogs } from "./api/Account";
import { morningMessages } from "./game/choices";
import { online } from "./api/client";
import { remote } from "./api/ports";
import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { Menu, Boot } from "./features/Menu";
import Desktop from "./components/Desktop";
import { Dialog } from "./components/ui";
import Settings from "./features/Settings";
import {
  edit,
  editGame,
  useGame,
  useStore,
  get,
  beep,
  show,
  save,
  tick,
  home,
  ask,
} from "./game/store";
import { budget, rp, dateLabel } from "./game/data";
import { useSim } from "./api/simulation";
import { OfficeShell } from "./world/Office";
import { CareerPanel } from "./features/Career";
function Summary() {
  const career = useSim((s) => s.data?.career),
    limit = career ? career.limit : 30;
  const g = useGame((g) => g);
  if (g.minute < 1020) return null;
  return (
    <Dialog title={"Workday " + g.day + " · " + dateLabel(g.day)}>
      <div className="stack">
        <h2>
          {g.day === limit
            ? "Karier selesai. Terima kasih!"
            : "Waktunya pulang!"}
        </h2>
        <p>
          Emails read · {g.stats.read}
          <br />
          Messages sent · {g.stats.sent}
          <br />
          Requests reviewed · {g.stats.reviewed.length}
          <br />
          Energy · {g.player.energy}
          <br />
          Remaining · {rp(budget(g.requests))}
          <br />
          Pending tasks ·{" "}
          {g.requests.filter((r) => r.status !== "Completed").length}
          {!career &&
            g.teamDecisions
              ?.filter((d) => d.day === g.day)
              .map((d) => (
                <span key={d.topic}>
                  <br />
                  Koordinasi {d.topic} · reputasi {d.score > 0 ? "+" : ""}
                  {d.score}
                </span>
              ))}
        </p>
        {career && <CareerPanel data={career} summary />}
        {(!limit || g.day < limit) && (
          <button
            className="gold"
            onClick={() => {
              if (online) return remote.next();
              editGame((g) => {
                g.day++;
                g.minute = 480;
                morningMessages(g);
                g.stats = { sent: 0, read: 0, reviewed: [] };
                g.player.energy = 100;
              });
              save();
            }}
          >
            Start next working day
          </button>
        )}
        <button onClick={home}>Return to Main Menu</button>
      </div>
    </Dialog>
  );
}
function Modals() {
  const m = useStore((s) => s.modal),
    confirm = useStore((s) => s.confirm),
    error = useStore((s) => s.error);
  const close = () => show(""),
    cancel = () =>
      edit((s) => {
        s.confirm = undefined;
      });
  return (
    <>
      {m && m !== "New Game" && (
        <Dialog title={m} close={close}>
          {m === "Settings" ? (
            <Settings />
          ) : m === "How to Play" ? (
            <div className="stack">
              <h2>First day in Procurement</h2>
              <p>
                Double-click an app or tap it on touchscreens. Read Budi’s
                email, compare three suppliers and check Approval Center in
                ProcureERP.
              </p>
              <p>
                Use the yellow status buttons to move requests forward. Approval
                commits funds. Completion records payment.
              </p>
              <p>
                Work runs from 08:00 to 17:00. One second equals one minute at
                1×. Use the ProcurementOS menu to end early.
              </p>
              <p>Ctrl + S saves · F1 opens help · Esc dismisses dialogs.</p>
            </div>
          ) : m === "Credits" ? (
            <>
              <h2>PO Pending · v0.6.0</h2>Original artwork created for PO
              Pending with OpenAI image generation. Icons by Lucide and custom
              SVG artwork. Pixelify Sans, VT323 and IBM Plex Sans.
            </>
          ) : (
            <div className="stack">
              <button onClick={close}>Resume</button>
              <button
                onClick={() => {
                  save(true);
                  close();
                }}
              >
                Save Game
              </button>
              <button
                onClick={() => ask("Save and return to main menu?", home)}
              >
                Return to Main Menu
              </button>
            </div>
          )}
        </Dialog>
      )}
      {confirm && (
        <Dialog title="Confirm" close={cancel}>
          <div className="stack">
            {confirm.message}
            <div className="row">
              <button onClick={cancel}>Cancel</button>
              <button
                className="gold"
                onClick={() => {
                  cancel();
                  confirm.action();
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </Dialog>
      )}
      {error && (
        <Dialog
          title="Notice"
          close={() =>
            edit((s) => {
              s.error = "";
            })
          }
        >
          {error}
        </Dialog>
      )}
    </>
  );
}
export default function App() {
  const screen = useStore((s) => s.screen),
    settings = useStore((s) => s.settings);
  useEffect(() => {
    document.documentElement.style.fontSize = settings.text + "px";
    document.documentElement.style.setProperty(
      "--unit",
      settings.scale / 100 + "rem",
    );
    document.documentElement.classList.toggle("reduced", settings.reduced);
  }, [settings]);
  useEffect(() => {
    const timer = setInterval(tick, 1000),
      auto = setInterval(() => savePlay(), 30000);
    function savePlay() {
      if (get().screen === "desktop") save();
    }
    function key(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "F1") {
        e.preventDefault();
        show("How to Play");
      }
      if (
        get().screen === "desktop" &&
        e.ctrlKey &&
        e.key.toLowerCase() === "s"
      ) {
        e.preventDefault();
        save(true);
      }
    }
    function click(e: MouseEvent) {
      if ((e.target as HTMLElement).closest("button")) beep();
    }
    window.addEventListener("keydown", key);
    window.addEventListener("click", click);
    window.addEventListener("pagehide", savePlay);
    document.addEventListener("visibilitychange", savePlay);
    return () => {
      clearInterval(timer);
      clearInterval(auto);
      window.removeEventListener("keydown", key);
      window.removeEventListener("click", click);
      window.removeEventListener("pagehide", savePlay);
      document.removeEventListener("visibilitychange", savePlay);
    };
  }, []);
  return (
    <MotionConfig reducedMotion={settings.reduced ? "always" : "never"}>
      {screen === "menu" ? (
        <Menu />
      ) : screen === "boot" ? (
        <Boot />
      ) : (
        <>
          <OfficeShell>
            <Desktop />
          </OfficeShell>
          <Summary />
        </>
      )}
      {online && <CloudDialogs />}
      <Modals />
    </MotionConfig>
  );
}
