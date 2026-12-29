import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
p.setDefaultTimeout(4500);
await p.clock.install();
p.setDefaultNavigationTimeout(120000);await p.goto((process.env.PO_TEST_URL ?? "http://localhost:5173")+"/play");
const click = async (text) =>
  p.getByText(text, { exact: true }).first().click();
await click("New Game");
await p.getByPlaceholder("Your name").fill("Nala");
await click("Start Working");
await click("Skip");
await click("Skip tutorial");
await p.locator(".shortcut").nth(2).dblclick();
await click("Purchase Requests");
await p.getByLabel("Priority").selectOption("Urgent");
assert.equal(await p.locator("tbody tr").count(), 3);
await click("PR-1001");
await click("Set In Review");
await click("Set RFQ");
await click("Set Pending Approval");
await click("Set Approved");
await click("Set Completed");
console.log(await p.locator(".hud").innerText());
await p.locator('[aria-label="Pause"]').click();
const time = async () => p.locator(".hud time").innerText();
const paused = await time();
await p.clock.runFor(3200);
assert.equal(paused, await time());
await click("Resume");
await click("4×");
await p.clock.runFor(61000);
await p.locator('[aria-label="Notifications"]').click();
assert.match(await p.locator(".notices").innerText(), /makan siang/);
await p.clock.runFor(75000);
await click("Start next working day");
assert.match(await p.locator(".hud").innerText(), /Sel/);
console.log("Clock, lunch, pause, automatic day end and ERP passed");
const t = await browser.newPage({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 844 },
});
t.setDefaultTimeout(4500);
t.on("pageerror", (e) => errors.push(e.message));
await t.goto((process.env.PO_TEST_URL ?? "http://localhost:5173")+"/play");
await t.getByText("New Game").tap();
await t.getByPlaceholder("Your name").fill("Adi");
await t.getByText("Start Working").tap();
await t.getByText("Skip", { exact: true }).tap();
await t.getByText("Skip tutorial").tap();
await t.locator(".shortcut").first().tap();
await t.locator(".mailList button").nth(1).tap();
await t.getByText("Open PR-1001 in ProcureERP").tap();
await t.getByText("Compare quotations").tap();
await t.screenshot({ path: "screens/touch.png" });
console.log("Touch flow passed");
await browser.close();
assert.deepEqual(errors, []);

