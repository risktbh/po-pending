import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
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
if (process.env.PO_API_CHECK) await click("Play as Guest");
await p.getByPlaceholder("Your name").fill("Ayu");
await click("Start Working");
await click("Skip");
await click("Skip tutorial");
p.setDefaultTimeout(4500);
const launch = async (i) => {
  await p.locator(".shortcut").nth(i).dblclick();
  await p.locator(".active .content").waitFor();
};
const close = async () => {
  await p.locator('.active [aria-label^="Close "]').first().click();
  await p.waitForTimeout(250);
};
p.on("response", (r) => {
  if (r.status() >= 400) console.log(r.status(), r.url());
});
await launch(0);
await click("Compose");
await p.getByLabel("Kepada").selectOption("Budi Santoso");
await p.getByLabel("Subjek").selectOption("Koordinasi pengadaan");
await p
  .locator("dialog button")
  .filter({ hasText: "Terima kasih atas informasinya" })
  .click();
await click("Save draft");
await p.locator(".mailList button").nth(1).click();
await click("Send");
assert.match(await p.locator(".mailList").innerText(), /Koordinasi pengadaan/);
await close();
await launch(8);
await click("Reports");
await click("Budget.txt");
await p.getByLabel("File name").fill("Budget2026.txt");
await click("Rename");
await click("Budget2026.txt");
await click("Move to Recycle Bin");
await close();
await launch(11);
await click("Budget2026.txt");
await click("Restore");
await p.getByText("No files here").waitFor();
await close();
await launch(4);
await click("+ Reminder");
await p.getByPlaceholder("Reminder").fill("Call Dimas");
await click("Save reminder");
await p.getByTitle("Call Dimas").click();
await click("Delete");
await p.getByRole("button", { name: "Confirm", exact: true }).click();
await close();
await launch(10);
await p.getByLabel("Wallpaper").selectOption("Sage");
await p.locator(".wall.Sage").waitFor();
await p.getByLabel("Wallpaper").selectOption("Jakarta");
await close();
console.log(
  "Compose, drafts, files, restoration, reminders and wallpaper passed",
);
if (process.env.PO_API_CHECK) {
  await launch(6);
  await click("Budget ledger");
  await close();
  await p.keyboard.press("Control+s");
  await p.locator('.task [aria-label="Saved"]').waitFor();
}
await p.locator(".shortcut").nth(7).dblclick();
await p.locator("output").waitFor();
await p.keyboard.type("21*2=");
assert.equal(await p.locator("output").innerText(), "42");
await shot("calc");
const bounds = () => p.locator(".active").boundingBox();
let b = await bounds();
async function drag(x, y, dx, dy) {
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + dx, y + dy, { steps: 8 });
  await p.mouse.up();
  await p.waitForTimeout(200);
}
await drag(b.x + 90, b.y + 17, 80, 15);
assert.ok((await bounds()).x > b.x);
b = await bounds();
await drag(b.x + b.width - 1, b.y + b.height - 1, 80, 15);
assert.ok((await bounds()).width > b.width);
await p.locator('[aria-label="Close Calculator"]').click();
await drag(48, 108, 302, 100);
assert.equal((await p.locator(".shortcut").first().boundingBox()).x, 300);
await p.locator(".shortcut").nth(10).dblclick();
await click("Save Data");
await click("Reset game data");
await p.getByRole("button", { name: "Confirm", exact: true }).click();
await shot("reset");
assert.ok(await p.getByText("Continue", { exact: true }).isDisabled());
await browser.close();
assert.deepEqual(errors, []);
