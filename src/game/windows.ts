import type { DesktopWindow, AppId, Size, Bounds } from "./model";
export function fit(b: Bounds, area: Size): Bounds {
  const width = Math.min(b.size.width, area.width),
    height = Math.min(b.size.height, area.height);
  return {
    size: { width, height },
    position: {
      x: Math.max(0, Math.min(area.width - width, b.position.x)),
      y: Math.max(0, Math.min(area.height - height, b.position.y)),
    },
  };
}
export function focus(list: DesktopWindow[], id?: AppId) {
  const target = id
    ? list.find((w) => w.appId === id)
    : list.filter((w) => !w.isMinimized).sort((a, b) => b.zIndex - a.zIndex)[0];
  if (target) {
    target.isMinimized = false;
    target.zIndex = Math.max(...list.map((w) => w.zIndex)) + 1;
  }
  list.forEach((w) => (w.isActive = w === target));
}
export function launch(list: DesktopWindow[], id: AppId, area: Size) {
  if (!list.some((w) => w.appId === id)) {
    const compact = ["Calculator", "Notes", "Settings"].includes(id),
      width = compact ? 460 : id === "ProcureERP" ? 1120 : 930,
      height = compact ? 540 : 595;
    const offset = (list.length % 5) * 23;
    const bounds = fit(
      {
        size: { width, height },
        position: {
          x: Math.max(100, (area.width - width) / 2) + offset,
          y: (area.height - height) / 3 + offset,
        },
      },
      area,
    );
    list.push({
      id,
      appId: id,
      title: id,
      ...bounds,
      minimumSize: { width: 340, height: 260 },
      isMinimized: false,
      isMaximized: false,
      isActive: false,
      zIndex: 0,
    });
  }
  focus(list, id);
}
export function minimize(list: DesktopWindow[], id: AppId) {
  const w = list.find((w) => w.appId === id);
  if (w) w.isMinimized = true;
  focus(list);
}
export function maximize(w: DesktopWindow, area: Size) {
  if (w.isMaximized && w.previousBounds)
    Object.assign(w, fit(w.previousBounds, area));
  else {
    w.previousBounds = { size: w.size, position: w.position };
    w.position = { x: 0, y: 0 };
    w.size = area;
  }
  w.isMaximized = !w.isMaximized;
}
