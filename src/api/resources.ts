import { z } from "zod";
import {
  apps,
  priorities,
  statuses,
  type GameState,
  type DesktopWindow,
  type GameSettings,
  type Employee,
} from "../game/model";
import { staff, suppliers, contacts, vendors, clock } from "../game/data";
import { page, slotSchema, http, queries } from "./client";
const s = z.string(),
  n = z.number(),
  b = z.boolean(),
  id = z.uuid();
const point = z.object({ x: n, y: n }),
  size = z.object({ width: n, height: n });
const windowSchema = z.object({
  id: s,
  appId: z.enum(apps),
  title: s,
  position: point,
  size,
  minimumSize: size,
  isMinimized: b,
  isMaximized: b,
  isActive: b,
  zIndex: n,
  previousBounds: z.object({ position: point, size }).optional(),
});
export const bootSchema = slotSchema.extend({
  is_paused: b,
  game_speed: n,
  tutorial_step: n,
  player: z.object({
    name: s,
    avatar_id: n,
    employee_id: s,
    level: n,
    experience: n,
    energy: n,
    integrity: n,
    reputation: n,
  }),
  budget: z.object({ available_budget: n, total_budget: n }),
  layout: z.object({
    icon_positions: z.record(s, point),
    window_layout: windowSchema.array(),
    pinned_applications: z.enum(apps).array(),
  }),
  messages_sent: n,
  emails_read: n,
  reviewed: s.array(),
});
export type Boot = z.infer<typeof bootSchema>;
export const settingsSchema = z.object({
  sound: b,
  wallpaper: s,
  volume: n,
  scale: n,
  reduced: b,
  text: n,
  speed: n,
  dnd: b,
});
export async function settings(): Promise<GameSettings> {
  return settingsSchema.parse((await http.get("settings")).data.data);
}
export function bootstrap(sid: string) {
  return queries.fetchQuery({
    queryKey: [sid, "bootstrap"],
    staleTime: 0,
    queryFn: async ({ signal }) =>
      bootSchema.parse(
        (await http.get("saves/" + sid + "/bootstrap", { signal })).data.data,
      ),
  });
}
const employee = z.object({
  name: s,
  position: s,
  department: s,
  personality: s,
  opening: s,
  communication_style: s,
  availability: b,
});
const supplier = z.object({
  id,
  company_name: s,
  supplier_code: n,
  category: s,
  location: s,
  rating: n,
  quality_score: n,
  price_score: n,
  delivery_score: n,
  contact_person: s,
  personality: s,
  relationship_score: n,
  is_favorite: b,
  payment_terms: s,
  opening: s,
  reply: s,
});
const request = z.object({
  id,
  code: n,
  pr_number: s,
  request_day: n,
  employee_code: n,
  title: s,
  quantity: n,
  estimated_budget: n,
  priority: z.enum(priorities),
  deadline_day: n,
  status: z.enum(statuses),
  history: s.array(),
  vendor: n.nullable(),
  default_vendor: n,
});
const mail = z.object({
  id,
  code: n,
  sender: s,
  recipient: s,
  subject: s,
  body: s,
  pr: n.nullable(),
  is_read: b,
  is_starred: b,
  folder: s,
});
const chat = z.object({
  contact: n,
  mine: b,
  body: s,
  minute: n,
  is_read: b,
  dialogue_key: s.nullish(),
  topic: s.nullish(),
  day: n.nullish(),
});
const event = z.object({
  id,
  purchase_request_id: id.nullable(),
  day: s,
  label: s,
  at_time: s.nullable(),
});
const file = z.object({ id, name: s, folder: s, content: s, deleted: b });
const note = z.object({
  id,
  code: n,
  body: s,
  x: n,
  y: n,
  pinned: b,
  color: s,
  checklist: b,
  done: n.array(),
});
const notice = z.object({
  id,
  kind: s,
  body: s,
  app: z.enum(apps),
  is_read: b,
  minute: n,
});
export async function communications(sid: string) {
  const [emails, messages, alerts] = await Promise.all([
    page(sid, "emails", mail),
    page(sid, "messages", chat),
    page(sid, "notifications", notice, false),
  ]);
  return {
    emails: emails
      .sort(
        (a, b) =>
          Number(b.code >= 100000) - Number(a.code >= 100000) ||
          (a.code >= 100000 ? b.code - a.code : a.code - b.code),
      )
      .map((e) => ({
        id: e.code,
        rid: e.id,
        from: e.sender,
        to: e.recipient,
        subject: e.subject,
        body: e.body,
        pr: e.pr ?? undefined,
        read: e.is_read,
        star: e.is_starred,
        folder: e.folder,
      })),
    messages: messages
      .reverse()
      .filter((m) => m.contact < 24)
      .map((m) => ({
        contact: m.contact,
        key: m.dialogue_key ?? undefined,
        topic: m.topic ?? undefined,
        day: m.day ?? undefined,
        mine: m.mine,
        body: m.body,
        time: clock(m.minute),
        read: m.is_read,
      })),
    alerts: alerts.map((m) => ({
      id: m.id,
      type: m.kind as GameState["alerts"][number]["type"],
      body: m.body,
      app: m.app,
      read: m.is_read,
      time: clock(m.minute),
    })),
  };
}
export function noteBody(v: GameState["notes"][number]) {
  return {
    code: v.id,
    body: v.body,
    x: Math.round(v.x),
    y: Math.round(v.y),
    pinned: v.pinned,
    color: v.color,
    checklist: v.check,
    done: v.done,
  };
}
export async function resources(boot: Boot) {
  const sid = boot.id;
  const [es, ss, rs, cs, events, files, bin, notes, comm, quotes] =
    await Promise.all([
      page(sid, "employees", employee),
      page(sid, "suppliers", supplier),
      page(sid, "purchase-requests", request),
      page(sid, "conversations", z.object({ id, code: n })),
      page(sid, "calendar", event),
      page(sid, "files", file),
      page(sid, "recycle-bin", file),
      page(sid, "notes", note),
      communications(sid),
      page(
        sid,
        "quotations",
        z.object({ quotation_number: s, total_amount: n }),
      ),
    ]);
  const employees: Employee[] = es.slice(0, 9).map((e) => ({
    name: e.name,
    department: e.department,
    role: e.position,
    personality: e.personality,
    message: e.opening,
    reply: e.communication_style,
    online: e.availability,
  }));
  staff.splice(0, staff.length, ...employees);
  contacts.splice(
    0,
    contacts.length,
    ...employees,
    ...ss.map((v) => ({
      name: v.contact_person,
      department: v.company_name,
      role: "Supplier Sales",
      personality: v.personality,
      message: v.opening,
      reply: v.reply,
      online: true,
    })),
  );
  suppliers.splice(
    0,
    suppliers.length,
    ...ss.map((v) => ({
      id: v.id,
      name: v.company_name,
      category: v.category,
      city: v.location,
      rating: v.rating,
      price: v.price_score,
      quality: v.quality_score,
      delivery: v.delivery_score,
      terms: v.payment_terms,
      relationship: v.relationship_score,
      contact: v.contact_person,
      personality: v.personality,
    })),
  );
  vendors.splice(0, vendors.length, ...rs.map((v) => v.default_vendor));
  const p = boot.player;
  const game: GameState = {
    day: boot.current_day,
    minute: boot.current_minute,
    step: boot.tutorial_step,
    player: {
      name: p.name,
      avatar: p.avatar_id,
      id: p.employee_id,
      difficulty: boot.difficulty,
      energy: p.energy,
      level: p.level,
      xp: p.experience,
      reputation: p.reputation,
      integrity: p.integrity,
    },
    positions: boot.layout.icon_positions,
    windows: boot.layout.window_layout as DesktopWindow[],
    recent: boot.layout.pinned_applications,
    ...comm,
    stats: {
      read: boot.emails_read,
      sent: boot.messages_sent,
      reviewed: boot.reviewed,
    },
    fired: [],
    requests: rs.map((r) => ({
      id: r.pr_number,
      allocation: boot.budget.total_budget,
      day: r.request_day,
      employee: r.employee_code,
      item: r.title,
      qty: r.quantity,
      budget: r.estimated_budget,
      priority: r.priority,
      deadline: r.deadline_day,
      status: r.status,
      history: r.history,
      vendor: r.vendor ?? undefined,
      quotes: Object.fromEntries(
        quotes
          .filter((q) => q.quotation_number.startsWith("Q-" + r.code + "-"))
          .map((q) => [q.quotation_number.split("-")[2], q.total_amount]),
      ),
    })),
    favorites: ss.filter((v) => v.is_favorite).map((v) => v.supplier_code),
    events: events
      .filter((e) => !e.purchase_request_id)
      .map((e) => ({
        rid: e.id,
        date: e.day,
        label: e.label,
        at: e.at_time ?? undefined,
      })),
    files: [...files, ...bin].map((f) => ({
      rid: f.id,
      folder: f.folder,
      name: f.name,
      content: f.content,
      deleted: f.deleted,
    })),
    notes: notes.map((v) => ({
      id: v.code,
      rid: v.id,
      body: v.body,
      x: v.x,
      y: v.y,
      color: v.color,
      pinned: v.pinned,
      check: v.checklist,
      done: v.done,
    })),
  };
  return {
    game,
    requests: rs.map((v) => v.id),
    conversations: Object.fromEntries(cs.map((v) => [v.code, v.id])),
    suppliers: ss.map((v) => v.id),
  };
}
export async function resolveID(
  sid: string,
  path: "notes" | "emails",
  code: number,
) {
  const row = (await page(sid, path, z.object({ id, code: n }))).find(
    (r) => r.code === code,
  );
  if (!row) throw Error("Record missing. Reload the server copy.");
  return row.id;
}
