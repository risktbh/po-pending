import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { useGame, useStore, edit, openApp } from "../game/store";
import type { Notification } from "../game/model";
function dismiss(id: string) {
  edit((s) => {
    s.toasts = s.toasts.filter((i) => i !== id);
  });
}
function Toast({
  n,
  history,
  close,
}: {
  n: Notification;
  history: boolean;
  close: () => void;
}) {
  useEffect(() => {
    if (!history) {
      const t = setTimeout(() => dismiss(n.id), 4800);
      return () => clearTimeout(t);
    }
  }, [n.id, history]);
  return (
    <motion.div
      initial={{ opacity: 0, x: 50 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0 }}
      className="flex"
    >
      <button
        className={"grow text-left " + (n.read ? "dim" : "")}
        onClick={() => {
          edit((s) => {
            s.game!.alerts.find((v) => v.id === n.id)!.read = true;
          });
          dismiss(n.id);
          openApp(n.app);
          close();
        }}
      >
        {n.time} · {n.type} — {n.body}
      </button>
      {!history && (
        <button aria-label="Dismiss" onClick={() => dismiss(n.id)}>
          <X />
        </button>
      )}
    </motion.div>
  );
}
export function Notifications({
  history,
  close,
}: {
  history: boolean;
  close: () => void;
}) {
  const alerts = useGame((g) => g.alerts),
    ids = useStore((s) => s.toasts),
    dnd = useStore((s) => s.settings.dnd);
  if (!history && (dnd || !ids.length)) return null;
  return (
    <aside
      onPointerDown={(e) => e.stopPropagation()}
      className={"notices stack " + (history ? "popup" : "")}
      aria-live="polite"
    >
      {history && (
        <div className="row">
          <b>Notifications</b>
          <button
            onClick={() =>
              edit((s) => {
                s.settings.dnd = !dnd;
                s.toasts = [];
              })
            }
          >
            DND {dnd ? "on" : "off"}
          </button>
          <button
            onClick={() =>
              edit((s) => {
                s.game!.alerts = [];
                s.toasts = [];
              })
            }
          >
            Clear all
          </button>
        </div>
      )}
      <AnimatePresence>
        {alerts
          .filter((n) => history || ids.includes(n.id))
          .map((n) => (
            <Toast key={n.id} n={n} history={history} close={close} />
          ))}
      </AnimatePresence>
    </aside>
  );
}
