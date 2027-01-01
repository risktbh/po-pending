import type { Plugin } from "vite";
export const officePhaser: Plugin = {
  name: "office-phaser",
  apply: "build",
  enforce: "pre",
  resolveId(source, importer) {
    if (source === "phaser")
      return this.resolve("./office-phaser.js", importer);
  },
  // Phaser uses webpack's "typeof FLAG" convention, including for disabled features.
  transform(code, id) {
    if (!id.includes("/node_modules/phaser/src/") || !id.endsWith(".js"))
      return;
    return code
      .replace(/typeof (WEBGL_RENDERER|CANVAS_RENDERER)\b/g, "true")
      .replace(
        /typeof (WEBGL_DEBUG|FEATURE_SOUND|PLUGIN_CAMERA3D|PLUGIN_FBINSTANT)\b/g,
        "false",
      );
  },
};
