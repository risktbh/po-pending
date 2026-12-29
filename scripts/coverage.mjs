import { spawnSync } from "node:child_process";
const run = spawnSync(
  process.execPath,
  [
    "node_modules/vitest/vitest.mjs",
    "run",
    "--dir",
    "src",
    "--coverage",
    "--coverage.include=src/**/*.{ts,tsx}",
    "--coverage.exclude=src/**/*.test.ts",
    "--coverage.reporter=text",
    "--coverage.reporter=json-summary",
    "--coverage.reporter=html",
  ],
  { stdio: "inherit" },
);
process.exitCode = run.status ?? 1;
