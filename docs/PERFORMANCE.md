# Office performance

Run `npm run test:phase6` against the local development services with Chrome installed. Keep Vite running without changing source or configuration. The test samples requestAnimationFrame over two seconds on the rooftop at 1280 × 720. Phaser publishes its own count of scene updates over the last roughly one-second window in the stage element's data-fps attribute.

| Local Chrome run | Browser callbacks/s | Phaser updates/s |
| --- | ---: | ---: |
| Original 60 limit | 144.5 | 48.0 |
| Adjusted 75 limit | 144.4 | 72.0 |

At 144 Hz each callback is about 6.94 ms apart. A strict 16.67 ms interval can require three callbacks. Allowing 13.33 ms permits two. The normal target remains 60 with a ceiling of 75. Low uses a ceiling of 32 to allow two ticks on a 60 Hz display. Actual rates depend on the device and workload. These short samples measure update frequency. They do not establish sustained GPU throughput or phone performance.

The production build reports a lazy engine chunk of 1,218.88 kB (337.46 kB gzip), above Vite's 500 kB warning threshold. Desktop-only play avoids loading Phaser. One scene renders the active floor and sleeps while the workstation is open. Textures are built on demand and reused between floors. Each 384 × 64 RGBA actor sheet costs about 96 KiB before renderer overhead. The engine keeps up to 64 actor sheets across floor changes (6 MiB of raw RGBA pixels). After updating sprites it removes the oldest unused sheets first. Sheets attached to players or NPCs, including offscreen staff, are protected even if future scenes need more than 64 active sheets.

For slower devices choose Low, turn off weather effects and reduce motion. Low skips dynamic shadows and reduces effect refresh frequency. Before release, profile repeated floor and outfit changes, browser backgrounding and a full day on a physical phone. Compare memory after leaving exploration and record frame-time percentiles during travel and rain.

## Repeated appearance and floor changes

Run `npm run test:world-memory` with Chrome installed. The script starts a temporary Vite server and runs the office scene without an API or a saved game. The local Chrome run cycled through 96 looks three times across 18 floor visits. The peak after updates was 64 registered actor sheets. Attached actor frames stayed valid and the canvas was removed on shutdown. This measures Phaser texture count only. Browser heap, GPU allocation and physical phone performance still need profiling.