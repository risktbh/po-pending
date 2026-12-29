# Frontend bundle audit

|Production JS, gzip|Before|Candidate|
|---|---:|---:|
|Initial route incl. its page|240,940 bytes|73,113 bytes|
|Deferred engine|337.46 kB|337.49 kB|

The former root was the game menu. The new root is a portfolio page. Its 69.7% smaller startup script payload reflects deferral of gameplay. It does not measure time to interactive. scripts/release.mjs sums the index-linked JavaScript and the dynamic Portfolio chunk and rejects totals above 250,000 bytes. A Docker build measured 73,116 bytes. In Chrome the portfolio loaded without requests to the game API or Phaser.

The native build's largest chunks were engine 337.49 kB, shared gameplay 154.28 kB, React runtime 68.84 kB and play 11.98 kB compressed. The desktop stays under the 500 kB JS budget even counting optional app chunks. Explicit network and motion groupings originally forced preloads. Keeping a React runtime group and letting Rollup partition shared gameplay removed those preloads. Production minification is enabled with no source maps. The engine size warning remains. Latin subsets ship locally. Public screenshots are lazy except the hero. A visit to the demo primes offline scripts. The static worker excludes API and authenticated traffic.

ERP paginates six rows per view. The query layer supports cancellation and key-based invalidation. Desk enter/leave previously reloaded the whole resource set followed by communication polling. Both now skip those reads and refresh the simulation. Print, copier, meeting and clock-in actions retain the projection refresh. Long simulation history and broad store subscriptions remain profiling candidates. A full React render profile and exhaustive duplicate dependency audit are outstanding.

