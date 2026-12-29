import { useState } from "react";
import { date, key } from "../game/data";
import { editGame, useGame, ask, openApp } from "../game/store";
import { Tabs, Dialog } from "../components/ui";
import type { CalendarEvent } from "../game/model";
export default function Calendar() {
  const today = useGame((g) => g.day),
    events = useGame((g) => g.events),
    requests = useGame((g) => g.requests);
  const [mode, choose] = useState("Month"),
    [d, set] = useState(date(today)),
    [draft, change] = useState<CalendarEvent>(),
    [index, select] = useState(-1);
  const month = mode === "Month",
    week = mode === "Week",
    year = d.getFullYear(),
    m = d.getMonth(),
    start = new Date(
      year,
      m,
      month ? 1 : d.getDate() - (week ? (d.getDay() + 6) % 7 : 0),
    );
  const all: CalendarEvent[] = [
    ...events,
    ...requests.map((r, i) => ({
      label: r.id + " · " + r.item,
      date: key(date(r.deadline)),
      pr: i,
    })),
  ];
  function move(n: number) {
    set(
      month
        ? new Date(year, m + n, 1)
        : new Date(year, m, d.getDate() + n * (week ? 7 : 1)),
    );
  }
  function edit(i: number) {
    select(i);
    change(events[i] ?? { date: key(d), label: "", at: "09:00" });
  }
  return (
    <div className="stack">
      <Extras app="Calendar" />
      <Tabs value={mode} on={choose} items={["Month", "Week", "Agenda"]} />
      <div className="row">
        <button onClick={() => move(-1)}>←</button>
        <b>
          {d.toLocaleDateString("id-ID", { month: "long", year: "numeric" })}
        </b>
        <button onClick={() => move(1)}>→</button>
        <button onClick={() => set(date(today))}>Today</button>
        <button className="gold" onClick={() => edit(-1)}>
          + Reminder
        </button>
      </div>
      <div className={month ? "month" : "stack"}>
        {month &&
          ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((v) => (
            <b key={v}>{v}</b>
          ))}
        {Array.from(
          { length: month ? new Date(year, m + 1, 0).getDate() : week ? 7 : 1 },
          (_, i) => {
            const day = new Date(year, m, start.getDate() + i);
            return (
              <div
                key={i}
                className="cell"
                style={{
                  gridColumnStart:
                    month && !i ? ((start.getDay() + 6) % 7) + 1 : undefined,
                }}
              >
                <button
                  className={key(day) === key(date(today)) ? "gold" : ""}
                  onClick={() => {
                    set(day);
                    choose("Agenda");
                  }}
                >
                  {month
                    ? day.getDate()
                    : day.toLocaleDateString("id-ID", { dateStyle: "full" })}
                </button>
                {all.map(
                  (e, j) =>
                    e.date === key(day) && (
                      <button
                        key={j}
                        title={e.label}
                        onClick={() =>
                          e.pr !== undefined
                            ? openApp("ProcureERP", e.pr)
                            : edit(j)
                        }
                      >
                        {e.at} {e.label}
                      </button>
                    ),
                )}
              </div>
            );
          },
        )}
      </div>
      {draft && (
        <Dialog title="Reminder" close={() => change(undefined)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              editGame((g) => {
                if (index < 0)
                  g.events.push({ ...draft, rid: crypto.randomUUID() });
                else g.events[index] = draft;
              });
              set(new Date(draft.date + "T00:00"));
              change(undefined);
            }}
          >
            <input
              type="date"
              required
              value={draft.date}
              onChange={(e) => change({ ...draft, date: e.target.value })}
            />
            <label>
              Reminder time
              <input
                type="time"
                min="08:00"
                max="17:00"
                value={draft.at ?? ""}
                onChange={(e) => change({ ...draft, at: e.target.value })}
              />
            </label>
            <input
              required
              value={draft.label}
              placeholder="Reminder"
              onChange={(e) => change({ ...draft, label: e.target.value })}
            />
            <button>Save reminder</button>
            {index >= 0 && (
              <button
                type="button"
                onClick={() =>
                  ask("Delete reminder?", () => {
                    editGame((g) => {
                      g.events.splice(index, 1);
                    });
                    change(undefined);
                  })
                }
              >
                Delete
              </button>
            )}
          </form>
        </Dialog>
      )}
    </div>
  );
}

import { Extras } from "./Simulation";
