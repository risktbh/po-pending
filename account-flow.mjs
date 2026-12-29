import { chromium } from "playwright";
import assert from "node:assert/strict";
import { fresh } from "./src/game/data.ts";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("response", (r) => {
  if (r.status() >= 400) console.log(r.status(), r.url());
});
p.setDefaultTimeout(15000);
const old = fresh({
  name: "Riski",
  id: "SKN-999",
  avatar: 2,
  difficulty: "Normal",
  xp: 900,
  energy: 30,
  reputation: 10,
  integrity: 50,
  level: 20,
});
old.step = 11;
old.notes[0].body = "Imported from Phase 1";
old.emails[0].read = true;
const text = (name) => p.getByText(name, { exact: true }).first();
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const account = () => p.getByLabel("Account and save slots").click();
const finish = () =>
  p.getByRole("button", { name: "Confirm", exact: true }).click();
async function home() {
  await p.locator(".task>button").first().click();
  await click("Return to Main Menu");
  await finish();
  await text("Continue").waitFor();
}
try {
  p.setDefaultNavigationTimeout(30000);
  await p.goto((process.env.PO_TEST_URL ?? "http://localhost:5173") + "/play");
  await p.evaluate(
    (data) =>
      localStorage.setItem(
        "po-pending-v1",
        JSON.stringify({ version: 1, game: data }),
      ),
    old,
  );
  await account();
  await click("Play as Guest");
  await click("Import Progress");
  await click("Skip");
  await text("Riski").waitFor();
  await text("Lv. 3").waitFor();
  assert.ok(await p.evaluate(() => !!localStorage.getItem("po-pending-v1")));
  await home();
  await account();
  await click("Upgrade account");
  const name = "Ayu" + Date.now();
  await p.locator("dialog input").nth(0).fill(name);
  await p
    .locator("dialog input")
    .nth(1)
    .fill(name + "@example.org");
  await p.locator("dialog input").nth(2).fill("test-password");
  await click("Upgrade");
  await p.locator("dialog").first().waitFor({ state: "hidden" });
  await account();
  await text(name).waitFor();
  await click("View details");
  const profileLink = await p
    .getByText("Export profile", { exact: true })
    .getAttribute("href");
  const profile = decodeURIComponent(profileLink.split(",")[1]);
  assert.deepEqual(Object.keys(JSON.parse(profile)).sort(), [
    "avatar",
    "difficulty",
    "name",
    "version",
  ]);
  await p.getByLabel("Save name 1").fill("Ayu imported");
  await click("Rename");
  await p.locator("button:disabled").filter({ hasText: "Rename" }).waitFor();
  await p.locator(".slot").nth(1).getByText("New Game").click();
  await p.getByLabel("Import profile", { exact: true }).setInputFiles({
    name: "profile.json",
    mimeType: "application/json",
    buffer: Buffer.from(profile),
  });
  await p.waitForFunction(
    () =>
      document.querySelector('input[placeholder="Your name"]')?.value ===
      "Riski",
  );
  await p.getByPlaceholder("Your name").fill("Bintang");
  await click("Start Working");
  await click("Skip");
  await click("Skip tutorial");
  await text("Bintang").waitFor();
  assert.equal(await p.getByText("Imported from Phase 1").count(), 0);
  await home();
  await account();
  await p.locator(".slot").first().getByText("Load").click();
  await text("Riski").waitFor();
  await p.getByText("Imported from Phase 1").first().waitFor();
  await home();
  await account();
  await click("Logout");
  await finish();
  await p.locator("dialog").first().waitFor({ state: "hidden" });
  await account();
  await click("Login");
  await p
    .locator("dialog input")
    .nth(0)
    .fill(name + "@example.org");
  await p.locator("dialog input").nth(1).fill("test-password");
  await click("Login");
  await click("Continue");
  await text("Riski").waitFor();
  console.log(
    "Import, upgrade, slot rename and switching, logout and login passed",
  );
  assert.deepEqual(errors, []);
} catch (error) {
  console.error((await p.locator("body").innerText()).slice(-400));
  throw error;
} finally {
  await browser.close();
}
