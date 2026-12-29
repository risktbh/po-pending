import { remote } from "../api/ports";
import { useState } from "react";
import { suppliers, staff, transactions, rp } from "../game/data";
import { editGame, useGame, openApp, objective } from "../game/store";
import { Icon, Dialog, Search, Select } from "../components/ui";
export default function Hub() {
  const fav = useGame((g) => g.favorites),
    requests = useGame((g) => g.requests),
    step = useGame((g) => g.step);
  const [q, search] = useState(""),
    [category, filter] = useState("All categories"),
    [rated, sort] = useState(false),
    [only, toggle] = useState(false),
    [ids, set] = useState<number[]>([]),
    [profile, view] = useState<number[]>([]);
  const list = suppliers.filter(
    (s, i) =>
      (!only || fav.includes(i)) &&
      (category === "All categories" || category === s.category) &&
      Object.values(s).join(" ").toLowerCase().includes(q),
  );
  if (rated) list.sort((a, b) => b.rating - a.rating);
  return (
    <div className="stack">
      <div className="row">
        <Search on={search} />
        <Select
          label="Category"
          items={[
            "All categories",
            ...new Set(suppliers.map((s) => s.category)),
          ]}
          value={category}
          on={filter}
        />
        <button className={rated ? "green" : ""} onClick={() => sort(!rated)}>
          Rating ↓
        </button>
        <button className={only ? "gold" : ""} onClick={() => toggle(!only)}>
          Favorites
        </button>
        <button
          disabled={ids.length < 2}
          className={step === 5 ? "target" : "gold"}
          onClick={async () => {
            if (!(await remote.compare(ids))) return;
            view(ids);
            if (ids.length === 3) objective(5);
          }}
        >
          Compare ({ids.length}/3)
        </button>
      </div>
      <Extras app="Hub" />
      {list.map((s) => {
        const i = suppliers.indexOf(s);
        return (
          <div key={s.id} className="row">
            <input
              type="checkbox"
              aria-label={"Compare " + s.name}
              checked={ids.includes(i)}
              disabled={ids.length >= 3 && !ids.includes(i)}
              onChange={(e) =>
                set(e.target.checked ? [...ids, i] : ids.filter((v) => v !== i))
              }
            />
            <button className="grow" onClick={() => view([i])}>
              <Icon app="SupplierHub" />
              {s.name} · {s.category} · {s.city} · ★ {s.rating}
            </button>
            <button
              aria-label={"Favorite " + s.name}
              onClick={() =>
                editGame((g) => {
                  g.favorites = fav.includes(i)
                    ? fav.filter((n) => n !== i)
                    : [...fav, i];
                })
              }
            >
              {fav.includes(i) ? "★" : "☆"}
            </button>
          </div>
        );
      })}
      {!!profile.length && (
        <Dialog title="SupplierHub" close={() => view([])}>
          <div className="row items-start">
            {profile.map((i) => {
              const s = suppliers[i];
              return (
                <div key={i} className="stack grow">
                  <b>{s.name}</b>
                  <Profile code={9 + i} detail />
                  {s.id} · {s.city}
                  <p>
                    {s.category} · ★ {s.rating}
                  </p>
                  <p>
                    Price score {s.price}
                    <br />
                    Quality {s.quality}
                    <br />
                    On time {s.delivery}%<br />
                    Relationship {s.relationship}
                    <br />
                    {s.terms}
                  </p>
                  <button
                    onClick={() => {
                      view([]);
                      openApp("OfficeChat", staff.length + i);
                    }}
                  >
                    Chat · {s.contact}
                  </button>
                  {s.personality}
                  <b>History</b>
                  {transactions(requests)
                    .filter((t) => t.order.vendor === i)
                    .map((t) => (
                      <p key={t.order.id}>
                        {t.order.id} · {rp(t.order.total)}
                      </p>
                    ))}
                  <small>Des 2025 · Sampel diterima</small>
                </div>
              );
            })}
          </div>
        </Dialog>
      )}
    </div>
  );
}

import { Extras, Profile } from "./Simulation";
