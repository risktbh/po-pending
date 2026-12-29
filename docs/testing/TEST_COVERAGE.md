# Coverage
Windows, Go 1.27.5, PostgreSQL 18, Node 24 and Vitest V8. The server run used an isolated seeded database. Go cover measured statements across commands and packages. The frontend run included TypeScript and TSX under src except test sources. Playwright runs are outside the V8 unit report.

|Area|Result|
|---|---:|
|Go overall|67.9%|
|game|100%|
|career|91.4%|
|dialogue|74.6%|
|server|71.5%|
|sim|75.6%|
|Frontend statements|242 / 3687 (6.56%)|
|Frontend branches|185 / 3109 (5.95%)|
|Frontend functions|75 / 1294 (5.79%)|
|Frontend lines|220 / 3216 (6.84%)|

40 frontend tests passed in six files. The clock, request transitions and window modules reached 95.65%, 90% and 96.96% statement coverage respectively. The overall numbers include unexercised UI and Go commands. The 75% backend target is unmet. No separate financial-domain score was established. Additional component, queue, recovery and accounting tests remain important.

Run `npm run test:coverage` to regenerate coverage/index.html. In backend run `go test -coverprofile=coverage.out ./...` then `go tool cover -func=coverage.out`. Quote the full flag with its value in PowerShell.
