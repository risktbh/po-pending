import { chromium } from "playwright";
import assert from "node:assert/strict";
const errors = [];
let world;
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(12000);
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
p.on("response", async (r) => {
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
  const labels = {
    "p5-profile": "13-career-progression",
    "p5-skills": "14-skill-tree",
    "p5-mobile": "15-achievements",
    "p5-pay": "16-performance-review",
  };
  await p.screenshot({
    path: labels[name]
      ? (process.env.PO_TEST_SHOTS ?? "docs/screenshots/") + labels[name] + ".png"
      : "screens/" + name + ".png",
  });
};
const click = async (text) =>
  p.getByText(text, { exact: true }).first().click({ timeout: 15000 });
try {
  await click("New Game");
  await click("Play as Guest");
  await p.getByPlaceholder("Your name").fill("Ayu");
  await p.getByLabel("Career mode").selectOption("quick");
  await p.getByLabel("Start as Intern").check();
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

  const wait = async (condition) => {
    for (let i = 0; i < 120; i++) {
      if (condition()) return;
      await p.waitForTimeout(100);
    }
    throw Error("condition failed " + condition);
  };
  const profile = () => world?.career.profile;
  const saved = () =>
    p.locator('.task [aria-label="Saved"]').waitFor({ timeout: 12000 });
  for (const s of [
    "In Review",
    "RFQ",
    "Pending Approval",
    "Approved",
    "Completed",
  ]) {
    await click("Set " + s);
    await saved();
  }
  await click("Approval Center");
  await p.getByText("PR-1002", { exact: true }).first().click();
  await click("Set Approved");
  await saved();
  await click("Set Completed");
  await wait(() => profile()?.Counts.complete === 2);
  assert.ok(
    profile().Level > 1 &&
      profile().Badges["1"] &&
      world.career.missions[0].Done,
  );
  const funds = world.budget.available_budget;
  await p.locator(".careerKey").click();
  await shot("p5-profile");
  await click("Skills");
  await p.locator(".skillRows button").first().click();
  const confirm = () =>
    p.locator(".confirmCareer").getByText("Confirm", { exact: true }).click();
  await confirm();
  await wait(() => profile().Skills["1"]);
  await shot("p5-skills");
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Achievements");
  await shot("p5-mobile");
  assert.ok(
    await p
      .locator(".people")
      .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
  );
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.getByLabel("Close dialog").click();
  for (let day = 1; day <= 5; day++) {
    await saved();
    await p.locator(".task>button").first().click();
    await click("End Workday");
    await p.getByRole("button", { name: "Confirm", exact: true }).click();
    await wait(() => profile().Closed === day);
    if (day < 5) {
      await click("Start next working day");
      await wait(() => profile().Day === day + 1);
    }
  }
  assert.equal(profile().Tier, 1);
  assert.equal(profile().SalaryTotal, 750000);
  assert.ok(profile().BonusTotal > 0);
  assert.equal(profile().Badges["24"], 5);
  await shot("p5-pay");
  await click("Review & OfficeMart");
  await p.locator(".people nav").getByText("OfficeMart").click();
  await p.locator(".peopleTile").first().getByText(/Buy/).click();
  await confirm();
  await wait(() => profile().Owned["1"]);
  await click("Equip Classic Coffee Mug");
  await wait(() => profile().Equipped.Mug === "1");
  await shot("p5-mart");
  assert.equal(funds, world.budget.available_budget);
  await saved();
  world = undefined;
  await p.reload();
  await click("Continue");
  await wait(() => profile()?.Closed === 5);
  assert.equal(profile().Equipped.Mug, "1");
  assert.equal(profile().SalaryTotal, 750000);
  assert.equal(profile().Tier, 1);
  await p
    .getByText(/New Game Plus · Slot/)
    .first()
    .click();
  await confirm();
  await wait(() => world.career.history.some((h) => h.kind === "prestige"));
  assert.deepEqual(errors, []);
  console.log(
    "Quick career, XP, badges, skills, promotion, payroll, shop, reload, NG+ passed",
  );
} catch (e) {
  await shot("p5-error");
  console.log((await p.locator("body").innerText()).slice(-700));
  throw e;
} finally {
  await browser.close();
}
