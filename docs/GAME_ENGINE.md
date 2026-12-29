# Phaser integration

In API mode opt into Jelajahi kantor during registration or from desktop Settings → Accessibility. The choice is stored per save. Offline mock play retains the original desktop. World graphics preferences stay in this browser.

OfficeShell owns the two presentations. It dynamically imports the Phaser 3.90 renderer only on demand. Phaser AUTO prefers WebGL and supports Canvas. A single Office scene loads one floor at a time. Floor changes restart the scene, reusing textures. The React cleanup removes global listeners, unsubscribes Zustand, stops audio sources and destroys the game. An import completing after unmount is ignored.

Use WASD, arrows or the touch stick. Hold Shift to run. Click or tap a tile or named object, double-click to run. E or Space interacts. Use M for the map, J or Tab for objectives and Esc for options. Wheel and pinch zoom. The proximity button and keyboard-accessible map provide alternatives to precise picking. See [world architecture](WORLD_ARCHITECTURE.md).
