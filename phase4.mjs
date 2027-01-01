import { chromium } from "playwright";
import assert from "node:assert/strict";
const errors = [];
let world;
const reconciled = () => {
  const { total_budget, available_budget, spent_amount, committed_amount } =
    world.budget;
  assert.equal(total_budget, 150000000);
  assert.equal(
    available_budget + spent_amount + committed_amount,
    total_budget,
  );
  assert.equal(
    committed_amount,
    world.orders
      .filter((o) => !o.verified)
      .reduce((a, o) => a + o.total_amount, 0),
  );
  assert.equal(
    world.orders[0].total_amount,
    world.quotes.find((q) => q.quotation_number === "Q-0-1").total_amount,
  );
};
const month = process.env.PO_MONTH === "yes";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
p.setDefaultTimeout(month ? 20000 : 4500);
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
p.on("response", async (r) => {
  if (month && r.status() === 201 && r.url().endsWith("/saves")) {
    console.log("Test save", (await r.json()).data.id);
  }
  if (r.ok() && r.url().endsWith("/simulation")) {
    try {
      world = (await r.json()).data;
    } catch {
      /* navigation */
    }
  }
  if (r.status() >= 400) console.log(r.url(), r.status());
});
p.on("pageerror", (e) => console.log(e.message));
p.setDefaultNavigationTimeout(30000);
await p.goto((process.env.PO_TEST_URL ?? "http://localhost:5173") + "/play");
await p.waitForTimeout(800);
const shot = async (name) => {
  await p.waitForTimeout(350);
  await p.screenshot({ path: "screens/" + name + ".png" });
};
const click = async (text) =>
  p
    .getByText(text, { exact: true })
    .first()
    .click({ timeout: month ? 20000 : 7500 });
try {
  await click("New Game");
  await click("Play as Guest");
  await p.getByPlaceholder("Your name").fill("Ayu");
  await click("Start Working");
  await click("Skip");
  await click("Skip tutorial");
  await p.locator(".shortcut").first().dblclick();
  await p
    .locator(".mailList button")
    .filter({ hasText: "Laptop karyawan baru" })
    .first()
    .click();
  await click("Open PR-1001 in ProcureERP");
  await click("Negotiate · Q-0-1");
  await click("Start negotiation");
  await p.getByLabel("Unit offer").selectOption("11000000");
  await click("Preview");
  await click("Send offer");
  await p
    .getByText("Accept terms", { exact: true })
    .waitFor({ timeout: 20000 });
  await shot("trade");
  await click("Accept terms");
  await click("Confirm accept");
  await click("View in ProcureERP");
  await p
    .getByText(/R1 · Negotiated/)
    .first()
    .waitFor();
  await click("Compare quotations");
  await p
    .locator("dialog button")
    .filter({ hasText: "PT Piksel Mandiri" })
    .first()
    .click();
  for (const s of ["In Review", "RFQ", "Pending Approval", "Approved"]) {
    await click("Set " + s);
    await p.locator('.task [aria-label="Saved"]').waitFor();
  }
  await p.locator(".eventKey").click();
  await click("Story scenarios");
  const trust = () => world.npcs.find((n) => n.code === 10).trust;
  const before = trust();
  reconciled();
  await click("Pengiriman tertahan");
  await p
    .locator("article button")
    .filter({ hasText: "Atur jadwal susulan" })
    .click();
  await shot("decisions");
  await click("Confirm choice");
  await p.getByText(/Atur jadwal susulan · tercatat/).waitFor();
  assert.equal(trust(), before + 2);
  reconciled();
  await shot("resolved");
  await click("Close");
  await p.keyboard.press("Control+s");
  await p.locator('.task [aria-label="Saved"]').waitFor();
  await p.reload();
  await click("Continue");
  await p.locator(".eventKey").click();
  await p.getByText(/Atur jadwal susulan · tercatat/).waitFor();
  assert.equal(trust(), before + 2);
  reconciled();
  assert.equal(world.usage.requests, 0);
  console.log("Restored negotiated PO and delivery decision");
  if (month) {
    await click("Close");
    await (await import("./scripts/month.mjs")).runMonth(p, () => world);
  }
  assert.deepEqual(errors, []);
} catch (e) {
  await shot("p4-error");
  console.error((await p.locator("body").innerText()).slice(-650));
  throw e;
} finally {
  await browser.close();
}
