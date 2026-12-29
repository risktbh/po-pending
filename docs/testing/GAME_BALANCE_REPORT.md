# Career simulation
Seed 42, Normal difficulty, 200 players per strategy. The four raw reports cover 8,000 synthetic campaigns across ten strategies. [Quick](quick.json) · [Legacy](legacy.json) · [Standard](standard.json) · [Endless](endless.json).

From backend run `go run ./cmd/simulate -mode standard -players 200 -seed 42 -out standard.json`. Substitute quick, legacy or endless for the other runs. The endless sample ends at day 240. These are model estimates. Throughput, discount, timeliness and compliance are input assumptions. Newly named management and specialist workloads model different priorities and do not force a particular career branch.

In Standard, casual players averaged 71.53 completed orders and level 29.95. Efficient players averaged 139.59 and level 38.33. Only 53/200 aggressive players promoted versus 200/200 balanced players. Check the compliance penalty with real players before retuning. Individual RFQ availability, energy use and event timing require integrated play. Recruiter Quick Demo is tested separately from the Quick career.
