# Progression balance

From backend run

```sh
go run ./cmd/simulate -mode standard -players 200 -seed 42 -strategy all -difficulty Normal -out ../docs/balance-standard.json
```

The [recorded run](balance-standard.json) uses 120 workdays per Junior. Each strategy runs the same 200 seeded PCG streams. Throughput, discounts, timeliness and compliance drive synthetic orders. For sensitivity checks change -difficulty to Relaxed or Challenging, -mode to quick, legacy or endless, or -days for a shorter horizon. Endless defaults to 240 days.

| Strategy | Mean orders | Mean level | Mean final KPI | Promoted | Specialized | CPO | Mean warnings |
|---|---:|---:|---:|---:|---:|---:|---:|
| Casual | 71.53 | 29.95 | 70.85 | 173 | 52 | 0 | 1.17 |
| Efficient | 139.59 | 38.33 | 90.81 | 200 | 199 | 31 | 0.19 |
| Negotiator | 126.45 | 37.41 | 88.08 | 200 | 197 | 1 | 0.44 |
| Compliance | 121.92 | 36.66 | 86.59 | 200 | 200 | 2 | 0 |
| Aggressive | 138.31 | 38.55 | 78.78 | 53 | 8 | 0 | 2.27 |
| Balanced | 134.34 | 38.10 | 90.46 | 200 | 200 | 29 | 0.05 |

The initial 28% threshold multiplier produced a mean balanced level of 45.2. Raising Standard to 45% leaves room for late progression. Quick uses 20% to reduce early jumps. Of 1,200 runs, 63 finished as CPO. Aggressive throughput gives high XP but frequent warnings constrain promotion. Specialist progression and the low casual specialization rate deserve playtesting. These model frequencies depend on equal strategy weights.

The simulator reuses domain rules for levels, grades, eligibility, compensation and endings. It approximates evidence, achievements and projects, excludes discretionary spending and skips SQL, UI time and NPC conversations. Missing final KPI contributes zero to the mean. Promotion times average successful cases only. Ending counts use the first matching ending. Wallet figures are projections before optional expenses.

## Verification

Set TEST_DATABASE_URL to an isolated migrated test database. Run `LONG_CAMPAIGN=1 go test -count=1 -v ./internal/server -run '^TestCareer$'` in a POSIX shell. PowerShell users can set `$env:LONG_CAMPAIGN='1'` first. This exercises 120 day closes, six payroll periods, a final report and an independent successor. Advanced roles and warning recovery use controlled state starting on day 21. The five-day browser run begins with an Intern. For tuning, keep seeds fixed and compare level, warning rates, role distribution and actual time needed for a workday.
