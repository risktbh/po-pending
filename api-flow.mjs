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
p.setDefaultNavigationTimeout(30000);await p.goto((process.env.PO_TEST_URL ?? "http://localhost:5173")+"/play");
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
await click("Compare (3/3)");
await shot("hub");
await p.keyboard.press("Escape");
await mentor("OfficeChat");
await p.locator(".contacts button").first().click();
const chat = async (body, expected) => {
  const box = p.getByPlaceholder("Message…");
  const replies = p.locator(".log p:not(.mine)");
  const count = await replies.count();
  await box.fill(body);
  await p.locator(".active form button").filter({ hasText: "Send" }).click();
  await replies.nth(count).filter({ hasText: expected }).waitFor();
};
if (process.env.PO_LOCAL_CHAT === "yes") {
  await p.getByText(/Obrolan lokal.*Qwen3/).waitFor();
  await p.locator(".contacts button").nth(5).click();
  for (const line of ["Dim, gue grogi banget mau presentasi besok.", "Takut tiba-tiba lupa mau ngomong apa. Ada tips?"]) {
    await chat(line, /[a-z]/i);
    const answer = await p.locator(".log p:not(.mine)").last().innerText();
    assert.doesNotMatch(answer, /pengiriman|nomor PO|approval|harga/i);
    console.log("Dimas", answer);
  }
  await p.locator(".contacts button").first().click();
}
await chat("Pak, sudah makan belum?", /makan|sarapan|kantin|lapar|kenyang|bekal/i);
await chat("Gimana approval laptop kemarin?", /PR-1001/);
await chat("Supplier kasih diskon 4%", /potongan 4%/);
await chat("Belum Pak", /revisi tertulis/);
await chat("Kapan sampainya?", /jadwal kirim/);
console.log("OfficeChat topic, follow-up and receipt timing passed");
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
console.log("Guest save, note, refresh and day change passed");
await browser.close();
assert.deepEqual(errors, []);

