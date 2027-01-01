import { useEffect, useRef, useState, type ReactNode } from "react";
import { Map, Notebook, Settings, LogOut, LocateFixed } from "lucide-react";
import { useGame, useStore, save, home, toggleSound } from "../game/store";
import { clock, rp, contacts } from "../game/data";
import { useSim } from "../api/simulation";
import { simAction } from "../api/sync";
import {
  controls,
  officeMode,
  setOffice,
  useOffice,
  ui,
  settings,
  type Bridge,
} from "./bridge";
import { things, maps, portal, xy, dir, type Thing } from "./nav";
import { actor, asset } from "./art";
import { sound, ambience } from "./sound";
import "./world.css";
import { conversation } from "../game/conversation";
import {
  referrals,
  destination,
  relevant,
  requestFor,
  introduction,
  coordination,
} from "../game/network";
import { choice } from "../game/choices";
import { personal } from "../game/personal";
import { activeStory, pendingStory, decisions } from "../game/stories";
const snapshot = () => useSim.getState().data!.office;
function close() {
  setOffice({ panel: "", message: "" });
  useSim.setState({ error: "" });
}
function pose(name: string, duration = 1300) {
  controls.pose = name;
  controls.until = performance.now() + duration;
}
function action(
  path: string,
  payload: Record<string, unknown> = {},
  done?: () => void,
) {
  const p = ui().pos,
    s = snapshot().state;
  simAction(
    path,
    {
      X: p.x,
      Y: p.y,
      Floor: s.Floor,
      Track: ui().track,
      Facing: controls.face,
      ...payload,
    },
    () => {
      if (done) done();
      else {
        close();
        setOffice({ message: snapshot().state.Last || "Tersimpan" });
      }
    },
  );
}
function useTarget(t: Thing) {
  if (t.kind === "box") sound("paper");
  if (useSim.getState().busy) {
    setOffice({ message: "Sedang menyimpan. Tekan E lagi." });
    return;
  }
  setOffice({
    target: t,
    message: "",
    track: t.id === ui().track.split("/")[1] ? "" : ui().track,
  });
  if (t.kind === "desk") {
    pose("sit", 700);
    sound("chair");
    action("world/interactions/desk/execute", {}, () => {
      setTimeout(() => {
        if (ui().enabled && ui().target === t && !ui().panel)
          setOffice({ desk: true });
      }, 500);
    });
    return;
  }
  setOffice({ panel: t.label });
}
export function OfficeShell({ children }: { children: ReactNode }) {
  const enabled = useOffice((s) => s.enabled),
    desk = useOffice((s) => s.desk),
    day = useSim((s) => s.data?.office.state.Day);
  return (
    <>
      {enabled && <World key={day} />}
      <div
        style={{ visibility: enabled && !desk ? "hidden" : "visible" }}
        inert={enabled && !desk}
      >
        {children}
      </div>
      {enabled && desk && (
        <button
          className="leave gold"
          onClick={() => {
            save();
            pose("stand", 600);
            setOffice({ desk: false });
            action("world/interactions/desk/cancel", {}, () => {});
          }}
        >
          <LogOut size={15} />
          Leave Desk
        </button>
      )}
    </>
  );
}
function peopleAt(f: string) {
  return Object.entries(snapshot().people)
    .filter(([, p]) => p.Floor === f)
    .map(([code, p]) => [code, p.X, p.Y, p.Label].join(" "))
    .join("|");
}
function travel(f: string, id: string) {
  const from = snapshot().state.Floor,
    via = portal(from, f);
  const target = via ? things(from).find((t) => t.kind === via)?.id : id;
  if (!target) return;
  close();
  setOffice({ track: f + "/" + id });
  controls.go = target;
}
function World() {
  const ref = useRef<HTMLDivElement>(null),
    g = useGame((s) => s),
    prefs = useStore((s) => s.settings),
    state = useOffice(),
    { panel, prompt, target, desk } = state;
  const data = useSim((s) => s.data)!,
    busy = useSim((s) => s.busy),
    error = useSim((s) => s.error),
    o = data.office,
    s = o.state,
    floor = s.Floor,
    m = maps[floor],
    profile = data.career.profile;
  const [search, filter] = useState(""),
    [selected, select] = useState(floor),
    [mini, showMini] = useState(false),
    [version, update] = useState(0),
    [lesson, advance] = useState(
      () => Number(localStorage.getItem("tour-" + g.player.id)) || 0,
    );
  const [destination, id] = state.track.split("/");
  const bridge = useRef<Bridge>({
    floor,
    player: g.player.name,
    avatar: g.player.avatar,
    look: s.Look,
    spawn: xy(s.X, s.Y),
    minute: g.minute,
    reduced: prefs.reduced,
    people: peopleAt(floor),
    activities: o.people,
    ready: o.shipments.some((a) => a.eta <= g.day),
    weather: s.Weather,
    decor: s.Decor,
    onArrive: () => {},
    onUse: useTarget,
  });
  const eq = profile.Equipped;
  const look =
    s.Look |
    (eq.Outfit === "20" ? 16 : eq.Outfit === "19" ? 64 : 0) |
    (eq.Accessory === "18" ? 1 : 0) |
    (eq.Badge || s.Badge ? 256 : 0);
  useEffect(() => {
    Object.assign(bridge.current, {
      floor,
      player: g.player.name,
      avatar: g.player.avatar,
      look,
      spawn: xy(s.X, s.Y),
      minute: g.minute,
      reduced: prefs.reduced,
      people: peopleAt(floor),
      activities: o.people,
      ready: o.shipments.some((a) => a.eta <= g.day),
      weather: s.Weather,
      decor: s.Decor,
    });
  });
  useEffect(() => {
    setOffice({
      pos: xy(s.X, s.Y),
      prompt: undefined,
      desk: false,
      track: s.Track,
    });
    controls.face = s.Facing;
    controls.go = "";
    controls.interact = false;
    if (!s.Enabled) action("world/checkpoint", { Enabled: true }, close);
    let disposed = false,
      remove: (() => void) | undefined;
    import("./engine")
      .then((mod) => {
        if (!disposed && ref.current)
          remove = mod.startWorld(ref.current, bridge.current);
      })
      .catch(() =>
        setOffice({ panel: "Opsi", message: "Phaser gagal dimuat." }),
      );
    const lost = (event: Event) => {
      event.preventDefault();
      setOffice({
        panel: "Opsi",
        message:
          "Grafik terputus. Pilih Desktop saja atau muat ulang setelah menyimpan.",
      });
    };
    const stage = ref.current;
    stage?.addEventListener("webglcontextlost", lost, true);
    const timer = setInterval(() => {
      const p = ui().pos,
        a = snapshot()?.state;
      if (
        a &&
        !ui().desk &&
        !ui().panel &&
        !useSim.getState().busy &&
        (p.x !== a.X || p.y !== a.Y)
      )
        action("world/checkpoint", {}, () => {});
    }, 7000);
    return () => {
      disposed = true;
      stage?.removeEventListener("webglcontextlost", lost, true);
      remove?.();
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    if (panel === "Peta") {
      filter("");
      select(floor);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape" && ui().panel) {
        e.stopImmediatePropagation();
        close();
      }
    }
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [panel, floor]);
  useEffect(
    () =>
      ambience(
        floor,
        settings.weather &&
          s.Weather.includes("RAIN") &&
          s.Weather !== "AFTER_RAIN",
      ),
    [floor, s.Weather],
  );
  useEffect(() => {
    localStorage.setItem("tour-" + g.player.id, String(lesson));
  }, [lesson, g.player.id]);
  const code = target?.code,
    npc = code === undefined ? undefined : o.people[code],
    k = target?.kind || "";
  const list = (f: string) => things(f, peopleAt(f)).filter((t) => t.label);
  const guide = !s.In
    ? floor === "P"
      ? [
          "door",
          "Satpam · Selamat pagi! Masuk dulu, absen di samping resepsionis.",
        ]
      : ["scan", "Absen dulu sebelum mulai kerja."]
    : floor === "G" && lesson <= 0
      ? ["lift", "Resepsionis · Procurement di lantai dua, ya."]
      : lesson <= 0
        ? [
            "npc5",
            "Dimas · Selamat datang di tim yang paling sering ditanya, “Barangnya kapan datang?”",
          ]
        : lesson === 1
          ? ["desk", "Meja lo di sebelah gue. Nyalain komputer, cek email."]
          : lesson === 2
            ? ["npc0", "Coba kenalan sama Pak Bambang setelah comparison."]
            : lesson === 3
              ? ["coffee", "Kopi gratis, ketenangan pikiran belum tentu."]
              : o.shipments.some((a) => a.eta <= g.day)
                ? ["box", "Agus · Kiriman tiba. Yuk, cek label di gudang."]
                : ["scan", "Kembali ke lobi kalau sudah siap pulang."];
  const spot = (kind: string) =>
    Object.keys(maps).flatMap((f) =>
      list(f)
        .filter((t) => t.kind === kind || t.id === kind)
        .map((t) => ({ f, t })),
    )[0];
  const trail = spot(guide[0]);
  useEffect(() => {
    if (desk && lesson <= 1) advance(2);
    if (panel && code === 0 && lesson === 2) advance(3);
  }, [desk, lesson, panel, code]);
  function transition(to: string) {
    sound("door");
    pose("door", 700);
    action("world/transition", { To: to }, () => {
      const a = snapshot().state;
      close();
      setOffice({ pos: xy(a.X, a.Y), prompt: undefined });
      sound("bell");
      if (destination && id)
        setTimeout(() => {
          if (ui().track === destination + "/" + id) travel(destination, id);
        }, 300);
    });
  }
  function pref(change: Partial<typeof settings>) {
    Object.assign(settings, change);
    localStorage.setItem("worldPrefs", JSON.stringify(settings));
    update(version + 1);
  }
  const task = (title: string, kind: string, detail: string) => {
    const dest = spot(kind);
    return (
      <button
        disabled={!dest}
        key={title}
        onClick={() => dest && travel(dest.f, dest.t.id)}
      >
        {title} · {detail} → {dest?.f} {dest?.t.label}
      </button>
    );
  };
  const floorChoices = Object.entries(maps).filter(([f]) =>
    k === "lift" ? f !== "P" : k === "exit" ? f === "P" : f === "G",
  );
  const mapView = (f: string) => (
    <svg
      viewBox={"-1 -1 " + (maps[f].size + 1) + " " + (maps[f].size + 1)}
      style={{
        width: mini && !panel ? 125 : 210,
        height: mini && !panel ? 125 : 210,
        background: "#e7e2c2",
        margin: "auto",
      }}
    >
      {things(f, peopleAt(f)).map((t) => (
        <rect
          key={t.id}
          x={t.x - 0.42}
          y={t.y - 0.42}
          width=".84"
          height=".84"
          fill={
            t.code !== undefined ? "#b64830" : t.label ? "#3b6959" : "#a39982"
          }
          onClick={() => t.label && travel(f, t.id)}
        >
          <title>{t.label || t.kind}</title>
        </rect>
      ))}
      {floor === f && (
        <circle
          cx={state.pos.x}
          cy={state.pos.y}
          r=".53"
          fill="#ffd841"
          stroke="#342846"
          strokeWidth=".16"
        />
      )}
    </svg>
  );
  return (
    <section
      className="world"
      style={{ visibility: desk ? "hidden" : "visible" }}
    >
      <div className="stage" ref={ref} />
      <header>
        <strong>
          {floor} &nbsp; {m.name}
        </strong>
        <span>
          Hari {g.day} · {clock(g.minute)} &nbsp; ⚡ {g.player.energy}
        </span>
      </header>
      <nav>
        {[Map, Notebook, Settings].map((Icon, i) => (
          <button
            key={i}
            onClick={() => setOffice({ panel: ["Peta", "Jurnal", "Opsi"][i] })}
          >
            <Icon size={17} />
            {["Peta", "Jurnal", "Opsi"][i]}
          </button>
        ))}
        <button aria-label="Minimap" onClick={() => showMini(!mini)}>
          <LocateFixed size={17} />
        </button>
      </nav>
      {mini && <div className="minimap">{mapView(floor)}</div>}
      {!s.Guide && (!s.First || lesson === -1) && trail && (
        <aside>
          <b>SKN · Orientasi</b>
          <p>{guide[1]}</p>
          <button disabled={busy} onClick={() => travel(trail.f, trail.t.id)}>
            Ke {trail.t.label} →
          </button>{" "}
          <button
            onClick={() => action("world/checkpoint", { Guide: true }, close)}
          >
            Lewati
          </button>
        </aside>
      )}
      <footer>
        {error ||
          state.message ||
          (g.minute >= 990
            ? "30 menit lagi jam pulang. Masih ada pekerjaan yang perlu diselesaikan?"
            : state.track
              ? "Tujuan · " + maps[destination]?.name
              : g.minute >= 720 && g.minute < 780
                ? "Dimas · Makan bareng di lantai 4, yuk!"
                : s.Weather.replaceAll("_", " ") + " · WASD / klik")}
        {state.track && (
          <button
            onClick={() => {
              controls.go = "cancel";
              setOffice({ track: "" });
            }}
          >
            Batal
          </button>
        )}{" "}
        {prompt && (
          <button
            disabled={busy}
            className="gold"
            onClick={() => (controls.interact = true)}
          >
            E · {prompt.label}
          </button>
        )}
      </footer>
      <div
        className="stick"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          stick(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons) stick(e);
        }}
        onLostPointerCapture={() => (controls.stick = -1)}
      >
        ✥
      </div>
      <button
        className="use gold"
        onPointerDown={() => (controls.interact = true)}
      >
        E
      </button>
      {panel && (
        <div className="veil" onClick={close}>
          <article
            role="dialog"
            aria-label={panel}
            className="stack"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row">
              <h2 className="grow">{panel}</h2>
              <button onClick={close}>Tutup</button>
            </div>
            {error && <b role="alert">{error}</b>}
            {panel === "Peta" ? (
              <>
                <select
                  aria-label="Lantai peta"
                  value={selected}
                  onChange={(e) => select(e.target.value)}
                >
                  {Object.entries(maps).map(([f, p]) => (
                    <option key={f} value={f}>
                      {f} · {p.name}
                    </option>
                  ))}
                </select>
                {mapView(selected)}
                <small>
                  Kuning · kamu &nbsp; Hijau · fasilitas &nbsp; Merah · rekan
                </small>
                <input
                  placeholder="Cari di semua lantai"
                  value={search}
                  onChange={(e) => filter(e.target.value)}
                />
                {(search ? Object.keys(maps) : [selected]).flatMap((f) =>
                  list(f)
                    .filter((t) =>
                      (maps[f].name + " " + t.label)
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    )
                    .map((t) => (
                      <button key={f + t.id} onClick={() => travel(f, t.id)}>
                        {t.label}
                        {search ? " · " + f : ""}
                      </button>
                    )),
                )}
              </>
            ) : panel === "Jurnal" ? (
              <>
                {!s.In ? (
                  task("Mulai kerja", "scan", "Lobi")
                ) : (
                  <>
                    {" "}
                    {task(
                      o.meeting,
                      "table",
                      s.Met ? "Selesai" : "09.00 / 14.30 · 15 menit · 2 energi",
                    )}
                    {task("Atur meja", "locker", "Dekorasi & tampilan")}
                    {g.requests
                      .filter((q) => q.status !== "Completed")
                      .map((q) =>
                        task(
                          q.id + " · " + q.item,
                          q.status === "Pending Approval" ? "npc0" : "desk",
                          q.status + " · D" + q.deadline,
                        ),
                      )}
                    {o.shipments.map((a) =>
                      task(a.po_number, "box", "Agus · D" + a.eta),
                    )}
                    {data.career.missions.map((a) =>
                      task(
                        a.Name,
                        "desk",
                        a.Count + "/" + a.Target + " · D" + a.End,
                      ),
                    )}
                    {data.career.checks?.map((a) =>
                      task(a.Label, "desk", a.Value + "/" + a.Target),
                    )}
                    {data.events
                      .filter((e) => e.status === "ACTIVE")
                      .map((e) => task(e.template.Title, "desk", "Events"))}
                  </>
                )}
              </>
            ) : panel === "Opsi" ? (
              <>
                <label>
                  Gerakan
                  <select
                    value={settings.movement}
                    onChange={(e) => pref({ movement: e.target.value })}
                  >
                    {["Hybrid", "Klik", "Keyboard"].map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Grafik{" "}
                  {ref.current?.dataset.recommendation === "Low" &&
                  settings.quality !== "Low"
                    ? "· Disarankan Low"
                    : ""}
                  <select
                    value={settings.quality}
                    onChange={(e) => pref({ quality: e.target.value })}
                  >
                    {["Low", "Medium", "High"].map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Kurangi gerakan kamera
                  <input
                    type="checkbox"
                    checked={settings.reduced}
                    onChange={() => pref({ reduced: !settings.reduced })}
                  />
                </label>
                <label>
                  Cuaca
                  <input
                    type="checkbox"
                    checked={settings.weather}
                    onChange={() => pref({ weather: !settings.weather })}
                  />
                </label>
                <label>
                  Suara lingkungan
                  <input
                    type="range"
                    value={settings.volume}
                    onChange={(e) => pref({ volume: +e.target.value })}
                  />
                </label>
                <button onClick={toggleSound}>
                  Audio · {prefs.sound ? "On" : "Off"}
                </button>
                <button
                  onClick={() => {
                    controls.zoom = 99;
                    close();
                  }}
                >
                  Reset zoom
                </button>
                <button
                  onClick={() => {
                    advance(-1);
                    action("world/checkpoint", { Guide: false }, close);
                  }}
                >
                  Ulangi orientasi
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    action("world/checkpoint", {}, () => {
                      close();
                      setOffice({ message: "Tersimpan" });
                    })
                  }
                >
                  Simpan posisi
                </button>
                {s.In && (
                  <button
                    onClick={() =>
                      setOffice({ panel: "Pulang", target: undefined })
                    }
                  >
                    Absen pulang
                  </button>
                )}
                <button
                  disabled={busy}
                  onClick={() =>
                    action("world/checkpoint", { Enabled: false }, () =>
                      officeMode(false),
                    )
                  }
                >
                  Desktop saja
                </button>
                <button onClick={() => action("world/checkpoint", {}, home)}>
                  Menu utama
                </button>
              </>
            ) : panel === "Pulang" ? (
              <>
                <p>Akhiri hari kerja dan buka laporan?</p>
                <button
                  disabled={busy}
                  onClick={() =>
                    action(
                      "attendance/clock-out",
                      { Action: k === "scan" ? "scanner" : "accessible" },
                      close,
                    )
                  }
                >
                  Ya, pulang
                </button>
              </>
            ) : ["lift", "door", "exit"].includes(k) ? (
              <>
                {floorChoices.map(([f, p]) => (
                  <button
                    key={f}
                    className={f === destination ? "gold" : ""}
                    disabled={busy || f === floor}
                    onClick={() => transition(f)}
                  >
                    {f} · {p.name}
                  </button>
                ))}
                {!s.In && k === "lift" && <p>Absen dulu di lobi.</p>}
              </>
            ) : k === "scan" ? (
              <button
                disabled={busy}
                onClick={() =>
                  s.In
                    ? setOffice({ panel: "Pulang" })
                    : action("attendance/clock-in", {}, () => {
                        close();
                        sound("bell");
                      })
                }
              >
                {s.In ? "Absen pulang" : "Absen masuk"}
              </button>
            ) : npc ? (
              <>
                <b>
                  {npc.Status} ·{" "}
                  {data.npcs.find((n) => n.code === code && code < 9)?.mood ||
                    m.name}
                </b>
                <NpcTalk
                  key={code}
                  code={code!}
                  name={npc.Label}
                  lunch={npc.Status === "LUNCH"}
                  disabled={
                    busy ||
                    !s.In ||
                    !["AVAILABLE", "LUNCH"].includes(npc.Status)
                  }
                />
                {code === 0 &&
                  o.pending.map((p) => (
                    <button
                      key={p.id}
                      disabled={busy || npc.Status !== "AVAILABLE"}
                      onClick={() =>
                        action("world/npcs/0/interact", {
                          Action: "review",
                          Order: p.id,
                        })
                      }
                    >
                      Follow-up {p.pr_number}
                    </button>
                  ))}
                {code === 3 && !s.Badge && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      action("world/npcs/3/interact", { Action: "badge" })
                    }
                  >
                    Ambil lencana promosi
                  </button>
                )}
                {code === 5 && (
                  <button
                    onClick={() => {
                      advance(1);
                      close();
                    }}
                  >
                    Siap, Mas Dimas
                  </button>
                )}
              </>
            ) : ["coffee", "fridge", "water", "cafe", "cash", "stall"].includes(
                k,
              ) ? (
              <>
                <b>Dompet · {rp(profile.Wallet)}</b>
                {o.menu.map(
                  (a, i) =>
                    (["cash", "stall"].includes(k)
                      ? i >= 4
                      : k === "water"
                        ? i === 0
                        : i < 4 && !(k === "cafe" && !i)) && (
                      <button
                        key={i}
                        disabled={busy}
                        onClick={() =>
                          action(
                            i >= 4 ? "canteen/purchase" : "pantry/drink",
                            { Index: i },
                            () => {
                              close();
                              if (a.Reason === "coffee") advance(4);
                              sound("coffee");
                              pose(a.Reason === "lunch" ? "eat" : "drink");
                              setOffice({
                                message: a.Name + " · " + a.Minutes + " menit",
                              });
                            },
                          )
                        }
                      >
                        {a.Name} · {rp(a.Price)} · {a.Minutes} m · +{a.Energy}{" "}
                        ⚡ · {a.Stress} stres
                      </button>
                    ),
                )}
              </>
            ) : ["chair", "sofa", "bench"].includes(k) ? (
              <button
                disabled={busy}
                onClick={() =>
                  action("world/activities/rest", {}, () => {
                    close();
                    pose("sitting", 2600);
                  })
                }
              >
                Istirahat · 15 menit
              </button>
            ) : k === "plant" ? (
              <button
                disabled={busy}
                onClick={() => action("world/interactions/plant/execute")}
              >
                Siram · 3 menit
              </button>
            ) : k === "locker" ? (
              <Locker />
            ) : k === "box" ? (
              <Inspection />
            ) : k === "table" && floor === "2" ? (
              <Meeting />
            ) : k === "print" || k === "copier" ? (
              <>
                {o.pending.length === 0
                  ? "Tidak ada PR menunggu approval."
                  : o.pending.map((p) => (
                      <button
                        key={p.id}
                        disabled={busy}
                        onClick={() => {
                          sound("printer");
                          action("world/interactions/" + k + "/execute", {
                            Order: p.id,
                          });
                        }}
                      >
                        Cetak {p.pr_number}
                      </button>
                    ))}
              </>
            ) : k === "files" ? (
              g.files.map((a, i) => (
                <details key={i}>
                  <summary>{a.name}</summary>
                  {a.content}
                </details>
              ))
            ) : ["warehouse", "dock"].includes(k) ? (
              <>
                {data.orders.length
                  ? data.orders.map((q) => (
                      <p key={q.id}>
                        {q.po_number} · {q.status} · ETA D
                        {q.expected_delivery_day}
                      </p>
                    ))
                  : "Belum ada pesanan."}
              </>
            ) : k === "board" ? (
              <>
                {g.events.map((a, i) => (
                  <p key={i}>{a.label}</p>
                ))}
                {o.meeting} · 09.00
              </>
            ) : (
              <>
                <p>
                  {m.name} · {o.meeting}
                </p>
                <button onClick={() => setOffice({ panel: "Peta" })}>
                  Direktori kantor
                </button>
                <button onClick={() => setOffice({ panel: "Jurnal" })}>
                  Lihat tugas tim
                </button>
              </>
            )}
          </article>
        </div>
      )}
    </section>
  );
}
function stick(e: React.PointerEvent<HTMLDivElement>) {
  const a = e.currentTarget.getBoundingClientRect(),
    r = Math.atan2(
      e.clientY - a.y - a.height / 2,
      e.clientX - a.x - a.width / 2,
    );
  controls.stick = dir(
    xy(0, 0),
    xy(
      Math.round(Math.cos(r - Math.PI / 4)),
      Math.round(Math.sin(r - Math.PI / 4)),
    ),
  );
}

