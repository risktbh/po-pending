import { create } from "zustand";
import type { PurchaseRequest } from "../game/model";
export type Terms = {
  Unit: number;
  Qty: number;
  Shipping: number;
  Lead: number;
  Net: number;
  Warranty: number;
  MOQ: number;
  Accessories: boolean;
  Replacement: boolean;
  Installation: boolean;
};
export type Quote = {
  id: string;
  product: number;
  priority: PurchaseRequest["priority"];
  delegated: boolean;
  progress: PurchaseRequest["status"];
  vendor: number | null;
  history: string[];
  title: string;
  quotation_number: string;
  validity_day: number;
  unit_price: number;
  total_amount: number;
  original_total: number;
  supplier: number;
  quantity: number;
  revision: number;
  lead_time_days: number;
  shipping_cost: number;
  estimated_budget: number;
  terms: Terms | null;
};
export type Session = {
  base_revision: number;
  id: string;
  code: number;
  quotation_id: string;
  name: string;
  terms: Terms;
  original: Terms;
  target: number;
  title: string;
  status: string;
  expires: number;
  due: number;
  round: number;
  max_rounds: number;
  quotation_number: string;
  version: number;
};
export type Choice = {
  Label: string;
  Result: string;
  Energy: number;
  Stress: number;
  Trust: number;
  Integrity: number;
  Minutes: number;
  Reputation: number;
};
export type Incident = {
  id: string;
  code: number;
  stage: number;
  entity: string;
  trust_delta: number | null;
  choice: number | null;
  resolved: number | null;
  result: string;
  expires: number;
  status: string;
  npc_code: number;
  template: {
    Title: string;
    Critical: boolean;
    Body: string;
    Choices: Choice[];
    Category: string;
    Chain: string;
  };
};
export type Simulation = {
  office: {
    state: {
      X: number;
      Y: number;
      Floor: string;
      Weather: string;
      Track: string;
      Last: string;
      Conversations?: Record<string, string>;
      Personal?: Record<string, { Stage: number; Day: number }>;
      Activity: string;
      Day: number;
      Facing: number;
      Look: number;
      Enabled: boolean;
      In: boolean;
      Out: boolean;
      Joined: boolean;
      Met: boolean;
      Guide: boolean;
      First: boolean;
      Badge: boolean;
      Decor: string[];
    };
    people: Record<
      string,
      {
        X: number;
        Y: number;
        Floor: string;
        Status: string;
        Label: string;
        Activity: string;
      }
    >;
    meeting: string;
    menu: {
      Name: string;
      Price: number;
      Minutes: number;
      Energy: number;
      Stress: number;
      Reason: string;
    }[];
    pending: { id: string; pr_number: string; title: string }[];
    shipments: {
      id: string;
      po_number: string;
      eta: number;
      quantity: number;
      sku: number;
      title: string;
      issue: boolean;
    }[];
  };
  career: import("./career").Career;
  stories: Record<number, string>;
  budget: {
    available_budget: number;
    committed_amount: number;
    spent_amount: number;
    total_budget: number;
  };
  stamp: number;
  quotes: Quote[];
  state: {
    stress: number;
    label: string;
    integrity: number;
    adaptive: boolean;
    frequency: string;
    external_ai: boolean;
    mode: string;
    savings_target: number;
  };
  sessions: Session[];
  rounds: {
    session_id: string;
    round: number;
    reply: string;
    decision: string;
    due: number;
    terms: Terms;
    proposal: { Strategy: string; Price: number };
  }[];
  events: Incident[];
  npcs: {
    id: string;
    code: number;
    name: string;
    archetype: string;
    trust: number;
    level: string;
    mood: string;
    availability: string;
  }[];
  market: {
    category: string;
    condition: string;
    price_index: number;
    change: number;
    demand: number;
    supply: number;
  }[];
  markets: { category: string; day: number; price_index: number }[];
  memories: { npc_id: string; delta: number; summary: string; stamp: number }[];
  wellness: {
    stamp: number;
    reason: string;
    stress: number;
    integrity: number;
  }[];
  revisions: {
    quotation_id: string;
    reason: string;
    revision: number;
    total: number;
    previous_total: number;
    terms: Terms;
  }[];
  orders: {
    id: string;
    po_number: string;
    accepted_revision: number;
    expected_delivery_day: number;
    status: string;
    total_amount: number;
    verified: boolean;
  }[];
  ai: { available: boolean; local_chat?: boolean };
  usage: { requests: number; tokens: number; fallbacks: number };
};
export const useSim = create<{
  data?: Simulation;
  focus: string;
  center: boolean;
  busy: boolean;
  error: string;
}>(() => ({ focus: "", center: false, busy: false, error: "" }));
export const live = (s: Session) =>
  ["ACTIVE", "WAITING_SUPPLIER", "COUNTER_OFFERED"].includes(s.status);
export const total = (v: Terms) => v.Unit * v.Qty + v.Shipping;
