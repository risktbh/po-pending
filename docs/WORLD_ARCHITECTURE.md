# Locations and map editing

| ID | Destination |
|---|---|
| P | Parking, security and entrance |
| G | Attendance, reception, production and warehouse |
| 2 | Procurement desks, print area, manager, meeting room and pantry |
| 3 | Finance, HR, IT and GA |
| 4 | Meals, lounge and executives |
| R | Garden and rest |

Edit src/world/maps.json. Each floor has a square size, a safe spawn pair, fixtures and employees. Separate entries with a vertical bar. Each entry starts with kind, X and Y in tiles followed by an optional display label. Employee entries start with numeric ID. A label adds a target to the directory. A fixture occupies one tile. Place adjacent segments for a longer wall or table. Use the art registry in art.ts and connect new verbs in Office.tsx and office.go.

Run `node world-assets.mjs` at the root to update the manifest and backend/internal/server/maps.json. Go embeds its own copy because the backend Docker build has an isolated context. Rebuild the API, run npm test and TestOfficeRules, then check routes and overlap in Chrome. The active scene draws only the current floor. The schedule computes destinations for all floors.
