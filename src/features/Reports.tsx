import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { http, queries, explain } from "../api/client";
import { activeSave } from "../api/sync";
import { useGame } from "../game/store";
import { transactions, budget, rp, suppliers } from "../game/data";
import type { AppId } from "../game/model";
import { useSim } from "../api/simulation";
import { ScoreCard } from "./Career";
export default function Reports({ app }: { app: AppId }) {
  const career = useSim((s) => s.data?.career);
  const sid = activeSave();
  const report = useQuery(
    {
      queryKey: [sid, "reports", app],
      enabled: !!sid,
      queryFn: async ({ signal }) => {
        const fetch = async (path: string) =>
          (await http.get("saves/" + sid + "/" + path, { signal })).data.data;
        const funds = z
          .object({
            total_budget: z.number(),
            available_budget: z.number(),
            committed_amount: z.number(),
            spent_amount: z.number(),
          })
          .parse(await fetch("finance/budget"));
        const kpi =
          app === "Analytics"
            ? z
                .object({
                  total: z.number(),
                  completed: z.number(),
                  reputation: z.number(),
                })
                .parse(await fetch("analytics/performance"))
            : null;
        return { funds, kpi };
      },
    },
    queries,
  );
  const funds = report.data?.funds,
    kpi = report.data?.kpi;
  const requests = useGame((g) => g.requests),
    p = useGame((g) => g.player),
    tx = transactions(requests),
    available = funds?.available_budget ?? budget(requests);
  if (report.isError)
    return (
      <button onClick={() => report.refetch()}>
        {explain(report.error)} Retry
      </button>
    );
  if (report.isLoading) return <progress />;
  const total = (rows: typeof tx) =>
      rows.reduce((sum, t) => sum + t.order.total, 0),
    paid = tx.filter((t) => t.paid);
  if (app === "Analytics")
    return (
      <div className="stack">
        <Extras app="Analytics" />
        {career ? (
          <ScoreCard score={career.score} />
        ) : (
          <>
            <h2>Monthly KPI · Demo data</h2>
            {Object.entries({
              "Cost Saving": 12,
              "On-Time Delivery": 94,
              "Budget Utilization": Math.round(
                100 * (1 - available / 150000000),
              ),
              "Supplier Performance": 87,
              "Purchase Request Completion": Math.round(
                (100 * (kpi?.completed ?? paid.length)) /
                  (kpi?.total ?? requests.length),
              ),
              "Employee Reputation": kpi?.reputation ?? p.reputation,
              Integrity: p.integrity,
              "Monthly KPI": 83,
            }).map(([name, value], i) => (
              <label
                key={name}
                title={
                  [
                    "Discount vs estimate",
                    "Deliveries before deadline",
                    "Committed and paid share",
                    "Average vendor score",
                    "Completed requests",
                    "Employee trust score",
                    "Policy compliance",
                    "Monthly target attainment",
                  ][i]
                }
              >
                {name} · {value}%<progress max={100} value={value} />
              </label>
            ))}
          </>
        )}
      </div>
    );
  return (
    <div className="stack">
      <h2>Budget ledger</h2>
      <Extras app="Finance" />
      {Object.entries({
        "Total allocated": funds?.total_budget ?? 150000000,
        Available: available,
        Committed: funds?.committed_amount ?? total(tx) - total(paid),
        "Actual spending": funds?.spent_amount ?? total(paid),
      }).map(([k, v]) => (
        <p key={k}>
          {k} · {rp(v)}
        </p>
      ))}
      <h3>Department commitments & spending</h3>
      {["IT", "Finance", "Warehouse", "Procurement", "HR", "Production"].map(
        (d) => (
          <p key={d}>
            {d} · {rp(total(tx.filter((t) => t.department === d)))}
          </p>
        ),
      )}
      <h3>Transaction history & recent payments</h3>
      {!tx.length && <p>Approve a request in ProcureERP to commit funds.</p>}
      {tx.map((t) => (
        <p key={t.order.id}>
          {t.date} · {t.order.id} · {suppliers[t.order.vendor].name} ·{" "}
          {rp(t.order.total)} · {t.paid ? "Paid" : "Committed"}
        </p>
      ))}
      <h3>Monthly spending</h3>
      {["2026-01", "2026-02"].map((m) => (
        <p key={m}>
          {m} · {rp(total(paid.filter((t) => t.date.startsWith(m))))}
        </p>
      ))}
    </div>
  );
}

import { Extras } from "./Simulation";
