import { test, expect } from "playwright/test";
import { preview } from "vite";

let server;
test.beforeAll(async () => {
  if (process.env.PO_DOCKER_TEST !== "yes") {
    server = await preview({
      preview: { port: 4188, host: "127.0.0.1", strictPort: true },
    });
  }
});
test.afterAll(async () => {
  await server?.close();
});
test("portfolio loads independently and supports direct navigation", async ({
  page,
}) => {
  const requests = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "PO PENDING", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  expect(requests.some((u) => /engine-.*js|\/api\/v1\//.test(u))).toBe(false);
  await page.goto("/technology");
  await expect(page.locator("#technology")).toBeInViewport();
});
test("demo isolates saves and can restart offline", async ({
  page,
  context,
}) => {
  await page.goto("/demo");
  await page.locator("canvas").waitFor();
  await page.evaluate(() =>
    localStorage.setItem("po-pending-v1", "preserve-fixture"),
  );
  await page.getByRole("button", { name: "Skip intro" }).click();
  await expect(
    page.getByRole("button", { name: "Open MailBox" }),
  ).toBeVisible();
  await page.waitForFunction(
    async () => {
      const paths = (
        await (
          await caches.open(
            (await caches.keys()).find((k) => k.startsWith("po-static-")),
          )
        ).keys()
      ).map((r) => new URL(r.url).pathname);
      return (
        paths.some((p) => p.includes("/engine-")) &&
        !paths.some((p) => p.startsWith("/api/"))
      );
    },
    undefined,
    { timeout: 60000 },
  );
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("canvas")).toBeVisible({ timeout: 30000 });
  expect(await page.evaluate(() => localStorage.getItem("po-pending-v1"))).toBe(
    "preserve-fixture",
  );
});
