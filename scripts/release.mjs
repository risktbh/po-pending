import fs from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
fs.copyFileSync("node_modules/phaser/LICENSE.md", "dist/phaser-license.txt");
const files = fs
  .readdirSync("dist", { recursive: true })
  .filter(
    (f) =>
      fs.statSync("dist/" + f).isFile() && !f.endsWith(".map") && f !== "sw.js",
  )
  .map((f) => "/" + f.replaceAll("\\", "/"))
  .sort();
const digest = createHash("sha256");
digest.update(fs.readFileSync("scripts/sw.js"));
const html = fs.readFileSync("dist/index.html", "utf8");
let initial = 0;
for (const path of files) {
  const data = fs.readFileSync("dist" + path);
  if (path.startsWith("/assets/engine-") && path.endsWith(".js")) {
    const size = gzipSync(data).length;
    console.log("Office engine bytes", data.length, "gzip", size);
    if (size > 200000) throw Error("Office engine gzip budget exceeded");
  }
  digest.update(path).update(data);
  if (
    path.endsWith(".js") &&
    (html.includes(path) || path.startsWith("/assets/Portfolio-"))
  )
    initial += gzipSync(data).length;
}
console.log("Initial JS bytes (gzip)", initial);
if (initial > 250000) throw Error("Landing JS budget exceeded");
const version = "po-static-" + digest.digest("hex").slice(0, 16);
fs.writeFileSync(
  "dist/sw.js",
  "const version=" +
    JSON.stringify(version) +
    ",files=" +
    JSON.stringify(files) +
    ";\n" +
    fs.readFileSync("scripts/sw.js", "utf8"),
);