export function NpcTalk({
  code,
  name,
  lunch,
  disabled,
}: {
  code: number;
  name: string;
  lunch: boolean;
  disabled: boolean;
}) {
  const game = useGame((g) => g);
  const [turns, setTurns] = useState<{ question: string; answer: string }[]>(
    [],
  );
  const saved = useSim((s) => s.data?.office.state.Conversations?.[code]);
  const visit = useSim((s) => s.data?.office.state.Personal?.[code]);
  const social =
    visit?.Day === game.day ? undefined : personal(code, visit?.Stage ?? 0);
  const [selected, selectRequest] = useState("");
  const available = code < 9 ? relevant(game, code) : game.requests;
  const pending = code < 9 ? pendingStory(game, code) : undefined;
  const colleague = useSim((s) =>
    code < 9 ? s.data?.npcs.find((n) => n.code === code) : undefined,
  );
  const lastChat =
    code < 9
      ? game.messages
          .slice()
          .reverse()
          .find((m) => m.contact === code && /\bPR-\d+\b/.test(m.body))?.body
      : undefined;
  const request =
    available.find((r) => r.id === selected) ??
    available.find((r) => r.id === pending?.topic) ??
    requestFor(saved ?? "", available) ??
    requestFor(lastChat ?? "", available) ??
    available.find((r) => code === 0 && r.status === "Pending Approval") ??
    available.find((r) => !["Completed", "Rejected"].includes(r.status)) ??
    available[0];
  const context =
    request && code < 9 ? introduction(game, code, request) : undefined;
  const story = code < 9 ? activeStory(game, code, request?.id) : undefined;
  const records = request
    ? coordination(game.messages, request).filter((row) => row.source === name)
    : [];
  const answer = choice("answer" + Math.min(9, code));
  const { greeting, topics } = conversation(code, game, lunch, request);
  const remembered = topics.find(([opening]) => opening[0] === saved);
  const next = topics.flatMap(([opening, followUp]) => {
    if (turns.some((t) => t.question === followUp[0])) return [];
    if (saved === opening[0] || turns.some((t) => t.question === opening[0]))
      return [followUp];
    return [opening];
  });
  return (
    <>
      <div aria-live="polite">
        {story && (
          <p>
            <b>{name}</b> · {story.body}
          </p>
        )}
        {!story && !turns.length && (
          <p>
            {remembered
              ? "Tadi kita bahas ini, kan? " + remembered[0][1]
              : colleague &&
                  (colleague.trust < 48 || colleague.mood === "Impatient")
                ? "Aku sedang banyak pikiran. Kita bahas yang paling mendesak dulu, ya."
                : colleague && colleague.trust >= 60
                  ? "Senang ketemu lagi! " + greeting
                  : greeting}
          </p>
        )}
        {context && (
          <p>
            <b>OfficeChat</b> · {context}
          </p>
        )}
        {records.map((row) => (
          <p key={row.contact}>
            {row.result ? (
              <>
                <b>{contacts[row.contact].name} sudah menjawab.</b> {row.result}
              </>
            ) : (
              <>
                Aku sudah hubungi {contacts[row.contact].name}. Ada pesan buat
                kamu di OfficeChat.
              </>
            )}
          </p>
        ))}
        {turns.slice(-2).map(({ question, answer }) => (
          <div key={question}>
            <p>
              <b>Kamu</b> · {question}
            </p>
            <p>
              <b>{name}</b> · {answer}
            </p>
          </div>
        ))}
      </div>
      {request && (
        <select
          aria-label="Permintaan yang dibahas"
          value={request.id}
          onChange={(e) => {
            selectRequest(e.target.value);
            setTurns([]);
          }}
        >
          {available.map((r) => (
            <option key={r.id} value={r.id}>
              {r.id} · {r.item}
            </option>
          ))}
        </select>
      )}
      {decisions(story, game).map(({ key, body }) => (
        <button
          key={key}
          disabled={disabled}
          onClick={() =>
            action(
              "world/npcs/" + code + "/interact",
              { Action: choice(key).line, Order: story?.topic ?? "" },
              () => {
                pose("talk");
                setTurns([
                  ...turns,
                  { question: body, answer: snapshot().state.Last },
                ]);
              },
            )
          }
        >
          {body} · 5 menit
        </button>
      ))}
      {context && request && (
        <button
          disabled={disabled}
          onClick={() =>
            action(
              "world/npcs/" + code + "/interact",
              { Action: answer.line, Order: request.id },
              () => {
                pose("talk");
                setTurns([
                  ...turns,
                  { question: answer.line, answer: snapshot().state.Last },
                ]);
              },
            )
          }
        >
          {answer.line} · 5 menit
        </button>
      )}
      {social && (
        <button
          disabled={disabled}
          onClick={() =>
            action(
              "world/npcs/" + code + "/interact",
              { Action: "personal", Index: visit?.Stage ?? 0 },
              () => {
                pose("talk");
                setTurns([...turns, social]);
              },
            )
          }
        >
          {social.question} · 5 menit
        </button>
      )}
      {next.map(([question, answer]) => (
        <button
          key={question}
          disabled={disabled}
          onClick={() =>
            action(
              "world/npcs/" + code + "/interact",
              { Action: question },
              () => {
                pose("talk");
                setTurns([...turns, { question, answer }]);
              },
            )
          }
        >
          {question} · 5 menit
        </button>
      ))}
      {request &&
        referrals(code, request, true)
          .filter(
            (link) =>
              !records.some(
                (row) => row.contact === destination(link.target!, request),
              ),
          )
          .slice(0, Math.max(1, 5 - next.length - (context ? 1 : 0)))
          .map((link) => {
            const question = link.line + " · " + request.id;
            if (turns.some((t) => t.question === question)) return null;
            return (
              <button
                key={link.key}
                disabled={disabled}
                onClick={() =>
                  action(
                    "world/npcs/" + code + "/interact",
                    { Action: link.line, Order: request.id },
                    () => {
                      pose("talk");
                      setTurns([
                        ...turns,
                        { question, answer: snapshot().state.Last },
                      ]);
                    },
                  )
                }
              >
                {link.line} · 5 menit
              </button>
            );
          })}
    </>
  );
}

