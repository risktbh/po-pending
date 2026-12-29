# Memory and OfficeChat

## Conversation context

OfficeChat reads up to 12 prior messages in descending sequence order, scoped to the active save and conversation. The server handles Indonesian social questions, common abbreviations, acknowledgements, offers, document status and follow-ups. Exact PR and PO identifiers have priority over matching product words. Ambiguous matches prompt a question. Unknown document numbers never silently inherit the previous document. The last exchange supports short answers to questions about meals and revised quotations.

The server reads the current request and order each time. Supplier lookups only include orders issued to that supplier. A discount mentioned in chat is a claim by the player. Negotiation, approval and payment still require their own actions. A greeting or meeting can influence the tone without changing the underlying document. The desktop-only mock has a smaller local response set.

OfficeChat defaults to local rules. With [local Qwen3](AI_CONFIGURATION.md) enabled, social messages and up to six filtered prior turns may be sent to Ollama on loopback. Free-form topics, indefinite recall, promises and arbitrary sentence interpretation remain limited. Optional external greetings apply only to formal negotiation decisions.

## Relationship history

Save and NPC foreign keys isolate records. A memory includes a structured summary, source entity, workday, timestamp, actual trust delta, importance and expiry. Retain the top 50 per NPC by importance + 3 × day. Expiry day is creation day + 2 + floor(importance / 5).

The relationship feed returns recent summaries. OfficeChat uses mood and trust for selected responses and no longer prepends unrelated summaries to replies. Short summaries stay local. Eviction can remove trust annotations from old event history while preserving the recorded event result.

## Regression checks

Run Go tests with an isolated TEST_DATABASE_URL ending in _test, then npm test and node api-flow.mjs with the API and frontend running. The browser journey asks about lunch, laptop approval, a 4% offer, a missing revision and expected delivery. The integration test also checks a different contact, a supplier, a second PR and a completed PO.
