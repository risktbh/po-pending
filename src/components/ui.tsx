import { useRef, useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { apps, type AppId } from "../game/model";
const colors = [
  "#fca478",
  "#89e1b0",
  "#85bfef",
  "#c4a5f0",
  "#ff9085",
  "#88dacf",
  "#9bd483",
  "#a3b6d5",
  "#ffd568",
  "#ffe487",
  "#a8c6db",
  "#dbebe6",
];
const art = [
  "M2 5h20v14H2z M2 6l10 8L22 6 M2 19l7-7 M22 19l-7-7",
  "M2 3h20v14H11l-5 5v-5H2z M6 9h2v2H6z M11 9h2v2h-2z M16 9h2v2h-2z",
  "M5 4h14v18H5z M9 2h6v4H9z M8 11l3 3 5-5 M8 18h8",
  "M2 9l3-6h14l3 6v3H2z M4 12v9h16v-9 M9 21v-6h6v6 M9 4l-1 7 M15 4l1 7",
  "M3 5h18v16H3z M3 10h18 M7 2v5 M17 2v5 M7 14h3 M13 14h3 M7 17h3",
  "M3 21V12h5v9z M10 21V7h5v14z M17 21V3h5v18z",
  "M2 5h19v14H2z M10 9h4v6h-4z M5 11v2 M18 11v2 M5 22h17V8",
  "M5 2h14v20H5z M8 5h8v4H8z M8 13h2 M11 13h2 M14 13h2 M8 17h2 M11 17h2 M14 17h2",
  "M2 4h8l2 3h9v13H2z M2 20l2-10h19l-2 10z",
  "M3 3h18v12l-6 6H3z M15 21v-6h6 M7 8h10 M7 12h6",
  "M9 2h6v3l3 1 2-1 2 4-3 2v3l3 2-3 4-3-2-2 1v3H9v-3l-2-1-3 2-2-4 3-2v-3L2 9l2-4 3 1 2-1z M10 10h4v4h-4z",
  "M5 7h14l-2 15H7z M3 4h18v3H3z M9 4V2h6v2 M10 10v8 M14 10v8",
];
export function Icon({ app, size = 24 }: { app: AppId; size?: number }) {
  const i = apps.indexOf(app);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      aria-hidden
    >
      <path
        d={art[i]}
        stroke="#32273b"
        strokeWidth="1.6"
        fill={colors[i]}
        fillRule="evenodd"
      />
      <path d="M6 8V6h3" stroke="#fff9" strokeWidth="2" fill="none" />
    </svg>
  );
}
export function Avatar({ id, size = 40 }: { id: number; size?: number }) {
  const hair = [
    "#32283c",
    "#543034",
    "#212433",
    "#ae6275",
    "#613933",
    "#343042",
    "#75462d",
    "#322438",
  ][id % 8];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      shapeRendering="crispEdges"
      aria-label={"Portrait " + (id + 1)}
    >
      <path fill={colors[id % 12]} d="M0 0h20v20H0z" />
      <path
        fill={hair}
        d={"M3 15V5h2V3h2V2h7v1h2v2h1v" + (id % 2 ? 12 : 7) + "H3z"}
      />
      {id % 4 === 1 && <path fill={hair} d="M12 0h4v1h1v4h-5z" />}
      <path fill="#352739" d="M2 20v-3h3v-2h10v1h2v1h1v3z" />
      <path fill={colors[(id + 4) % 12]} d="M3 20v-2h3v-2h8v1h2v1h1v2z" />
      <path
        fill={["#e5a06f", "#ffd1a1", "#c98058"][id % 3]}
        d="M5 8h10v2h1v2h-1v2h-2v1h-2v2H9v-2H7v-1H5v-2H4v-2h1z"
      />
      <path
        fill={hair}
        d={id % 2 ? "M5 7h9v2h-2V8H8v1H6v2H5z" : "M5 7h10v2h-3V8H9v1H5z"}
      />
      <path fill="#312437" d="M7 10h1v2H7z M12 10h1v2h-1z M9 13h2v1H9z" />
      {id % 4 === 0 && (
        <path
          stroke="#342538"
          strokeWidth=".7"
          fill="none"
          d="M5 9h4v3H5z M11 9h4v3h-4z M9 10h2"
        />
      )}
      {id % 8 === 5 && (
        <path fill={hair} d="M5 5h2V4h5v1h-2v2H8v1H5z M3 6H2V4h3z" />
      )}
      {id % 8 === 6 && <path fill={hair} d="M8 12h4v1H8z" />}
      <path fill="#fff" d="M7 16l3 2-2 1z M13 16l-3 2 2 1z" />
    </svg>
  );
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close?.();
      }}
      aria-label={title}
    >
      <header>
        {title}
        {close && (
          <button aria-label="Close dialog" onClick={close}>
            <X />
          </button>
        )}
      </header>
      <section>{children}</section>
    </dialog>
  );
}
export function Tabs({
  items,
  value,
  on,
}: {
  items: readonly string[];
  value: string;
  on: (v: string) => void;
}) {
  return (
    <div className="row">
      {items.map((i) => (
        <button
          key={i}
          className={value === i ? "green" : ""}
          onClick={() => on(i)}
        >
          {i}
        </button>
      ))}
    </div>
  );
}
export function Select({
  items,
  value,
  on,
  label,
}: {
  items: readonly string[];
  value: string;
  on: (v: string) => void;
  label: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => on(e.target.value)}
    >
      {items.map((i) => (
        <option key={i}>{i}</option>
      ))}
    </select>
  );
}
export function Search({ on }: { on: (q: string) => void }) {
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <input
      type="search"
      placeholder="Search…"
      aria-label="Search"
      onChange={(e) => {
        const value = e.target.value.toLowerCase();
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => on(value), 180);
      }}
    />
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="p-6 text-center">{children}</div>;
}
