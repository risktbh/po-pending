import { chromium } from "playwright";
import assert from "node:assert/strict";
const errors = [];
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
p.setDefaultTimeout(4500);
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
p.setDefaultNavigationTimeout(120000);
await p.goto((process.env.PO_TEST_URL ?? "http://localhost:5173") + "/play");
await p.waitForTimeout(800);
const shot = async (name) => {
  await p.waitForTimeout(350);
  await p.screenshot({ path: "screens/" + name + ".png" });
};
const click = async (text) =>
  p.getByText(text, { exact: true }).first().click({ timeout: 15000 });
await shot("menu");
await click("New Game");
await p.getByPlaceholder("Your name").fill("Ayu");
await click("Start Working");
await click("Skip");
await shot("desktop");
await p.locator(".shortcut").first().dblclick();
await shot("mail");
await p.locator(".mailList button").nth(1).click();
await click("Open PR-1001 in ProcureERP");
const mentor = async (name) =>
  p
    .locator(".mentor")
    .getByText(name, { exact: true })
    .click({ timeout: 4000 });
await mentor("SupplierHub");
for (let i = 0; i < 3; i++)
  await p.locator(".active input[type=checkbox]").nth(i).check();
await click("Compare (3/3)");
await shot("hub");
await p.keyboard.press("Escape");
await mentor("OfficeChat");
await p.locator(".contacts button").first().click();
await p
  .locator(".dialogue-options button")
  .filter({ hasText: "boleh minta arahan" })
  .click();
await p
  .locator(".log")
  .getByText(/Siapkan pembanding harga/)
  .waitFor();
await mentor("ProcureERP");
await click("Approval Center");
await click("View");
await p.keyboard.press("Control+s");
await click("Terima kasih!");
console.log("tutorial completed");
await p.reload();
await click("Continue");
await shot("continued");
const start = () => p.locator(".task>button").first().click();
for (const name of [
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
]) {
  await start();
  await p.locator(".start .grid").getByText(name, { exact: true }).click();
  await p.locator(".active .handle").getByText(name, { exact: true }).waitFor();
  await p.waitForTimeout(250);
  if (name === "Calculator") {
    await p.locator("output").waitFor();
    await p.keyboard.type("21*2=");
    assert.equal(await p.locator("output").innerText(), "42");
  }
  if (name === "Notes") {
    await click("+ New note");
    await p.locator("textarea").fill("Saved");
  }
  if (name === "Calendar") await shot("calendar");
  await p.locator('.active [aria-label="Maximize"]').click();
  await p.locator('.active [aria-label="Restore"]').click();
  await p.locator('.active [aria-label^="Minimize"]').click();
  console.log(name);
}
await start();
await click("End Workday");
await p.getByRole("button", { name: "Confirm", exact: true }).click();
await click("Start next working day");
await p.reload();
await click("Continue");
console.log("date", await p.locator(".hud").innerText());
await start();
await p.locator(".start .grid").getByText("Notes", { exact: true }).click();
await click("Saved");
assert.equal(await p.locator("textarea").inputValue(), "Saved");
for (const [width, height] of [
  [1920, 1080],
  [1440, 900],
  [1280, 720],
  [768, 1024],
  [390, 844],
]) {
  await p.setViewportSize({ width, height });
  await shot("screen" + width);
  const box = await p.locator(".active").boundingBox();
  assert.ok(
    box.x >= 0 &&
      box.y >= 0 &&
      box.x + box.width <= width + 1 &&
      box.y + box.height <= height + 1,
  );
  console.log("Viewport passed", width, height);
}
await start();
await click("Return to Main Menu");
await p.getByRole("button", { name: "Confirm", exact: true }).click();
await shot("phone");
await browser.close();
assert.deepEqual(errors, []);
