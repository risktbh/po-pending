// Aggregate structured API logs on a private collector. No network listener.
import { createInterface } from "node:readline";
const routes = new Map();
for await (const line of createInterface({ input: process.stdin })) {
  let r;
  try {
    r = JSON.parse(line);
  } catch {
    continue;
  }
  if (
    r.msg !== "http" ||
    r.method === "OPTIONS" ||
    !Number.isFinite(r.duration_us)
  )
    continue;
  const path = r.route || "unmatched";
  const stat = routes.get(path) ?? {
    requests: 0,
    serverErrors: 0,
    clientErrors: 0,
    totalMs: 0,
  };
  stat.requests++;
  if (r.status >= 500) stat.serverErrors++;
  else if (r.status >= 400) stat.clientErrors++;
  stat.totalMs += r.duration_us / 1000;
  routes.set(path, stat);
}
console.table(
  [...routes].map(([route, s]) => ({
    route,
    requests: s.requests,
    meanMs: (s.totalMs / s.requests).toFixed(2),
    errors5xx: s.serverErrors,
    errors4xx: s.clientErrors,
  })),
);
