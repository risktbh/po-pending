# NPC behavior

The server assigns profiles by stable contact code. Supplier codes cycle through seven profiles. Internal contacts have explicit styles. See internal/sim/model.go for normalized traits. ROUNDS_<profile name> overrides maximum rounds from 2 to 10.

| Profile | Baseline minutes | Rounds | Behavior |
|---|---:|---:|---|
| Friendly | 3 | 6 | Warm replies, high patience |
| Professional | 4 | 5 | Requests justification for partnership |
| Aggressive | 3 | 3 | Low patience and flexibility |
| Flexible | 4 | 6 | More room for service concessions |
| Opportunistic | 5 | 4 | Less room during shortages |
| Relationship | 3 | 6 | Extra trust modifier |
| Slow | 14 | 4 | Longer waits |

Office hours are 08.00–17.00, lunch 12.00–13.00. Supplier delays include trust, pressure, busy time and lunch. Pak Bambang meets at 09.00–10.20 and 14.30–15.30. A delegated approval is scoped to the selected pending request. A revised quote supersedes the pending approval.
