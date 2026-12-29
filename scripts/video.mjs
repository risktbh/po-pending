import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const base = process.env.PO_TEST_URL ?? "http://127.0.0.1:8088";
const browser = await chromium.launch({ channel: "chrome" });
const size = { width: 1920, height: 1080 };
const warm = await browser.newPage();
await warm.goto(base + "/demo");
await warm.locator("canvas").waitFor({ timeout: 90000 });
await warm.close();
mkdirSync("docs/portfolio", { recursive: true });
const p = await browser.newPage({
  viewport: size,
  recordVideo: { dir: "screens", size },
});
const video = p.video();
const wait = (ms) => p.waitForTimeout(ms);
const click = async (name, ms = 5000) => {
  await p.getByRole("button", { name }).first().click();
  await wait(ms);
};
try {
  await p.goto(base);
  await p.locator(".hero img").waitFor();
  await wait(5000);
  await p.getByText("Quick Demo", { exact: true }).click();
  await p.locator("canvas").waitFor();
  await wait(2000);
  await click("Temui Dimas", 4500);
  await click("Meja saya", 4000);
  await click("Open MailBox", 5500);
  await click("Review & send RFQ", 7500);
  await click(/Piksel Mandiri/, 5000);
  await click("Send offer", 6500);
  await click("Accept & request approval");
  await click("Approve & issue PO");
  await click("Advance to delivery", 3500);
  await p.locator(".guide input").fill("10");
  await wait(2500);
  await click("Verify & pay", 6500);
  await p.getByText("First Purchase Order", { exact: true }).waitFor();
  await p.getByText("Home", { exact: true }).click();
  await wait(3800);
  await p.close();
  await video.saveAs("docs/portfolio/quick-demo.webm");
  console.log("Saved demo");
} finally {
  await browser.close();
}
