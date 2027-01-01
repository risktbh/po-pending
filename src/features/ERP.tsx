import { useEffect, useState } from "react";
import { Dialog, Search, Select, Empty } from "../components/ui";
import { statuses, priorities, type PurchaseRequest } from "../game/model";
import {
  staff,
  suppliers,
  quote,
  vendors,
  budget,
  dateLabel,
  rp,
} from "../game/data";
import { useGame, useStore, editGame, objective, notify } from "../game/store";
import { useSim, live } from "../api/simulation";
import { scoreOffer } from "../game/scoring";
import { next, transition } from "../game/requests";
import { invite } from "../game/stories";
import { online } from "../api/client";
const sections = [
  "Overview",
  "Purchase Requests",
  "Request for Quotation",
  "Supplier Quotations",
  "Purchase Orders",
  "Approval Center",
  "Goods Receipt",
  "Supplier Evaluation",
];
const groups: string[][] = [
  [],
  [],
  ["Submitted", "In Review", "RFQ"],
  ["RFQ", "Pending Approval"],
  ["Approved", "Completed"],
  ["Pending Approval"],
  ["Approved"],
  ["Completed"],
];
const headings = [
  "PR Number",
  "Request Date",
  "Department",
  "Item",
  "Quantity",
  "Estimated Budget",
  "Priority",
  "Deadline",
  "Status",
];
function row(r: PurchaseRequest) {
  return [
    r.id,
    r.day,
    staff[r.employee].department,
    r.item,
    r.qty,
    r.budget,
    priorities.indexOf(r.priority),
    r.deadline,
    r.status,
  ];
}
export default function ERP() {
  const sim = useSim((s) => s.data),
    day = useGame((g) => g.day),
    minute = useGame((g) => g.minute);
  const requests = useGame((g) => g.requests),
    route = useStore((s) => s.route.ProcureERP),
    step = useGame((g) => g.step);
  const [tab, choose] = useState(0),
    [id, set] = useState(-1),
    [overlay, view] = useState(""),
    [vendor, pick] = useState(0),
    [q, search] = useState(""),
    [status, filter] = useState("All statuses"),
    [priority, limit] = useState("All priorities"),
    [sort, order] = useState(1),
    [page, jump] = useState(0);
  const r = requests[id],
    pending = requests.filter((r) => r.status !== "Completed");
  function detail(i: number) {
    set(i);
    pick(requests[i].vendor ?? vendors[i]);
    editGame((g) => {
      if (!g.stats.reviewed.includes(requests[i].id)) {
        g.stats.reviewed.push(requests[i].id);
        g.player.energy = Math.max(
          0,
          g.player.energy -
            ({ Relaxed: 1, Normal: 3, Challenging: 5 }[g.player.difficulty] ??
              3),
        );
      }
    });
    if (!i) objective(3);
    if (
      requests[i].status === "Pending Approval" ||
      (tab === 5 &&
        requests[i].history.some((v) => v.endsWith("Pending Approval")))
    )
      objective(8);
  }
  useEffect(() => {
    if (route) detail(route.id);
  }, [route]);
  const queueEmpty = !requests.some((v) => v.status === "Pending Approval");
  const rows = requests
    .filter(
      (r) =>
        (!groups[tab].length ||
          groups[tab].includes(r.status) ||
          (tab === 5 &&
            queueEmpty &&
            r.history.some((v) => v.endsWith("Pending Approval")))) &&
        (status === "All statuses" || r.status === status) &&
        (priority === "All priorities" || r.priority === priority) &&
        row(r).join(" ").toLowerCase().includes(q),
    )
    .sort((a, b) => {
      const k = Math.abs(sort) - 1;
      return (
        Math.sign(sort) *
        String(row(a)[k]).localeCompare(String(row(b)[k]), "id", {
          numeric: true,
        })
      );
    });
  const pages = Math.max(1, Math.ceil(rows.length / 6)),
    p = Math.min(page, pages - 1);
  function go(i: number) {
    if (i !== tab) search("");
    choose(i);
    set(-1);
    jump(0);
    filter("All statuses");
    limit("All priorities");
  }
  const selected = sim?.quotes.find(
    (x) => x.product === id && x.supplier === vendor,
  );
  const blocked =
    selected &&
    (r?.status === "Pending Approval" || r?.status === "RFQ") &&
    (selected.validity_day < day
      ? "Penawaran kedaluwarsa. Buka Supplier terms untuk memperbarui harga."
      : r.status === "Pending Approval" &&
          sim?.sessions.some((s) => s.quotation_id === selected.id && live(s))
        ? "Selesaikan negosiasi di OfficeChat sebelum approval."
        : r.status === "Pending Approval" &&
            !selected.delegated &&
            ((minute >= 540 && minute < 620) || (minute >= 870 && minute < 930))
          ? "Pak Bambang rapat sampai " +
            (minute < 620 ? "10.20" : "15.30") +
            ". Tunggu atau cek opsi delegasi di Events."
          : "");
  const submit = (s: PurchaseRequest["status"]) => {
    let ok = false;
    let invitation: string | undefined;
    editGame((g) => {
      ok = transition(g, id, s, vendor);
      if (ok && !online && (s === "Approved" || s === "Rejected")) {
        const key = s === "Approved" ? "dispatch" : "revise";
        if (!g.messages.some((m) => m.key === key && m.topic === r.id))
          invitation = invite(g, key, g.requests[id]);
      }
    });
    if (invitation) notify(invitation, "OfficeChat", "Chat");
    notify(
      ok ? r.id + " → " + s : "Budget tidak cukup.",
      "ProcureERP",
      "Approval",
    );
  };
  return (
    <div className="stack">
      <div className="row">
        {sections.map((v, i) => (
          <button
            key={v}
            className={
              (tab === i ? "green " : "") +
              (step === 8 && i === 5 ? "target" : "")
            }
            onClick={() => go(i)}
          >
            {v}
          </button>
        ))}
      </div>
      {r ? (
        <>
          <div className="row">
            <button onClick={() => set(-1)}>← Back</button>
            <h2>
              {r.id} · {r.item}
            </h2>
            <mark>{r.status}</mark>
          </div>
          <p>
            {staff[r.employee].name} · {staff[r.employee].department} ·{" "}
            {r.priority} · Due {dateLabel(r.deadline)}
          </p>
          <h3>
            {r.qty} units · {rp(r.budget)}
          </h3>
          <b>Approval timeline</b>
          {r.history.map((v, i) => (
            <div key={i}>✓ {v}</div>
          ))}
          <div className="row">
            <button onClick={() => view("Quotation comparison")}>
              Compare quotations
            </button>
            <button onClick={() => view("Purchase order preview")}>
              Preview PO
            </button>
          </div>
          <p>
            {suppliers[vendor].name} · {rp(quote(requests, id, vendor).total)}
          </p>
          <div className="row">
            {next[r.status].map((v) => (
              <button
                disabled={
                  !!blocked && (v === "Approved" || v === "Pending Approval")
                }
                className="gold"
                key={v}
                onClick={() => submit(v)}
              >
                Set {v}
              </button>
            ))}
          </div>
          {blocked && <div className="simWarn">{blocked}</div>}
          {selected?.delegated && (
            <div className="simProfile">Delegasi resmi · Maya</div>
          )}
          <Commercial product={id} vendor={vendor} />
          {tab === 7 && (
            <p>
              Delivery score · {suppliers[vendor].delivery}% · Quality{" "}
              {suppliers[vendor].quality}%
            </p>
          )}
          {overlay && (
            <Dialog title={overlay} close={() => view("")}>
              {overlay.startsWith("Q") ? (
                <div className="stack">
                  <small>
                    Score / 100 · Price 40% · Quality 30% · Delivery 20% ·
                    Rating 10%
                  </small>
                  {[0, 1, 2].map((offset) => {
                    const i = (vendors[id] + offset) % suppliers.length;
                    return (
                      <button
                        key={i}
                        disabled={[
                          "Pending Approval",
                          "Approved",
                          "Completed",
                        ].includes(r.status)}
                        className={vendor === i ? "green" : ""}
                        onClick={() => {
                          pick(i);
                          view("");
                        }}
                      >
                        {suppliers[i].name} · {rp(quote(requests, id, i).total)}{" "}
                        · {suppliers[i].terms} · Score{" "}
                        {scoreOffer(
                          quote(requests, id, i).total,
                          r.budget,
                          suppliers[i],
                        )}
                        {sim &&
                          " · " +
                            (sim.quotes.find(
                              (q) => q.product === id && q.supplier === i,
                            )?.lead_time_days ?? "—") +
                            " days"}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <>
                  <h2>
                    PO-{1001 + id} · {r.id}
                  </h2>
                  <p>
                    {suppliers[vendor].name} · {suppliers[vendor].terms}
                  </p>
                  {r.item} × {r.qty} · {rp(quote(requests, id, vendor).total)}
                </>
              )}
            </Dialog>
          )}
        </>
      ) : !tab ? (
        <>
          <h2>Procurement overview</h2>
          <div className="row">
            <button onClick={() => go(1)}>Total PR · {requests.length}</button>
            <button
              onClick={() => {
                go(1);
                filter("Submitted");
              }}
            >
              Submitted ·{" "}
              {requests.filter((r) => r.status === "Submitted").length}
            </button>
            <button onClick={() => go(5)}>
              Pending approvals ·{" "}
              {requests.filter((r) => r.status === "Pending Approval").length}
            </button>
            <button onClick={() => go(6)}>
              Active PO ·{" "}
              {requests.filter((r) => r.status === "Approved").length}
            </button>
          </div>
          <b>
            Available {rp(sim?.budget.available_budget ?? budget(requests))} ·{" "}
            {pending.length} pending requests
          </b>
          <h3>Upcoming deadlines</h3>
          {pending
            .sort((a, b) => a.deadline - b.deadline)
            .slice(0, 5)
            .map((r) => (
              <button key={r.id} onClick={() => detail(requests.indexOf(r))}>
                {dateLabel(r.deadline)} · {r.id} · {r.item}
              </button>
            ))}
        </>
      ) : (
        <>
          <div className="row">
            <Search
              key={tab}
              on={(v) => {
                search(v);
                jump(0);
              }}
            />
            <Select
              label="Status"
              items={["All statuses", ...statuses]}
              value={status}
              on={filter}
            />
            <Select
              label="Priority"
              items={["All priorities", ...priorities]}
              value={priority}
              on={limit}
            />
          </div>
          {tab === 5 && queueEmpty && <p>Queue clear · Approval history</p>}
          <div className="overflow-auto">
            <table>
              <thead>
                <tr>
                  {headings.map((v, i) => (
                    <th key={v}>
                      <button
                        onClick={() => order(sort === i + 1 ? -sort : i + 1)}
                      >
                        {v}
                        {Math.abs(sort) === i + 1
                          ? sort > 0
                            ? " ↑"
                            : " ↓"
                          : ""}
                      </button>
                    </th>
                  ))}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(p * 6, p * 6 + 6).map((r) => (
                  <tr key={r.id}>
                    <td>
                      <button onClick={() => detail(requests.indexOf(r))}>
                        {r.id}
                      </button>
                    </td>
                    <td>{dateLabel(r.day)}</td>
                    <td>{staff[r.employee].department}</td>
                    <td>{r.item}</td>
                    <td>{r.qty}</td>
                    <td>{rp(r.budget)}</td>
                    <td>{r.priority}</td>
                    <td>{dateLabel(r.deadline)}</td>
                    <td>
                      <mark>{r.status}</mark>
                    </td>
                    <td>
                      <button
                        className={step === 8 && tab === 5 ? "target" : ""}
                        onClick={() => detail(requests.indexOf(r))}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!rows.length && <Empty>No matching requests</Empty>}
          <div className="row">
            <button disabled={!p} onClick={() => jump(p - 1)}>
              Previous
            </button>
            {p + 1} / {pages}
            <button disabled={p + 1 >= pages} onClick={() => jump(p + 1)}>
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
}

import { Commercial } from "./Simulation";
