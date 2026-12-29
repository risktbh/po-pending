import { readFile, writeFile } from "node:fs/promises";
const check = process.argv.includes("--check");
const source = await readFile("src/world/maps.json", "utf8");
const maps = JSON.parse(source);
const fixtures = new Map();
for (const floor of Object.values(maps)) {
  for (const row of floor.items.split("|")) {
    const [id, , , label] = row.split(" ");
    fixtures.set(id, Boolean(label) || fixtures.get(id) || false);
  }
}
const assets = [];
function add(
  id,
  category,
  variants = [0],
  collision = false,
  interact = false,
  animation = "static",
) {
  assets.push({
    id,
    category,
    textureKeys: variants.map((v) => id + v),
    source: "src/world/art.ts#asset",
    frame: [128, 128],
    anchor: [64, 104],
    collision: collision ? [1, 1] : [0, 0],
    interaction: interact ? "neighbor of labeled instance" : null,
    animation,
  });
}
add("tile", "floor", [0, 1, 2, 3, 4, 5, 6, 7]);
for (const id of ["wall", "window"]) add(id, "boundary");
if (!fixtures.has("pallet")) add("pallet", "shipment preview");
add("decor", "desk accessory", ["{itemId}"]);
for (const [id, interactive] of [...fixtures].sort()) {
  const near = ["door", "desk", "lift"].includes(id);
  add(
    id,
    "fixture",
    near || id === "scan" ? [0, 1] : [0],
    true,
    interactive,
    near
      ? "proximity"
      : id === "scan"
        ? "pulse"
        : id === "box"
          ? "pallet until delivery"
          : "static",
  );
}
const { poses } = await import("./src/world/art.ts");
for (const pose of poses) {
  assets.push({
    id: "actor." + pose,
    category: "character",
    textureKeys: ["actor.{id}.{direction}." + pose + ".{look}"],
    source: "src/world/art.ts#actor",
    frame: [48, 64],
    anchor: [24, 60],
    collision: [1, 1],
    interaction: "neighbor for NPCs",
    animation: {
      frames: 8,
      directions: 8,
      playerFrameMs: { idle: 240, run: 80, sit: 90, stand: 90 }[pose] ?? 115,
    },
  });
}
for (const [file, data] of [
  ["backend/internal/server/maps.json", source],
  ["docs/asset-manifest.json", JSON.stringify(assets, null, 2) + "\n"],
]) {
  if (check) {
    const current = await readFile(file, "utf8");
    if (current.replaceAll("\r\n", "\n") !== data.replaceAll("\r\n", "\n"))
      throw Error(file + " is outdated. Run node world-assets.mjs");
  } else await writeFile(file, data);
}
console.log(
  assets.length + " assets across " + Object.keys(maps).length + " floors",
);
