import { chromium } from "playwright";
import assert from "node:assert/strict";
const golden = process.env.PO_GOLDEN === "yes";
const errors = [];
let world;
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({
  hasTouch: true,
  viewport: { width: 1440, height: 900 },
});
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
    parking: "04-office-world",
    office: "05-procurement-office",
    desktop6: "07-purchase-request",
    mobile6: "17-mobile-gameplay",
    inspection: "11-warehouse-inspection",
  };
  await p.screenshot({
    path:
      (process.env.PO_TEST_SHOTS ||
        (labels[name] || /^\d\d-/.test(name)
          ? "docs/screenshots/"
          : "screens/")) +
      (labels[name] || name) +
      ".png",
  });
};
const click = async (text) =>
  p.getByText(text, { exact: true }).first().click({ timeout: 17000 });
try {
  await p.getByText("New Game", { exact: true }).waitFor();
  await shot("02-main-menu");
  await click("New Game");
  await click("Play as Guest");
  await p.getByPlaceholder("Your name").fill("Ayu");
  await p.getByLabel("Career mode").selectOption("standard");
  await p.getByLabel("Start as Intern").check();

  await p.getByLabel("Jelajahi kantor").check();
  await p.getByLabel("Avatar 2", { exact: true }).click();
  await shot("03-character-creation");
  await click("Start Working");
  await click("Skip");
  await p.locator(".stage canvas").waitFor({ timeout: 20000 });
  await p.waitForTimeout(1300);
  const wait = async (fn) => {
    for (let i = 0; i < 150; i++) {
      if (fn()) return;
      await p.waitForTimeout(100);
    }
    throw Error("timeout " + fn);
  };
  const state = () => world?.office.state;
  await wait(() => state()?.Enabled);
  await p.keyboard.down("d");
  await p.waitForTimeout(360);
  await p.keyboard.up("d");
  await p.mouse.click(532, 398);
  await p.waitForTimeout(500);
  await shot("parking");
  const go = async (s, f) => {
    await click("Peta");
    if (f) await p.getByLabel("Lantai peta").selectOption(f);
    await p
      .locator(".world article button")
      .filter({ hasText: new RegExp("^" + s + "$") })
      .first()
      .click();
  };
  const dialog = async () =>
    p.locator(".world article").waitFor({ timeout: 12000 });
  const change = async (f) => {
    await dialog();
    await p
      .locator(".world article button")
      .filter({ hasText: new RegExp("^" + f + " ·") })
      .click();
    await wait(() => state().Floor === f);
    await p.waitForTimeout(500);
  };
  await go("Masuk gedung");
  await change("G");
  await shot("lobby");
  await go("Absensi");
  await dialog();
  await click("Absen masuk");
  await wait(() => state().In);
  await go("Lift");
  await change("2");
  await shot("office");
  await go("Dimas");
  await dialog();
  if (process.env.PO_NPC_FLOW === "yes") {
    const talk = p.locator(".world article");
    await talk.getByRole("button", { name: /dua alarm/ }).click();
    await talk.getByText(/alarm pertama/).waitFor();
    await talk.getByRole("button", { name: /semua email/ }).click();
    await talk.getByRole("button", { name: /semuanya tetap mendesak/ }).click();
    await talk.getByText(/waktu kirimnya paling mepet/).waitFor();
    await talk.getByRole("button", { name: /grup Procurement/ }).click();
    await talk
      .getByText(/Sudah saya teruskan/)
      .first()
      .waitFor();
    console.log("Dimas personal story, follow-up and group referral passed");
  }
  await click("Siap, Mas Dimas");
  await go("Meja saya");
  await click("Skip tutorial");
  await shot("06-desktop-simulator");
  await p.locator(".shortcut").first().dblclick();
  await p
    .locator(".mailList button")
    .filter({ hasText: "Laptop karyawan baru" })
    .first()
    .click();
  await click("Open PR-1001 in ProcureERP");
  await shot("desktop6");
  if (golden) {
    await click("Negotiate · Q-0-1");
    await click("Start negotiation");
    await p.getByLabel("Unit offer").selectOption("11000000");
    await click("Preview");
    await click("Send offer");
    await p
      .getByText("Accept terms", { exact: true })
      .waitFor({ timeout: 30000 });
    await shot("09-negotiation");
    await click("Accept terms");
    await click("Confirm accept");
    await click("View in ProcureERP");
    await p
      .getByText(/R1 · Negotiated/)
      .first()
      .waitFor();
    await click("Compare quotations");
    await shot("08-supplier-comparison");
    await p
      .locator("dialog button")
      .filter({ hasText: "PT Piksel Mandiri" })
      .first()
      .click();
    for (const s of ["In Review", "RFQ", "Pending Approval", "Approved"]) {
      if (s === "Approved") await shot("10-approval-workflow");
      await click("Set " + s);
      await p.locator('.task [aria-label="Saved"]').waitFor();
    }
  } else {
    await click("Approval Center");
    await p.getByText("PR-1002", { exact: true }).first().click();
    await click("Set Approved");
  }
  await wait(() => world.office.shipments.length > 0);
  const order = world.orders[0];
  assert.equal(order.total_amount, world.budget.committed_amount);
  assert.equal(world.budget.spent_amount, 0);
  if (golden) {
    assert.ok(order.total_amount < 118150000);
    assert.ok(world.career.missions[0].Done);
    assert.equal(
      world.budget.available_budget,
      world.budget.total_budget - order.total_amount,
    );
    await p
      .locator(".shortcut")
      .filter({ hasText: "Finance" })
      .first()
      .dblclick({ force: true });
    await p.getByText("Budget ledger", { exact: true }).waitFor();
    await shot("12-finance");
  }
  const eta = world.office.shipments[0].eta;
  console.log("Approved · ETA", eta);
  await p.waitForTimeout(500);
  await click("Leave Desk");
  await p.waitForTimeout(900);
  await go("Pak Bambang");
  await dialog();
  await shot("manager");
  await click("Tutup");
  await go("Mesin kopi");
  await dialog();
  await p
    .locator(".world article button")
    .filter({ hasText: "Kopi Susu" })
    .first()
    .click();
  await wait(() => state().Last === "Kopi Susu");
  await shot("pantry");
  await go("Meja saya");
  await p.locator(".mailList").waitFor({ timeout: 12000 });
  await click("Leave Desk");
  await p.waitForTimeout(1000);
  await click("Opsi");
  await click("Simpan posisi");
  await p.waitForTimeout(1200);
  const before = state();
  await p.reload();
  await click("Continue");
  await p.locator(".stage canvas").waitFor({ timeout: 16000 });
  await p.waitForTimeout(1000);
  assert.equal(state().Floor, "2");
  assert.equal(state().X, before.X);
  assert.equal(state().Y, before.Y);
  assert.equal(state().Facing, before.Facing);
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("mobile6");
  await p.getByRole("button", { name: "Peta", exact: true }).tap();
  await p.getByLabel("Lantai peta").waitFor();
  await p.getByRole("button", { name: "Tutup", exact: true }).tap();
  await click("Opsi");
  await click("Absen pulang");
  await click("Ya, pulang");
  await p.getByText("Waktunya pulang!").waitFor({ timeout: 10000 });
  await wait(() => state().Out);
  await p.setViewportSize({ width: 1440, height: 900 });
  for (let day = 2; day <= eta; day++) {
    await click("Start next working day");
    await wait(() => state()?.Day === day);
    await p.waitForTimeout(1200);
    await go("Masuk gedung");
    await change("G");
    await go("Absensi");
    await dialog();
    await click("Absen masuk");
    await wait(() => state().In);
    await p.waitForTimeout(600);
    if (day === eta) {
      await go("Inspeksi kiriman");
      await dialog();
      await shot("inspection");
      await click("Pindai kode");
      await p
        .getByLabel("Jumlah")
        .fill(String(world.office.shipments[0].quantity));
      await click("Terima dan verifikasi invoice");
      await wait(() => !world.office.shipments.length);
      assert.equal(world.budget.committed_amount, 0);
      assert.equal(world.budget.spent_amount, order.total_amount);
      assert.equal(world.orders[0].verified, true);
      assert.ok(world.career.profile.XP > 0);
      await p.waitForTimeout(800);
      if (golden) {
        assert.ok(Object.keys(world.career.profile.Badges).length > 0);
        assert.equal(
          world.budget.available_budget,
          world.budget.total_budget - order.total_amount,
        );
        await go("Lift");
        await change("2");
        await go("Meja saya");
        await p.locator(".careerKey").click();
        await click("Evaluate PO-1001");
        await p
          .locator(".confirmCareer")
          .getByText("Confirm", { exact: true })
          .click();
        await wait(() =>
          world.career.history.some(
            (h) => h.kind === "evaluation" && h.entity === "PO-1001",
          ),
        );
        await p.getByLabel("Close dialog").click();
        await click("Leave Desk");
        await p.waitForTimeout(1000);
      }
      for (const f of ["3", "4", "R"]) {
        await go("Lift");
        await change(f);
        await shot("floor" + f);
      }
      const fps = await p.evaluate(
        () =>
          new Promise((resolve) => {
            const start = performance.now();
            let frames = 0;
            function measure() {
              frames++;
              if (performance.now() - start < 2000)
                requestAnimationFrame(measure);
              else resolve((1000 * frames) / (performance.now() - start));
            }
            requestAnimationFrame(measure);
          }),
      );
      console.log(
        "Browser animation callbacks/s",
        fps,
        "Phaser scene updates/s",
        await p.locator(".stage").getAttribute("data-fps"),
      );
    }
    await click("Opsi");
    await click("Absen pulang");
    await click("Ya, pulang");
    await wait(() => state().Out);
    await p.waitForTimeout(800);
  }
  if (golden) {
    await click("Start next working day");
    await wait(() => state().Day === eta + 1);
    assert.equal(world.orders[0].verified, true);
    assert.equal(world.budget.spent_amount, order.total_amount);
  }
  assert.deepEqual(errors, []);
  console.log("office passed", state());
} catch (e) {
  await shot("w-error");
  console.log(errors, stateDebug());
  throw e;
} finally {
  await browser.close();
}
function stateDebug() {
  return world?.office?.state;
}
