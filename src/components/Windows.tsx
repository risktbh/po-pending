import { Rnd } from "react-rnd";
import { Minus, Square, Copy, X } from "lucide-react";
import { Suspense, lazy } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "./ui";
import { editGame, useGame, area } from "../game/store";
import { fit, focus, maximize, minimize } from "../game/windows";
import type { DesktopWindow } from "../game/model";
const Mail = lazy(() => import("../features/Mail")),
  Chat = lazy(() => import("../features/Chat")),
  ERP = lazy(() => import("../features/ERP")),
  Hub = lazy(() => import("../features/Hub")),
  Calendar = lazy(() => import("../features/Calendar")),
  Calculator = lazy(() => import("../features/Calculator")),
  Utilities = lazy(() => import("../features/Utilities")),
  Reports = lazy(() => import("../features/Reports"));
const content = {
  MailBox: Mail,
  OfficeChat: Chat,
  ProcureERP: ERP,
  SupplierHub: Hub,
  Calendar,
  Calculator,
  Analytics: Reports,
  Finance: Reports,
  Notes: Utilities,
  Settings: Utilities,
  "My Files": Utilities,
  "Recycle Bin": Utilities,
};
function Frame({ w }: { w: DesktopWindow }) {
  const id = w.appId,
    App = content[id],
    a = area(),
    mobile = a.width < 700,
    max = w.isMaximized || mobile;
  const b = max ? { position: { x: 0, y: 0 }, size: a } : fit(w, a);
  function toggle() {
    editGame((g) =>
      maximize(
        g.windows.find((v) => v.id === id)!,
        area(),
      ),
    );
  }
  function activate() {
    if (!w.isActive) editGame((g) => focus(g.windows, id));
  }
  return (
    <Rnd
      {...b}
      bounds="parent"
      className="frame"
      minWidth={Math.min(a.width, w.minimumSize.width)}
      minHeight={Math.min(a.height, w.minimumSize.height)}
      style={{
        zIndex: w.zIndex,
        pointerEvents: w.isMinimized ? "none" : "auto",
      }}
      disableDragging={max}
      enableResizing={!max && !w.isMinimized}
      dragHandleClassName="handle"
      cancel="button"
      onDragStop={(_, p) =>
        editGame((g) => {
          g.windows.find((v) => v.id === id)!.position = { x: p.x, y: p.y };
        })
      }
      onResizeStop={(_, __, el, ___, position) =>
        editGame((g) => {
          Object.assign(
            g.windows.find((v) => v.id === id)!,
            fit(
              {
                size: { width: el.offsetWidth, height: el.offsetHeight },
                position,
              },
              area(),
            ),
          );
        })
      }
    >
      <motion.article
        inert={w.isMinimized || (mobile && !w.isActive)}
        onPointerDownCapture={activate}
        onFocusCapture={activate}
        className={"panel " + (w.isActive ? "active" : "")}
        initial={{ opacity: 0, scale: 0.93 }}
        animate={
          w.isMinimized
            ? { opacity: 0, scale: 0.7, y: 65 }
            : { opacity: 1, scale: 1, y: 0 }
        }
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ duration: 0.14 }}
      >
        <header className="handle" onDoubleClick={() => !mobile && toggle()}>
          <Icon app={id} />
          <span className="grow">{id}</span>
          <button
            aria-label={"Minimize " + id}
            onClick={() => editGame((g) => minimize(g.windows, id))}
          >
            <Minus />
          </button>
          {!mobile && (
            <button aria-label={max ? "Restore" : "Maximize"} onClick={toggle}>
              {max ? <Copy /> : <Square />}
            </button>
          )}
          <button
            aria-label={"Close " + id}
            onClick={() =>
              editGame((g) => {
                g.windows = g.windows.filter((v) => v.id !== id);
                focus(g.windows);
              })
            }
          >
            <X />
          </button>
        </header>
        <section className="content">
          <Suspense fallback="Opening…">
            <App app={id} />
          </Suspense>
        </section>
      </motion.article>
    </Rnd>
  );
}
export function WindowManager() {
  const windows = useGame((g) => g.windows);
  return (
    <AnimatePresence>
      {windows.map((w) => (
        <Frame w={w} key={w.id} />
      ))}
    </AnimatePresence>
  );
}
