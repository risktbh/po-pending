import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const base = process.env.PO_TEST_URL ?? "http://localhost:5173";
const standalone = base.startsWith("file:");
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
const calls = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("request", (r) => {
  if (r.url().includes("/api/v1/") || (standalone && /^https?:/.test(r.url())))
    calls.push(r.url());
});
const click = (name) => p.getByRole("button", { name }).first().click();
const shoot = async (name) =>
  p.screenshot({ path: "docs/screenshots/" + name + ".png" });
try {
  mkdirSync("docs/screenshots", { recursive: true });
  await p.goto(base, { timeout: 90000 });
  if (standalone) {
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.locator(".guide").waitFor({ timeout: 15000 });
  } else {
    await p.locator(".hero img").waitFor();
    await p.evaluate(() => document.fonts.ready);
    await shoot("01-landing-page");
    for (const [width, height] of [
      [1920, 1080],
      [1600, 900],
      [1440, 900],
      [1366, 768],
      [1280, 720],
      [1024, 768],
      [768, 1024],
      [430, 932],
      [390, 844],
      [360, 800],
    ]) {
      await p.setViewportSize({ width, height });
      assert.ok(
        await p
          .locator(".folio")
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        String(width),
      );
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.getByText("Quick Demo", { exact: true }).click();
  }
  await p.locator("canvas").waitFor({ timeout: 60000 });
  await click("Pause");
  await click("Resume");
  await click("Temui Dimas");
  await p.getByText(/Dimas · Budi/).waitFor();
  await click("Meja saya");
  await click("Open MailBox");
  await p.locator(".mailList").waitFor();
  await click("Review & send RFQ");
  await click(/Piksel Mandiri/);
  await click("Send offer");
  await click("Accept & request approval");
  await click("Approve & issue PO");
  await click("Advance to delivery");
  await p.locator(".guide input").fill("9");
  assert.ok(await p.getByText("Verify & pay").isDisabled());
  await p.locator(".guide input").fill("10");
  await click("Verify & pay");
  await p.getByText("First Purchase Order", { exact: true }).waitFor();
  assert.match(await p.locator(".guide").innerText(), /4.726.000/);
  if (standalone) {
    await click("Replay");
    await p.getByText("Selamat datang, Ayu").waitFor();
  }
  assert.deepEqual(calls, []);
  assert.deepEqual(errors, []);
  console.log(
    standalone
      ? "Standalone tour and replay passed offline"
      : "Demo passed · no API requests · ten landing widths",
  );
} catch (e) {
  console.log(errors, (await p.locator("body").innerText()).slice(-450));
  await p.screenshot({ path: "screens/demo-error.png" });
  throw e;
} finally {
  await browser.close();
}