function Meeting() {
  const { data, busy } = useSim(),
    s = data!.office.state,
    [order, choose] = useState(data!.orders[0]?.id || "");
  const prefix = "meetings/" + s.Day + "/";
  return (
    <>
      <h3>{data!.office.meeting} · 09.00–10.20 / 14.30–15.30</h3>
      {s.Met ? (
        "Notulen tersimpan di My Files."
      ) : !s.Joined ? (
        <button
          disabled={busy}
          onClick={() => action(prefix + "join", {}, () => pose("sitting"))}
        >
          Ikut rapat
        </button>
      ) : (
        <>
          <p>Pak Bambang · Apa alasan pemilihan pemasok ini?</p>
          <select value={order} onChange={(e) => choose(e.target.value)}>
            {data!.orders.map((a) => (
              <option value={a.id} key={a.id}>
                {a.po_number} · {rp(a.total_amount)}
              </option>
            ))}
          </select>
          {[
            "Harga paling murah",
            "Lead time paling cepat",
            "Saya cek ulang comparison",
          ].map((a, i) => (
            <button
              key={i}
              disabled={busy || (!order && i < 2)}
              onClick={() =>
                action(prefix + "respond", {
                  Order: order,
                  Answer: ["price", "lead", "check"][i],
                })
              }
            >
              {a}
            </button>
          ))}
          <button onClick={() => action(prefix + "leave", {}, close)}>
            Keluar rapat
          </button>
        </>
      )}
    </>
  );
}
function Inspection() {
  const { data, busy } = useSim(),
    o = data!.office,
    [sku, code] = useState(""),
    [qty, count] = useState("");
  return (
    <>
      {!o.shipments.length
        ? "Belum ada kiriman aktif."
        : o.shipments.map((a) => (
            <section key={a.id} className="stack">
              <b>
                {a.po_number} · {a.title} · ETA D{a.eta}
              </b>
              {a.eta <= o.state.Day && (
                <>
                  <div className="parcel">
                    SKN / SKU {a.sku} · {a.quantity} unit ·{" "}
                    {a.issue ? "Perlu verifikasi insiden" : "Segel utuh"}
                  </div>
                  <button
                    onClick={() => {
                      sound("bell");
                      code(String(a.sku));
                    }}
                  >
                    Pindai kode
                  </button>
                  <label>
                    SKU
                    <input
                      type="number"
                      value={sku}
                      onChange={(e) => code(e.target.value)}
                    />
                  </label>
                  <label>
                    Jumlah
                    <input
                      type="number"
                      value={qty}
                      onChange={(e) => count(e.target.value)}
                    />
                  </label>
                  <button
                    disabled={busy || (!a.issue && (!qty || !sku))}
                    onClick={() => {
                      pose("inspect");
                      action("world/interactions/box/execute", {
                        Order: a.id,
                        SKU: +sku,
                        Qty: +qty,
                        Answer: a.issue ? "report" : "accept",
                      });
                    }}
                  >
                    {a.issue
                      ? "Laporkan selisih"
                      : "Terima dan verifikasi invoice"}
                  </button>
                </>
              )}
            </section>
          ))}
    </>
  );
}
function preview(slots: string[]) {
  const c = asset("desk", 1),
    ctx = c.getContext("2d")!;
  slots.forEach((v, i) => {
    if (!v) return;
    ctx.save();
    ctx.translate(64 + [-17, 16, 23, -6][i], 104 - [29, 17, 27, 18][i]);
    ctx.scale(v.endsWith("R") ? -0.31 : 0.31, 0.31);
    ctx.drawImage(asset("decor", parseInt(v)), -64, -104);
    ctx.restore();
  });
  return c.toDataURL();
}
function Locker() {
  const { data, busy } = useSim(),
    a = data!.office.state,
    [look, change] = useState(a.Look),
    [d, turn] = useState(5),
    [slots, place] = useState(a.Decor);
  const avatar = useGame((g) => g.player.avatar);
  return (
    <>
      <div className="row">
        <img width="96" src={actor(avatar, d, "idle", 0, look).toDataURL()} />
        <button onClick={() => turn([4, 5, 6, 7, 1, 2, 3, 0][d])}>Putar</button>
        <img width="145" src={preview(slots)} />
      </div>
      <div className="row" style={{ flexWrap: "wrap" }}>
        {[
          "Kacamata",
          "Kemeja",
          "Kulit",
          "Kulit gelap",
          "Batik",
          "Rok",
          "Blazer",
          "Warna rambut",
          "ID emas",
          "Sepatu cokelat",
          "Cepol",
          "Tahi lalat",
        ].map((v, i) => (
          <button
            disabled={i === 8 && !a.Badge && !data!.career.profile.Owned["7"]}
            className={look & (1 << i) ? "gold" : ""}
            key={v}
            onClick={() => change(look ^ (1 << i))}
          >
            {v}
          </button>
        ))}
      </div>
      <button
        disabled={busy}
        onClick={() =>
          action("world/character/appearance", { Look: look }, close)
        }
      >
        Simpan tampilan
      </button>
      <h3>Dekorasi · OfficeMart</h3>
      {slots.map((v, i) => (
        <label key={i}>
          Slot {i + 1}
          <select
            value={v.replace("R", "")}
            onChange={(e) =>
              place(slots.map((a, j) => (j === i ? e.target.value : a)))
            }
          >
            <option value="">Kosong</option>
            {data!.career.items
              .filter(
                (it) =>
                  data!.career.profile.Owned[it.ID] &&
                  (["Mug", "Plant", "Decor"].includes(it.Category) ||
                    ["3", "7"].includes(it.ID)),
              )
              .map((it) => (
                <option key={it.ID} value={it.ID}>
                  {it.Name}
                </option>
              ))}
          </select>
          <button
            disabled={!v}
            onClick={() =>
              place(
                slots.map((a, j) =>
                  j !== i ? a : v.endsWith("R") ? v.slice(0, -1) : v + "R",
                ),
              )
            }
          >
            ↻
          </button>
        </label>
      ))}
      <button onClick={() => place(["", "", "", ""])}>Reset meja</button>
      <button
        disabled={busy}
        onClick={() => action("desk/layout", { Decor: slots }, close)}
      >
        Simpan meja
      </button>
    </>
  );
}
