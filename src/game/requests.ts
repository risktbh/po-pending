import { budget, quote, suppliers, date, key } from "./data";
import type { GameState, PurchaseRequest } from "./model";
type Status = PurchaseRequest["status"];
export const next: Record<Status, Status[]> = {
  Draft: ["Submitted"],
  Submitted: ["In Review"],
  "In Review": ["RFQ"],
  RFQ: ["Pending Approval"],
  "Pending Approval": ["Approved", "Rejected"],
  Rejected: ["Draft"],
  Approved: ["Completed"],
  Completed: [],
};
export function transition(
  g: GameState,
  i: number,
  status: Status,
  vendor: number,
) {
  const r = g.requests[i];
  if (
    !next[r.status].includes(status) ||
    !Number.isInteger(vendor) ||
    vendor < 0 ||
    vendor >= suppliers.length
  )
    return false;
  if (
    status === "Approved" &&
    quote(g.requests, i, vendor).total > budget(g.requests)
  )
    return false;
  r.vendor = r.status === "Approved" ? r.vendor : vendor;
  r.status = status;
  r.history.push(key(date(g.day)) + " · " + status);
  return true;
}
