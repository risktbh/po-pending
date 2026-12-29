import { useEffect, useState } from "react";
import { Folder, FileText } from "lucide-react";
import { useGame, editGame, useStore, newNote, ask } from "../game/store";
import type { StickyNote, AppId } from "../game/model";
import { Search, Dialog, Icon, Empty } from "../components/ui";
import Settings from "./Settings";
function Notes() {
  const route = useStore((s) => s.route.Notes),
    notes = useGame((g) => g.notes),
    [id, set] = useState(route?.id ?? 1);
  useEffect(() => {
    if (route) set(route.id);
  }, [route]);
  const n = notes.find((n) => n.id === id) ?? notes[0];
  function update(changes: Partial<StickyNote>) {
    editGame((g) => {
      Object.assign(
        g.notes.find((v) => v.id === n.id)!,
        changes,
      );
    });
  }
  return (
    <div className="stack">
      <div className="row">
        <button onClick={newNote}>+ New note</button>
        {notes.map((v) => (
          <button
            key={v.id}
            className={v === n ? "gold" : ""}
            onClick={() => set(v.id)}
          >
            {v.body.slice(0, 14) || "Untitled"}
          </button>
        ))}
      </div>
      {n && (
        <>
          <textarea
            aria-label="Note"
            rows={7}
            style={{ background: n.color }}
            value={n.body}
            onChange={(e) => update({ body: e.target.value, done: [] })}
          />
          <div className="row">
            <input
              type="color"
              aria-label="Note color"
              value={n.color}
              onChange={(e) => update({ color: e.target.value })}
            />
            <button onClick={() => update({ pinned: !n.pinned })}>
              {n.pinned ? "Unpin" : "Pin to desktop"}
            </button>
            <button
              className={n.check ? "green" : ""}
              onClick={() => update({ check: !n.check, done: [] })}
            >
              Checklist
            </button>
            <button
              onClick={() =>
                ask("Delete note?", () =>
                  editGame((g) => {
                    g.notes = g.notes.filter((v) => v.id !== n.id);
                  }),
                )
              }
            >
              Delete
            </button>
          </div>
          {n.check &&
            n.body.split("\n").map((v, i) => (
              <label key={i}>
                {v}
                <input
                  type="checkbox"
                  checked={n.done.includes(i)}
                  onChange={(e) =>
                    update({
                      done: e.target.checked
                        ? [...n.done, i]
                        : n.done.filter((k) => k !== i),
                    })
                  }
                />
              </label>
            ))}
        </>
      )}
    </div>
  );
}
function Files({ bin }: { bin: boolean }) {
  const files = useGame((g) => g.files),
    [folder, enter] = useState(""),
    [grid, toggle] = useState(true),
    [q, search] = useState(""),
    [id, select] = useState(-1),
    [name, set] = useState("");
  const folders = [
    "Purchase Requests",
    "Quotations",
    "Purchase Orders",
    "Supplier Documents",
    "Reports",
    "Personal Documents",
  ];
  const shown = files.filter(
      (f) =>
        f.deleted === bin &&
        (!folder || f.folder === folder) &&
        f.name.toLowerCase().includes(q),
    ),
    f = files[id];
  return (
    <div className="stack">
      <div className="row">
        {!bin && (
          <>
            <button onClick={() => enter("")}>My Files</button> / {folder}
          </>
        )}
        <Search on={search} />
        <button onClick={() => toggle(!grid)}>{grid ? "List" : "Grid"}</button>
        {bin && (
          <button
            disabled={!files.some((f) => f.deleted)}
            onClick={() =>
              ask("Empty Recycle Bin permanently?", () =>
                editGame((g) => {
                  g.files = g.files.filter((f) => !f.deleted);
                }),
              )
            }
          >
            Empty Recycle Bin
          </button>
        )}
      </div>
      <div className={grid ? "tiles" : "stack"}>
        {!bin && !folder && !q ? (
          folders.map((v) => (
            <button key={v} onClick={() => enter(v)}>
              <Folder fill="#ffd26c" />
              {v}
            </button>
          ))
        ) : shown.length ? (
          shown.map((v) => (
            <button
              key={files.indexOf(v)}
              onClick={() => {
                select(files.indexOf(v));
                set(v.name);
              }}
            >
              <FileText />
              {v.name}
            </button>
          ))
        ) : (
          <Empty>
            <Icon app={bin ? "Recycle Bin" : "My Files"} size={68} />
            No files here
          </Empty>
        )}
      </div>
      {f && f.deleted === bin && (
        <Dialog title={f.folder} close={() => select(-1)}>
          <div className="stack">
            <input
              aria-label="File name"
              value={name}
              disabled={bin}
              onChange={(e) => set(e.target.value)}
            />
            <p className="whitespace-pre-line">{f.content}</p>
            {!bin && (
              <button
                disabled={!name.trim() || name === f.name}
                onClick={() => {
                  editGame((g) => {
                    g.files[id].name = name.trim();
                  });
                  select(-1);
                }}
              >
                Rename
              </button>
            )}
            <button
              onClick={() => {
                editGame((g) => {
                  g.files[id].deleted = !bin;
                });
                select(-1);
              }}
            >
              {bin ? "Restore" : "Move to Recycle Bin"}
            </button>
            {bin && (
              <button
                onClick={() =>
                  ask("Permanently delete " + name + "?", () => {
                    editGame((g) => {
                      g.files.splice(id, 1);
                    });
                    select(-1);
                  })
                }
              >
                Delete permanently
              </button>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}
export default function Utilities({ app }: { app: AppId }) {
  return app === "Settings" ? (
    <Settings />
  ) : app === "Notes" ? (
    <Notes />
  ) : (
    <Files bin={app === "Recycle Bin"} />
  );
}
