import { defineConfig } from "playwright/test";
const docker = process.env.PO_DOCKER_TEST === "yes";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 120000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: docker ? "http://127.0.0.1:8088" : "http://127.0.0.1:4188",
    channel: "chrome",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
