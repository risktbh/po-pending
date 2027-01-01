import { chromium } from "playwright";
import assert from "node:assert/strict";
const errors = [];
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
p.setDefaultTimeout(15000);
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
p.on("response", async (r) => {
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
  p.getByText(text, { exact: true }).first().click({ timeout: 15000 });
await shot("api-menu");
await click("New Game");
await click("Play as Guest");
await p.getByPlaceholder("Your name").fill("Ayu");
await click("Start Working");
await click("Skip");
await shot("desktop");
await p.locator(".shortcut").first().dblclick();
await shot("mail");
await p
  .locator(".mailList button")
  .filter({ hasText: "Laptop karyawan baru" })
  .first()
  .click();
await click("Open PR-1001 in ProcureERP");
const mentor = async (name) =>
  p
    .locator(".mentor")
    .getByText(name, { exact: true })
    .click({ timeout: 15000 });
await mentor("SupplierHub");
for (let i = 0; i < 3; i++)
  await p.locator(".active input[type=checkbox]").nth(i).check();
const comparisons = [];
await p.route("**/suppliers/compare", async (route) => {
  const req = route.request();
  comparisons.push([req.postDataJSON(), req.headers()["idempotency-key"]]);
  if (comparisons.length === 1) {
    // Force a response parsing failure without changing the database.
    await route.fulfill({ status: 200, json: {} });
  } else await route.continue();
});
await click("Compare (3/3)");
await click("Retry");
await p.getByText(/Price score/).nth(2).waitFor();
assert.equal(comparisons.length, 2);
assert.equal(comparisons[0][0].ids.length, 3);
assert.ok(comparisons[0][1]);
assert.deepEqual(comparisons[1], comparisons[0]);
await shot("hub");
await p.keyboard.press("Escape");
await mentor("OfficeChat");
await p.locator(".contacts button").first().click();
const chat = async (line, expected) => {
  const replies = p.locator(".log p:not(.mine)");
  const count = await replies.count();
  await p
    .locator(".active .dialogue-options button")
    .filter({ hasText: line })
    .first()
    .click();
  await replies.nth(count).filter({ hasText: expected }).waitFor();
};
await chat("boleh minta arahan", /pembanding harga/i);
await chat(
  "paling penting saat memilih",
  /risiko telat|risiko kirim|harga atau risiko/i,
);
await chat("paling murah", /ongkir/i);
await p.locator(".contacts button").nth(2).click();
await p.getByLabel("Topik permintaan").selectOption("PR-1001");
await click("Libatkan rekan");
await chat("Sinta membahas", /teruskan/i);
await p.getByRole("button", { name: /Lanjut ke Sinta/ }).click();
await chat("Dahulukan sesi", /sesi pengenalan tim/i);
await p
  .locator(".active .coordination summary")
  .filter({ hasText: /Sudah ditanggapi/ })
  .waitFor();
await p.locator(".contacts button").nth(2).click();
await click("Urusan PR");
await chat("Besok saya kabari", /besok/i);
console.log("OfficeChat branches, Budi to Sinta and commitment passed");
await mentor("ProcureERP");
await click("Approval Center");
await click("View");
await p.keyboard.press("Control+s");
await click("Terima kasih!");
console.log("tutorial completed");

const start = () => p.locator(".task>button").first().click();
await start();
await p.locator(".start .grid").getByText("Notes", { exact: true }).click();
await click("+ New note");
await p.locator("textarea").fill("Ayu online");
await p.keyboard.press("Control+s");
await p.locator('.task [aria-label="Saved"]').waitFor();
await p.reload();
await click("Continue");
await click("Ayu online");
assert.equal(await p.locator("textarea").inputValue(), "Ayu online");
await start();
await click("End Workday");
await p.getByRole("button", { name: "Confirm", exact: true }).click();
await click("Start next working day");
await p.locator(".hud").getByText(/Sel,/).waitFor();
await p.waitForLoadState("networkidle");
await p.locator('.task [aria-label="Saved"]').waitFor();
await start();
await p
  .locator(".start .grid")
  .getByText("OfficeChat", { exact: true })
  .click();
await p.locator(".contacts button").nth(2).click();
await p
  .locator(".log")
  .getByText(/janji.*PR-1001/)
  .waitFor();
await chat("memberi kabar", /sesuai janji/);
console.log("Guest save, note, refresh and day change passed");
if (process.env.PO_WEEKLY_FLOW === "yes") {
  for (const weekday of ["Rab", "Kam", "Jum", "Sen"]) {
    await p.locator('.task [aria-label="Saved"]').waitFor();
    await start();
    await click("End Workday");
    await p.getByRole("button", { name: "Confirm", exact: true }).click();
    await click("Start next working day");
    await p
      .locator(".hud")
      .getByText(new RegExp(weekday + ","))
      .waitFor();
  }
  await p.locator('.task [aria-label="Saved"]').waitFor();
  await p.reload();
  await click("Continue");
  await start();
  await p
    .locator(".start .grid")
    .getByText("OfficeChat", { exact: true })
    .click();
  await p.locator(".contacts button").nth(2).click();
  const review = p
    .locator(".log")
    .getByText(/PR-1001 .*Minggu lalu.*Kepercayaan \+1/);
  await review.waitFor();
  assert.equal(await review.count(), 1);
  assert.equal(
    await p
      .locator(".log")
      .getByText(/Laptopnya bisa dikirim Jumat/)
      .count(),
    1,
  );
  console.log("Week two feedback persisted exactly once");
}
await browser.close();
assert.deepEqual(errors, []);
