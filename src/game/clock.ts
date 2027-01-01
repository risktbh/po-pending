import type { GameState, Notification } from "./model";
import { clock, key, date } from "./data";
import { initiate } from "./stories";
const schedule: [number, Notification["type"], Notification["app"], string][] =
  [
    [485, "Email", "MailBox", "Cek email dari tim IT, ya."],
    [510, "Chat", "OfficeChat", "Pak Bambang sedang online."],
    [
      540,
      "Purchase request",
      "ProcureERP",
      "Ada permintaan dari IT yang perlu dicek.",
    ],
    [600, "Approval", "ProcureERP", "Jangan lupa cek antrean approval."],
    [
      720,
      "Reminder",
      "Calendar",
      "Sudah jam makan siang. Jangan lupa istirahat!",
    ],
    [900, "Delivery", "Calendar", "Jadwal pengiriman sampel jam tiga."],
    [
      990,
      "Warning",
      "Notes",
      "Setengah jam lagi pulang. Sudah follow up semua?",
    ],
  ];
export function advance(g: GameState, speed: number) {
  const before = g.minute;
  g.minute = Math.min(1020, before + speed);
  const alerts: Notification[] = [];
  for (const [minute, type, app, body] of schedule) {
    if (g.day > 1 && (type === "Chat" || type === "Email")) continue;
    const id = g.day + "-" + minute;
    if (minute <= before || minute > g.minute || g.fired.includes(id)) continue;
    g.fired.push(id);
    alerts.push({ id, type, app, body, time: clock(minute), read: false });
    if (type === "Chat")
      g.messages.push({
        contact: 0,
        mine: false,
        read: false,
        time: clock(minute),
        body: "Pagi. Ada yang perlu saya tanda tangani hari ini?",
      });
  }
  for (const event of g.events) {
    if (!event.at || event.date !== key(date(g.day))) continue;
    const [hour, min] = event.at.split(":").map(Number),
      minute = hour * 60 + min;
    const id = "reminder-" + event.date + event.at + event.label;
    if (minute < before || minute > g.minute || g.fired.includes(id)) continue;
    g.fired.push(id);
    alerts.push({
      id,
      type: "Reminder",
      app: "Calendar",
      body: "Pengingat: " + event.label,
      time: event.at,
      read: false,
    });
  }
  for (const minute of [555, 720]) {
    const id = "npc-" + g.day + "-" + minute;
    if (minute <= before || minute > g.minute || g.fired.includes(id)) continue;
    g.fired.push(id);
    const invitation = initiate(g, minute);
    if (invitation)
      alerts.push({
        id,
        type: "Chat",
        app: "OfficeChat",
        body: invitation,
        time: clock(minute),
        read: false,
      });
  }
  return alerts;
}
