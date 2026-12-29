# Office art workflow

All world textures are original canvas drawings in [art.ts](../src/world/art.ts). The [manifest](asset-manifest.json) lists asset families and texture key patterns. Numeric variants and character appearances share drawing functions. Nothing downloads at runtime.

| Family | Frame in pixels | Anchor in pixels | Phaser key |
| --- | --- | --- | --- |
| Ground | 128 × 128 with a 64 × 32 diamond | 64,104 | tile0 through tile7 |
| Wall, fixture or accessory | 128 × 128 | 64,104 | kind followed by decimal variant |
| Actor | 48 × 64 with eight frames per row | 24,60 | actor.id.direction.pose.look |

Use a short lower camel case kind without trailing digits. Draw around the translated anchor, using whole pixels and the existing palette. Keep the bottom of a fixture at its projected foot. An awning can overhang a walkway. Place solid extensions as separate map cells. Wall and window art along the map edge relies on the grid bounds. Desk accessories reuse the footprint of the workstation.

1. Add the drawing in asset() or a pose in poses and actor(). Check each direction against the [animation conventions](CHARACTER_ANIMATION.md).
2. Place objects following the [map workflow](WORLD_ARCHITECTURE.md). A label exposes a navigation target. Reach it from a free neighboring tile. Add any new dynamic variants to world-assets.mjs.
3. With Node 24 run `node world-assets.mjs` and review both generated files. Commit the map copy and manifest together. The pretest check compares them without writing.
4. Inspect the result in Chrome on a narrow and a wide viewport. Walk behind the object and verify the foot, foreground transparency, label and interaction range. Rebuild the API after map changes.
