# Asset inventory • 1.0.0-rc.1
The [generated inventory](asset-manifest.json) covers 92 procedural asset families across six floors. Run `node world-assets.mjs --check` to compare the embedded Go maps and generated inventory with the frontend. [Drawing guide](ASSET_GUIDELINES.md).

|Source|Use and provenance|
|---|---|
|src/world/art.ts and sound.ts|Project canvas sprites, poses, fixtures and synthesized effects|
|src/components/ui.tsx and lucide-react|Desktop icons and UI glyphs. Retain package notices.|
|public/city.png and office.png|Existing wallpaper art supplied with this project. Retain originals and confirm redistribution rights before public release.|
|public/icon.svg|Original folder and purchase request mark for this candidate|
|public/floor.png, trade.png, desktop6.png, inspection.png, p5-skills.png, p5-mart.png|Local captures of the application using the fictional Ayu career|
|Fontsource packages|Pixelify Sans, IBM Plex Sans, VT323 Latin subsets. Retain each package license.|

The build generates a content-derived static cache version and embeds the exact output paths in sw.js. Private game data has no place in the manifest.
