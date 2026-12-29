# Local Chrome stability
Run `node scripts/stability.mjs` with port 5190 free. In a fresh reduced-motion mock context at 1440×900 the test opened and closed all twelve apps 30 times each, waited for frame removal and sampled after 500 ms and a requested garbage collection.

|Round|Used JS heap bytes|DOM nodes|JS listeners|Outstanding requests|
|---:|---:|---:|---:|---:|
|1|12260128|274|211|0|
|5|12868456|254|209|0|
|15|13450588|266|211|0|
|30|14378756|266|221|0|

Heap rose by 2,118,628 bytes between rounds 1 and 30. Listener count increased by ten. This sample does not establish a plateau or identify retained objects. A longer run with allocation snapshots is warranted.

`npm run test:world-memory` visited 54 floors, changed appearance 324 times and toggled desk sleep and wake 30 times. Peak registered actor sheets after updates was 64. The test verified attached frames, loop state and removal of the canvas on shutdown. This renderer test bypasses API work. The separate career journey reached day five and created a successor slot.
