# Loopback load run
Windows amd64, Ryzen 5 5600H, local PostgreSQL 18 and native Go 1.27.5 API. Set PO_ISOLATED=yes only after starting an isolated synthetic instance on 127.0.0.1:18080. Run `npm run test:load`. Node fetch creates independent guests and advances through eight reads per client. The script covers bootstrap, player, requests, suppliers, notifications, messages, clock and analytics. No paid provider. Fixture setup is outside measured latency.

|Concurrent guests|Reads|Errors|p50 ms|p95 ms|p99 ms|
|---:|---:|---:|---:|---:|---:|
|1|8|0|6.10|170.02|170.02|
|10|80|0|10.64|218.86|251.90|
|25|200|0|31.89|1262.50|1364.44|

The first attempt failed during fixture creation after 12.16 seconds with HTTP 500 while other local tasks ran. PostgreSQL logged a disconnected client. The table is the subsequent complete run, before the partial index and pagination changes. Ten guests met the 300 ms p95 target in that sample. The 25-guest tail exceeded it. These are short bursts. CPU, goroutines, server memory and pool pressure were not sampled. Repeat on an otherwise idle host before making capacity claims.

## Final native build

After migration 5 and short-page count inference, the same driver ran against the rebuilt API on the same machine. This run added 25 synthetic guests and reconciliation reported zero inconsistent saves out of 67.

|Concurrent guests|Reads|Errors|p50 ms|p95 ms|p99 ms|
|---:|---:|---:|---:|---:|---:|
|1|8|0|3.72|13.64|13.64|
|10|80|0|7.12|108.73|130.90|
|25|200|0|22.19|167.34|196.81|

All three final samples met the 300 ms target. Database size, cache warmth and background load differed. The improvement cannot be attributed to the query changes alone. The sample excludes writes, fixture creation and sustained traffic.
