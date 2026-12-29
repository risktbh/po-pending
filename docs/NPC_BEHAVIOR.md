# Employee simulation

The API computes one destination per employee using game day and minute. Employee codes 0–8 use sim.Availability, also read by OfficeChat. The remaining characters use local staff IDs outside the supplier contact list. Pak Bambang goes to the meeting table at 09.00–10.20 and 14.30–15.30. Lunch moves staff to the fourth floor at 12.00–13.00. Dimas starts in the pantry. Agus alternates between receiving and staging. Off-duty employees have no active floor.

The renderer interpolates changed destinations on the same floor through A*. Cross-floor transitions reconstruct the actor. The server checks proximity to the scheduled destination so an employee in transit can require a short wait. Relationship gains use the Phase 4 chat cooldown. World dialogue uses deterministic lines. Supplier negotiation retains its separate provider options.
