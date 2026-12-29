import { pathToFileURL } from "node:url";
process.env.PO_TEST_URL = pathToFileURL("release/demo/index.html").href;
await import("./demo.mjs");
