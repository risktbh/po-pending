import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
const root = "http://127.0.0.1:18080/api/v1";
if (process.env.PO_ISOLATED !== "yes")
  throw Error("Require PO_ISOLATED=yes and synthetic database");
async function send(path, token, body) {
  const r = await fetch(root + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw Error(path.split("/").at(-1) + " " + r.status);
  return (await r.json()).data;
}
const users = [];
for (const size of [1, 10, 25]) {
  while (users.length < size) {
    const { access_token: token } = await send("/auth/guest", null, {});
    const { id } = await send("/saves", token, {
      name: "Fixture",
      avatar: 1,
      difficulty: "Normal",
      slot: 1,
    });
    users.push({ token, id });
    await new Promise((done) => setTimeout(done, 400));
  }
  const times = [];
  let errors = 0;
  await Promise.all(
    users.map(async ({ token, id }) => {
      for (const path of [
        "bootstrap",
        "player",
        "purchase-requests",
        "suppliers",
        "notifications",
        "messages",
        "clock",
        "analytics/overview",
      ]) {
        const start = performance.now();
        try {
          assert.ok(await send("/saves/" + id + "/" + path, token));
        } catch (e) {
          errors++;
          console.error(e.message);
        }
        times.push(performance.now() - start);
      }
    }),
  );
  times.sort((a, b) => a - b);
  console.log({
    size,
    n: times.length,
    errors,
    ms: [50, 95, 99].map(
      (p) => +times[Math.ceil((times.length * p) / 100) - 1].toFixed(2),
    ),
  });
  if (errors) process.exitCode = 1;
}
