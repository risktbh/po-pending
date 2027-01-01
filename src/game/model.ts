export const apps = [
  "MailBox",
  "OfficeChat",
  "ProcureERP",
  "SupplierHub",
  "Calendar",
  "Analytics",
  "Finance",
  "Calculator",
  "My Files",
  "Notes",
  "Settings",
  "Recycle Bin",
] as const;
export type AppId = (typeof apps)[number];
export interface DesktopApplication {
  appId: AppId;
  title: string;
}
export interface Point {
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}
export interface Bounds {
  position: Point;
  size: Size;
}
export interface DesktopWindow extends Bounds, DesktopApplication {
  id: string;
  minimumSize: Size;
  previousBounds?: Bounds;
  isMinimized: boolean;
  isMaximized: boolean;
  isActive: boolean;
  zIndex: number;
}
export interface GameSettings {
  wallpaper: string;
  scale: number;
  sound: boolean;
  volume: number;
  reduced: boolean;
  text: number;
  speed: number;
  dnd: boolean;
}
export interface Player {
  campaign?: string;
  intern?: boolean;
  name: string;
  avatar: number;
  id: string;
  difficulty: string;
  energy: number;
  level: number;
  xp: number;
  reputation: number;
  integrity: number;
}
export interface GameTime {
  day: number;
  minute: number;
}
export interface Employee {
  name: string;
  role: string;
  department: string;
  personality: string;
  message: string;
  reply: string;
  online: boolean;
}
export interface Supplier {
  id: string;
  name: string;
  category: string;
  city: string;
  rating: number;
  price: number;
  quality: number;
  delivery: number;
  terms: string;
  relationship: number;
  contact: string;
  personality: string;
}
export const statuses = [
  "Draft",
  "Submitted",
  "In Review",
  "RFQ",
  "Pending Approval",
  "Approved",
  "Rejected",
  "Completed",
] as const;
export const priorities = ["Low", "Medium", "High", "Urgent"] as const;
export interface PurchaseRequest {
  allocation?: number;
  quotes?: Record<number, number>;
  id: string;
  day: number;
  employee: number;
  item: string;
  qty: number;
  budget: number;
  priority: (typeof priorities)[number];
  deadline: number;
  status: (typeof statuses)[number];
  history: string[];
  vendor?: number;
}
export interface Email {
  parent?: string;
  action?: "reply" | "forward";
  rid?: string;
  id: number;
  from: string;
  to: string;
  subject: string;
  body: string;
  pr?: number;
  read: boolean;
  star: boolean;
  folder: string;
}
export interface ChatMessage {
  key?: string;
  topic?: string;
  day?: number;
  contact: number;
  mine: boolean;
  body: string;
  time: string;
  read: boolean;
}
export interface Quotation {
  pr: number;
  vendor: number;
  total: number;
}
export interface PurchaseOrder extends Quotation {
  id: string;
}
export interface Transaction {
  order: PurchaseOrder;
  department: string;
  paid: boolean;
  date: string;
}
export interface CalendarEvent {
  rid?: string;
  at?: string;
  date: string;
  label: string;
  pr?: number;
}
export interface VirtualFile {
  rid?: string;
  folder: string;
  name: string;
  content: string;
  deleted: boolean;
}
export interface StickyNote extends Point {
  rid?: string;
  id: number;
  body: string;
  color: string;
  pinned: boolean;
  check: boolean;
  done: number[];
}
export interface Notification {
  id: string;
  type:
    | "Email"
    | "Chat"
    | "Purchase request"
    | "Approval"
    | "Delivery"
    | "Reminder"
    | "System"
    | "Warning";
  body: string;
  app: AppId;
  read: boolean;
  time: string;
}
export interface GameState extends GameTime {
  teamDecisions?: {
    day: number;
    topic: string;
    key: string;
    score: number;
    contact?: number;
  }[];
  dialogue?: Record<
    number,
    {
      trust: number;
      gain: number;
      promises: Record<string, number>;
      upsetDay?: number;
    }
  >;
  player: Player;
  windows: DesktopWindow[];
  positions: Partial<Record<AppId, Point>>;
  recent: AppId[];
  emails: Email[];
  messages: ChatMessage[];
  requests: PurchaseRequest[];
  favorites: number[];
  events: CalendarEvent[];
  files: VirtualFile[];
  notes: StickyNote[];
  alerts: Notification[];
  fired: string[];
  step: number;
  stats: { read: number; sent: number; reviewed: string[] };
}
