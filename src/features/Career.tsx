import { useState } from "react";
import { create } from "zustand";
import { Avatar, Dialog } from "../components/ui";
import { useGame, useStore } from "../game/store";
import { rp } from "../game/data";
import { useSim } from "../api/simulation";
import { simAction, useCloud } from "../api/sync";
import type { Career, Score, Item } from "../api/career";
import { levelProgress } from "./levelProgress";
import "./career.css";

const useOffice = create<{ tab: string }>(() => ({ tab: "" }));
export function openCareer(tab = "My Career") {
  useOffice.setState({ tab });
  useSim.setState({ center: false, error: "" });
}
const endingText: Record<string, string> = {
  "Corporate Legend":
    "Dari RFQ pertama sampai rapat direksi, caramu bekerja jadi bahan pelatihan angkatan baru.",
  "The Executive":
    "Kini kamu menyusun strategi pengadaan perusahaan. Pak Bambang meminta satu hal lagi, yaitu presentasi untuk Senin pagi.",
  "The People\'s Leader":
    "Tim bisa membagi tugas dan menyelesaikan pekerjaan tanpa menunggu instruksi berikutnya.",
  "The Master Negotiator":
    "Para pemasok ingat caramu menjaga hubungan sambil menawar harga.",
  "The Honest Employee":
    "Kamu menolak titipan pribadi dan menjaga kepercayaan tim.",
  "The Budget Hero":
    "Bu Ratna mengirim rekap penghematan. Komitmen terpenuhi, dan masih ada ruang di anggaran.",
  "The Balanced Professional":
    "Kerja selesai dan energi terjaga. Akhir pekan ini laptop bisa tinggal di kantor.",
  "Corporate Survivor":
    "Kamu menutup catatan perbaikan dan kembali memenuhi sasaran tim.",
  "Time for a Break":
    "Kamu memilih jeda dan menyerahkan tugas sebelum beristirahat.",
  "A New Beginning":
    "Setelah beberapa kali evaluasi, HR dan kamu menyepakati awal baru di luar tim ini.",
  "Langkah Berikutnya":
    "Periode ini selesai. Simpan pelajarannya untuk karier berikutnya.",
};
const pages = [
  "My Career",
  "Career Path",
  "Skills",
  "Missions",
  "Reviews",
  "Achievements",
  "My Wallet",
  "OfficeMart",
  "History",
  "Team Management",
  "Strategic Sourcing",
];
function Pixel({
  kind,
  color = "#ffbf54",
  index = 0,
}: {
  kind: string;
  color?: string;
  index?: number;
}) {
  const path: Record<string, string> = {
    Mug: "M2 6h10v2h3v5h-3v2H3v-2H2z M12 9v3h2V9z M5 1h1v3H5z M8 2h1v2H8z",
    Plant: "M6 2h4v6h2V5h2v5H9v2h3v3H4v-3h3v-2H2V6h2v2h2z",
    Decor: "M2 3h12v10H2z M4 5v6h8V5z M7 5h1v3h3v1H7z",
    Accessory:
      "M1 5h14v7H1z M3 7h2v1H3z M7 7h2v1H7z M11 7h2v1h-2z M4 10h8v1H4z",
    Outfit: "M1 5l4-3h1v2h4V2h1l4 3v4h-3v6H4V9H1z",
    Avatar: "M4 2h8v2h2v7h-2v2h-2v2H6v-2H4v-2H2V4h2z M5 6v2h1V6z M10 6v2h1V6z",
    Cursor: "M3 1v13l3-3 3 4 2-1-3-5h5z",
    Theme: "M1 2h14v12H1z M3 6v6h10V6z",
    Wallpaper: "M1 3h14v10H1z M2 11l4-5 3 3 2-2 3 4z",
    Badge: "M5 1h6v2h2v2h2v5h-3v5l-4-2-4 2v-5H1V5h2V3h2z",
  };
  return (
    <svg
      width="35"
      height="35"
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d={path[kind] ?? path.Badge}
        fill={color}
        stroke="#312942"
        strokeWidth=".8"
      />
      {kind === "Badge" && (
        <path
          d={
            [
              "M5 6h6v2H5zM7 4h2v6H7z",
              "M5 5h6v4H5z",
              "M4 6h2v2h2V6h2V4h2v3h-2v2H8v2H6V9H4z",
            ][index % 3]
          }
          fill="#603848"
        />
      )}
    </svg>
  );
}
export function CareerKey({ data: d }: { data: Career }) {
  const p = d.profile;
  return (
    <button
      className="careerKey"
      title={
        "My Career · " +
        p.XP +
        " XP · " +
        d.missions.slice(0, 3).filter((m) => m.Done).length +
        "/3 missions"
      }
      onClick={() => openCareer()}
    >
      <b key={p.Level}>Lv. {p.Level}</b>
      <progress {...levelProgress(d)} />
    </button>
  );
}
export function CareerWindow() {
  const tab = useOffice((s) => s.tab),
    d = useSim((s) => s.data?.career),
    minute = useGame((g) => g.minute);
  if (!tab || !d || minute >= 1020) return null;
  return (
    <Dialog
      title="PeopleOS · PT Sinar Karya Nusantara"
      close={() => openCareer("")}
    >
      <CareerPanel data={d} initial={tab} />
    </Dialog>
  );
}
export function ScoreCard({ score: s }: { score: Score }) {
  return (
    <div className="careerScore">
      <div className="row">
        <strong className="gradeStamp">{s.Grade}</strong>
        <div className="grow">
          <b>
            {s.Total < 0 ? "Belum ada data" : s.Total.toFixed(2) + " / 100"} ·{" "}
            {s.Evidence} PO
          </b>
          <div>
            Realisasi {rp(s.Savings)} · {s.Open} PR terbuka
          </div>
        </div>
      </div>
      <p>{s.Feedback}</p>
      {s.Metrics.map((m) => (
        <details key={m.Name}>
          <summary>
            {m.Name} · {m.Samples ? m.Score.toFixed(1) : "N/A"}{" "}
            <progress max="100" value={m.Score} />
          </summary>
          <small>
            {m.Explanation} · {m.Raw.toFixed(2)}% / {m.Target}% · bobot{" "}
            {m.Weight}% · kontribusi {m.Contribution.toFixed(2)} · {m.Samples}{" "}
            bukti {m.Sources?.join(", ")}
          </small>
        </details>
      ))}
    </div>
  );
}
function Checks({ list }: { list: Career["checks"] }) {
  return (
    <div className="checkList">
      {list?.map((c) => (
        <span key={c.Label}>
          {c.Value >= c.Target ? "✓" : "○"} {c.Label} ·{" "}
          {c.Value < 0 ? "N/A" : +c.Value.toFixed(2)}/{c.Target}
        </span>
      )) ?? "Puncak karier"}
    </div>
  );
}
function Desk({ d, preview }: { d: Career; preview?: Item }) {
  const p = useGame((g) => g.player);
  return (
    <div className="pixelDesk">
      <Avatar
        id={
          d.profile.Equipped.Avatar
            ? Number(d.profile.Equipped.Avatar) % 8
            : p.avatar
        }
        size={54}
      />
      {d.items
        .filter(
          (i) =>
            i.ID === preview?.ID ||
            (i.Category !== preview?.Category &&
              d.profile.Equipped[i.Category] === i.ID),
        )
        .map((i) => (
          <span key={i.ID} title={i.Name}>
            <Pixel kind={i.Category} color={i.Color} index={+i.ID} />
          </span>
        ))}
    </div>
  );
}
export function CareerPanel({
  data: d,
  summary = false,
  initial = "My Career",
}: {
  data: Career;
  summary?: boolean;
  initial?: string;
}) {
  const p = d.profile,
    player = useGame((g) => g.player),
    requests = useGame((g) => g.requests),
    { busy, error, data } = useSim(),
    slots = useCloud((s) => s.slots),
    reduced = useStore((s) => s.settings.reduced);
  const [tab, go] = useState(summary ? "Reviews" : initial),
    [filter, show] = useState("All"),
    [rarity, rare] = useState("All"),
    [max, price] = useState(""),
    [preview, see] = useState<Item>(),
    [selected, select] = useState(""),
    [member, assign] = useState("1"),
    [request, pick] = useState(""),
    [plan, confirm] = useState<{ text: string; path: string; body: object }>(),
    [expanded, expand] = useState(!summary);
  const ask = (text: string, path: string, body = {}) =>
    confirm({ text, path, body });
  const free = [1, 2, 3].find((x) => !slots.some((v) => v.slot_number === x));
  const rev = (d.reviews.find((x) => x.id === selected) ?? d.reviews[0])
    ?.report;
  const latest = d.history.find((h) => h.kind === "promotion");
  const done = p.Closed >= p.Day;
  const actions = pages.filter(
    (_, i) =>
      i < 9 ||
      (p.Tier >= 4 &&
        (i === 9
          ? p.Path === "Management"
          : p.Path === "Specialist" || p.Skills["25"])),
  );
  const categories = (arr: string[]) => (
    <select
      aria-label="Category"
      value={filter}
      onChange={(e) => show(e.target.value)}
    >
      {["All", ...new Set(arr)].map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  );
  const missions = d.missions.map((m, i) => (
    <div key={m.ID} className="peopleLine">
      <b>
        {m.Done ? "✓ " : ""}
        {m.Name}
      </b>{" "}
      · {Math.min(m.Count, m.Target)}/{m.Target} · +{m.XP} XP{" "}
      <small>
        {i < 3 ? "Daily" : "Weekly"} · D{m.End} {m.Done ? "· credited" : ""}
      </small>
      {m.ID === "break" && !m.Done && !done && (
        <button
          onClick={() =>
            ask(
              "Ganti dengan target energi akhir hari >30?",
              "missions/break/refresh",
            )
          }
        >
          Refresh 1×
        </button>
      )}
    </div>
  ));
  return (
    <div className={"people " + (reduced ? "still" : "")}>
      {summary && (
        <>
          <div className="peopleLine">
            <b>
              {d.title} · Lv. {p.Level} · {p.XP} XP
            </b>
            <br />
            Stress {data?.state.stress} ·{" "}
            {d.missions.slice(0, 3).filter((m) => m.Done).length}/3 missions ·{" "}
            {rev?.period} {rev?.score.Grade}{" "}
            {rev?.pay && " · Gajian " + rp(rev.pay.net)}
          </div>
          {p.Endings?.length > 0 && (
            <section className="certificate">
              <Desk d={d} />
              <h2>{p.Endings[0]}</h2>
              <p>{endingText[p.Endings[0]]}</p>
              <b>
                KPI akhir · {d.final[0]?.score.Grade}{" "}
                {d.final[0]?.score.Total >= 0 &&
                  d.final[0].score.Total.toFixed(2)}
              </b>
              {p.Endings.slice(1).join(" · ")}
              <p>
                {player.name} · {p.Day} hari · {p.Counts.complete || 0} PO ·{" "}
                {p.Counts.deal || 0} deal · {rp(p.Counts.saved || 0)} hemat ·
                integritas {player.integrity}
              </p>
              <p>
                Gaji {rp(p.SalaryTotal)} · saldo {rp(p.Wallet)} ·{" "}
                {Object.keys(p.Badges).length} lencana
              </p>
              <p>
                Dimas · Terima kasih sudah satu tim. File serah terima jangan
                dinamai FINAL_revisi_terakhir lagi, ya!
              </p>
              {free ? (
                <button
                  className="gold"
                  disabled={busy}
                  onClick={() =>
                    ask(
                      "Mulai Standard baru di slot " +
                        free +
                        "? Karier lama tetap tersimpan.",
                      "career/new-game-plus",
                      { Confirm: true, Slot: free },
                    )
                  }
                >
                  New Game Plus · Slot {free}
                </button>
              ) : (
                <p>Semua slot terisi.</p>
              )}
            </section>
          )}
          {p.Mode === "legacy" && p.Closed === 30 && (
            <button
              onClick={() =>
                ask(
                  "Lanjutkan save 30 hari ini tanpa batas?",
                  "career/continue-endless",
                  { Confirm: true },
                )
              }
            >
              Continue Endless
            </button>
          )}
          <button onClick={() => expand(!expanded)}>
            {expanded ? "Hide career" : "Review & OfficeMart"}
          </button>
        </>
      )}
      {latest && latest.day === p.Day && (
        <div className="promoted">
          <Pixel kind="Badge" />
          <b>
            Promosi · {latest.detail.old} → {latest.detail.new}
          </b>{" "}
          · {rp(latest.detail.next)} (+
          {Math.round(100 * (latest.detail.next / latest.detail.salary - 1))}%)
          <br />
          {d.jobs[p.Tier].Work}
        </div>
      )}
      {error && (
        <button
          className="simError"
          onClick={() => useSim.setState({ error: "" })}
        >
          {error} ×
        </button>
      )}
      {plan && (
        <div className="simWarn confirmCareer" role="alert">
          {plan.text}{" "}
          <button
            className="gold"
            disabled={busy}
            onClick={() => {
              simAction(plan.path, plan.body);
              confirm(undefined);
            }}
          >
            Confirm
          </button>
          <button onClick={() => confirm(undefined)}>Cancel</button>
        </div>
      )}
      {expanded && (
        <div className="peopleLayout">
          <nav>
            {actions.map((v, i) => (
              <button
                className={v === tab ? "green" : ""}
                key={v}
                onClick={() => {
                  go(v);
                  show("All");
                  rare("All");
                  confirm(undefined);
                }}
              >
                <Pixel
                  kind={
                    [
                      "Avatar",
                      "Badge",
                      "Plant",
                      "Accessory",
                      "Theme",
                      "Badge",
                      "Mug",
                      "Decor",
                      "Theme",
                      "Avatar",
                      "Accessory",
                    ][i]
                  }
                  index={i}
                />
                {v}
              </button>
            ))}
          </nav>
          <div key={tab} className="peopleBody">
            <h2>
              {tab}{" "}
              <small>
                D{p.Day} · {p.Mode} · {p.Points} SP
              </small>
            </h2>
            {tab === "My Career" && (
              <>
                <div className="employeeID">
                  <Desk d={d} />
                  <h2>
                    {player.name} · {d.title}
                  </h2>
                  <small>
                    {player.id} · {p.Path || "Procurement"} ·{" "}
                    {rp(d.jobs[p.Tier].Salary)}/bulan
                  </small>
                  <div>
                    Level {p.Level} · {p.XP} XP ·{" "}
                    {p.Level === 50
                      ? "MAX"
                      : d.next - p.XP + " XP to next level"}
                  </div>
                  <progress {...levelProgress(d)} />
                  <p>
                    Integritas {player.integrity} · Reputasi {player.reputation}{" "}
                    · {Object.keys(p.Skills).length} skill
                  </p>
                </div>
                {p.Warning && (
                  <div className="simWarn">
                    <b>
                      {p.Warning} · D{p.WarningDay + 10}
                    </b>
                    <p>
                      {d.history.find((h) => h.kind === "warning")?.detail.body}
                    </p>
                    {p.Counts.complete - (p.Counts.beforePlan || 0) || 0}/2 PO ·{" "}
                    <button
                      onClick={() =>
                        ask(
                          "Konsultasi Dimas · 20m",
                          "career/improvement-plan/objectives/mentor/submit",
                        )
                      }
                    >
                      Review perbaikan
                    </button>
                  </div>
                )}
                {p.Counts.strain >= 2 && (
                  <button
                    onClick={() =>
                      ask(
                        "Pilih jeda karier bila stres berlanjut?",
                        "career/break",
                        { Confirm: true },
                      )
                    }
                  >
                    Career break
                  </button>
                )}
                <h3>Misi hari ini</h3>
                {missions.slice(0, 3)}
                <h3>Promosi berikutnya · {p.Decision?.replaceAll("_", " ")}</h3>
                <Checks list={d.checks} />
                {p.Skills["17"] && (
                  <button
                    onClick={() =>
                      ask("Perkenalan supplier · 15m", "career/network")
                    }
                  >
                    Networking
                  </button>
                )}
                {data?.orders
                  .filter(
                    (o) =>
                      o.verified &&
                      !d.history.some(
                        (h) =>
                          h.kind === "evaluation" && h.entity === o.po_number,
                      ),
                  )
                  .map((o) => (
                    <button
                      key={o.po_number}
                      onClick={() =>
                        ask(
                          "Evaluasi dokumen " + o.po_number + " · 12m",
                          "career/evaluate",
                          { Request: o.po_number },
                        )
                      }
                    >
                      Evaluate {o.po_number}
                    </button>
                  ))}
              </>
            )}
            {tab === "Career Path" && (
              <>
                <Checks list={d.checks} />
                <p>
                  Evaluasi Jumat · minimal 2 PO selesai dalam periode. Pilih
                  jalur setelah Senior.
                </p>
                <div className="peopleGrid">
                  {["Management", "Specialist"].map((v, i) => (
                    <div key={v} className="peopleTile">
                      <Pixel kind={i ? "Accessory" : "Avatar"} />
                      <b>{v}</b>
                      <small>
                        {i
                          ? "Skill #7 · Analisis portofolio, kontrak dan risiko pemasok"
                          : "Skill #22 · Delegasi review, bimbing staf dan atur beban tim"}
                      </small>
                      <button
                        disabled={
                          p.Tier < 3 ||
                          p.Path === v ||
                          !!p.Changed ||
                          (!!p.Path && p.Counts.reviewDay !== p.Day)
                        }
                        onClick={() =>
                          ask("Pilih jalur " + v + "?", "career/select-path", {
                            Path: v,
                            Confirm: true,
                          })
                        }
                      >
                        {p.Path === v ? "Selected" : "Choose " + v}
                      </button>
                    </div>
                  ))}
                </div>
                {p.Path && !p.Changed && (
                  <button
                    disabled={p.Day % 5 !== 0}
                    onClick={() =>
                      ask(
                        "Ajukan satu kali perubahan karier?",
                        "career/request-review",
                      )
                    }
                  >
                    Review jalur · Jumat
                  </button>
                )}
                {d.jobs.map((j, i) => (
                  <div
                    key={i}
                    className={i === p.Tier ? "simProfile" : "peopleLine"}
                  >
                    <b>
                      Lv. {j.Level} · {j.Title} {j.Expert && " / " + j.Expert}
                    </b>
                    <small>
                      {rp(j.Salary)} · {j.Work}
                    </small>
                  </div>
                ))}
              </>
            )}
            {tab === "Missions" && missions}
            {tab === "Skills" && (
              <>
                <p>
                  Setiap simpul membutuhkan 1 SP dan skill sebelumnya di jalur
                  yang sama.
                </p>
                <div className="skillRows">
                  {d.skills.map((v) => {
                    const own = p.Skills[v.ID],
                      locked =
                        (!!v.Requires && !p.Skills[v.Requires]) ||
                        p.Level < v.Level ||
                        !p.Points;
                    return (
                      <button
                        key={v.ID}
                        className={own ? "green" : locked ? "locked" : "gold"}
                        disabled={!!own || locked || done}
                        onClick={() =>
                          ask(
                            v.Name + " · gunakan 1 SP?",
                            "skills/" + v.ID + "/unlock",
                          )
                        }
                      >
                        <Pixel kind="Badge" index={+v.ID} />
                        <small>
                          {v.Branch} · #{v.ID}
                        </small>
                        <b>
                          {own ? "✓ " : ""}
                          {v.Name}
                        </b>
                        <small>
                          Lv. {v.Level} {v.Requires && "← #" + v.Requires}
                        </small>
                        {v.Effect}
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={() =>
                    ask(
                      "Kembalikan poin untuk Rp100.000? Cooldown 20 hari.",
                      "skills/respec",
                    )
                  }
                >
                  Reset skills
                </button>
              </>
            )}
            {tab === "Reviews" && (
              <>
                <select
                  aria-label="Review period"
                  value={selected}
                  onChange={(e) => select(e.target.value)}
                >
                  <option value="">Latest review</option>
                  {d.reviews.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.report.period} · D{v.report.day}
                    </option>
                  ))}
                </select>
                {rev ? (
                  <>
                    <div className="row">
                      <Avatar id={0} />
                      <b>
                        {rev.period} · D{rev.from}–{rev.day} · Lv. {rev.level} ·
                        +{rev.xp} XP
                      </b>
                    </div>
                    <ScoreCard score={rev.score} />
                    <p>
                      Periode lalu {rev.previous[0]?.score?.toFixed(2) ?? "N/A"}{" "}
                      · energi {rev.state.energy} · stres {rev.state.stress}
                    </p>
                    {rev.period === "Daily" && (
                      <p>
                        PR ditinjau {rev.reviewed} · Penawaran masuk{" "}
                        {rev.quotes} · Masalah selesai {rev.resolved}
                      </p>
                    )}
                    {rev.activity
                      ?.map((v) => v.reward + " ×" + v.n)
                      .join(" · ")}
                    {rev.pay && <pre>{rev.pay.body}</pre>}
                    {rev.decision && (
                      <>
                        <h3>{rev.decision.replaceAll("_", " ")}</h3>
                        <Checks list={rev.checks ?? null} />
                      </>
                    )}
                    {rev.ranking && (
                      <>
                        <h3>Ranking · sebelumnya #{rev.previousRank || "—"}</h3>
                        {rev.ranking.map((v, i) => (
                          <div
                            key={v.Name}
                            className={
                              v.Name === "You" ? "simProfile" : "peopleLine"
                            }
                          >
                            #{i + 1} {v.Name} · {v.Dept} ·{" "}
                            {v.Score < 0 ? "N/A" : v.Score.toFixed(1)} ·
                            integritas {v.Integrity}
                          </div>
                        ))}
                      </>
                    )}
                  </>
                ) : (
                  <ScoreCard score={d.score} />
                )}
              </>
            )}
            {tab === "Achievements" && (
              <>
                <div className="row">
                  <b>
                    {Object.keys(p.Badges).length}/{d.badges.length} ·{" "}
                    {2 * Object.keys(p.Badges).length}%
                  </b>
                  {categories(d.badges.map((b) => b.Category))}
                  <select value={rarity} onChange={(e) => rare(e.target.value)}>
                    {["All", "Common", "Rare", "Epic", "Unlocked"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </div>
                <div className="peopleGrid">
                  {d.badges.map((b, i) => {
                    const day = p.Badges[i + 1],
                      secret = !day && b.Category === "Secret",
                      grade =
                        b.Target >= 25
                          ? "Epic"
                          : b.Target >= 5 || i >= 46
                            ? "Rare"
                            : "Common";
                    if (
                      (filter !== "All" && filter !== b.Category) ||
                      (rarity !== "All" &&
                        rarity !== grade &&
                        !(rarity === "Unlocked" && day))
                    )
                      return null;
                    return (
                      <div className="peopleTile" key={i}>
                        <Pixel
                          kind="Badge"
                          color={day ? "#ffc757" : "#a4a1ad"}
                          index={i}
                        />
                        <b>{secret ? "???" : b.Name}</b>
                        <small>{secret ? "Rahasia kantor" : b.Goal}</small>
                        <progress
                          max={b.Target}
                          value={day ? b.Target : p.Counts[b.Key] || 0}
                        />
                        <small>
                          {grade} · {day ? "D" + day : "Locked"} · +{d.badgeXP}{" "}
                          XP
                        </small>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            {tab === "My Wallet" && (
              <>
                <div className="walletCard">
                  PERSONAL · {player.id}
                  <h2>{rp(p.Wallet)}</h2>Gaji {rp(p.SalaryTotal)} · bonus{" "}
                  {rp(p.BonusTotal)} · pengeluaran {rp(p.Spent)}
                  <p>
                    Akrual {rp(p.Accrued)} · gajian setiap 20 hari atau akhir
                    Quick Demo.
                  </p>
                  <label>
                    <input
                      type="checkbox"
                      checked={p.Expenses}
                      disabled={done || busy}
                      onChange={(e) =>
                        simAction("wallet/preferences", {
                          Enabled: e.target.checked,
                        })
                      }
                    />{" "}
                    Biaya rutin {rp(d.expenses)}/bulan
                  </label>
                </div>
                {d.reviews
                  .filter((v) => v.report.pay)
                  .map((v) => (
                    <details key={v.id}>
                      <summary>Slip D{v.report.day}</summary>
                      <pre>{v.report.pay?.body}</pre>
                    </details>
                  ))}
                {d.income.map((v) => (
                  <div key={v.id} className="peopleLine">
                    D{v.day} · {v.kind.replaceAll("_", " ")} · {rp(v.amount)}
                    <small>Saldo {rp(v.balance)}</small>
                  </div>
                ))}
              </>
            )}
            {tab === "OfficeMart" && (
              <>
                <Desk d={d} preview={preview} />
                <div className="row">
                  <b>Personal · {rp(p.Wallet)}</b>
                  {categories([...d.items.map((i) => i.Category), "Owned"])}
                  <input
                    aria-label="Maximum price"
                    type="number"
                    placeholder="Max Rp"
                    value={max}
                    onChange={(e) => price(e.target.value)}
                  />
                </div>
                <div className="peopleGrid">
                  {d.items
                    .filter(
                      (i) =>
                        (filter === "All" ||
                          filter === i.Category ||
                          (filter === "Owned" && p.Owned[i.ID])) &&
                        (!max || i.Price <= +max),
                    )
                    .map((i) => {
                      const own = p.Owned[i.ID],
                        on = p.Equipped[i.Category] === i.ID;
                      return (
                        <div key={i.ID} className="peopleTile">
                          <button onClick={() => see(i)} title="Preview">
                            <Pixel
                              kind={i.Category}
                              color={i.Color}
                              index={+i.ID}
                            />
                            {i.Name}
                          </button>
                          <small>
                            {i.Rarity} · {i.Category}
                          </small>
                          {own ? (
                            <button
                              className={on ? "green" : ""}
                              disabled={busy}
                              onClick={() => {
                                see(undefined);
                                simAction(
                                  "inventory/" +
                                    i.ID +
                                    (on ? "/unequip" : "/equip"),
                                );
                              }}
                            >
                              {on ? "Unequip" : "Equip"} {i.Name}
                            </button>
                          ) : (
                            <button
                              disabled={!i.Price || i.Price > p.Wallet || busy}
                              onClick={() =>
                                ask(
                                  "Beli " +
                                    i.Name +
                                    " · " +
                                    rp(i.Price) +
                                    " dari saldo pribadi?",
                                  "shop/items/" + i.ID + "/purchase",
                                )
                              }
                            >
                              {i.Price
                                ? "Buy " + rp(i.Price)
                                : "Employee of the Month"}
                            </button>
                          )}
                        </div>
                      );
                    })}
                </div>
              </>
            )}
            {tab === "History" && (
              <>
                {p.Past?.map((v, i) => (
                  <p key={i}>{v}</p>
                ))}
                {d.history.map((h) => (
                  <div className="peopleLine" key={h.id}>
                    D{h.day} · {h.kind} ·{" "}
                    {h.detail.Name ||
                      h.detail.body ||
                      h.detail.new ||
                      h.detail.strategy ||
                      h.entity}{" "}
                    {h.detail.projection &&
                      " · proyeksi " + rp(h.detail.projection)}
                  </div>
                ))}
                <h3>XP ledger</h3>
                {d.ledger.map((l) => (
                  <div key={l.id}>
                    D{l.day} · {l.reward} · +{l.amount} XP
                  </div>
                ))}
              </>
            )}
            {tab === "Team Management" && (
              <>
                <p>
                  Review administratif saja · {p.Counts.team || 0} tugas selesai
                </p>
                {d.team.map((m) => (
                  <div className="peopleLine" key={m.id}>
                    <button
                      className={member === m.id ? "green" : ""}
                      onClick={() => assign(m.id)}
                    >
                      {m.name}
                    </button>{" "}
                    Skill {m.skill} · stres {m.stress} · beban {m.load}/3{" "}
                    {p.Skills["23"] && m.duration + "m"}
                    <button
                      disabled={!m.available}
                      onClick={() =>
                        ask(
                          "Mentor " + m.name + " · 20m",
                          "team/members/" + m.id + "/mentor",
                        )
                      }
                    >
                      Mentor
                    </button>
                  </div>
                ))}
                <select value={request} onChange={(e) => pick(e.target.value)}>
                  <option value="">Pilih PR</option>
                  {requests
                    .filter(
                      (v) => !["Completed", "Approved"].includes(v.status),
                    )
                    .map((v) => (
                      <option key={v.id}>{v.id}</option>
                    ))}
                </select>
                {[0, 1].map((n) => (
                  <button
                    disabled={!request}
                    key={n}
                    onClick={() =>
                      ask("Delegasi " + request + "?", "team/assignments", {
                        Member: member,
                        Request: request,
                        Priority: n,
                      })
                    }
                  >
                    {n ? "Prioritas" : "Delegasi"}
                  </button>
                ))}
                {p.Tasks?.map((a) => (
                  <p key={a.ID}>
                    {a.Request} · {d.team[+a.Member - 1].name} · {a.Status}{" "}
                    {a.Status === "Pending" && (
                      <button
                        onClick={() =>
                          simAction("team/assignments/" + a.ID + "/reassign", {
                            Member: member,
                          })
                        }
                      >
                        Reassign
                      </button>
                    )}
                  </p>
                ))}
              </>
            )}
            {tab === "Strategic Sourcing" && (
              <>
                <p>Biaya aktual · tepat waktu · kualitas</p>
                {d.portfolio.map((v) => (
                  <p key={v.company_name}>
                    {v.company_name} · {rp(v.spend)} · {v.reliability}% ·{" "}
                    {v.quality}
                  </p>
                ))}
                {d.projects.map((v, i) => (
                  <div key={v} className="peopleLine">
                    <b>{v}</b>
                    {p.Project === String(i + 1) ? (
                      ["Dual source", "Consolidate"].map((s) => (
                        <button
                          key={s}
                          onClick={() =>
                            ask(
                              "Kirim proyeksi · 35m",
                              "specialist/projects/" + (i + 1) + "/submit",
                              { Strategy: s },
                            )
                          }
                        >
                          {s} ·{" "}
                          {s === "Consolidate"
                            ? "Hemat lebih besar, risiko tinggi"
                            : "Risiko rendah"}
                        </button>
                      ))
                    ) : (
                      <button
                        disabled={!!p.Project}
                        onClick={() =>
                          ask(
                            v + " · 20m",
                            "specialist/projects/" + (i + 1) + "/start",
                          )
                        }
                      >
                        Mulai
                      </button>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
