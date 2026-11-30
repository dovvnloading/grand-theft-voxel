# Historical version-one Crown saves

These golden inputs were emitted by the unmodified `captureCheckpoint` and
`serializeSave` functions at revision
`8a5502f898bfe5019e1732af85206ed57cf62a1f`, using an isolated checkout. Each was
successfully restored with that revision's unmodified `restoreSave` before being
used to reproduce the fleet branch's compatibility regression.

| Fixture | Retained vehicle role | Historical condition values |
| --- | --- | --- |
| `crown-player-floor-1.json` | Player in an open-city shift | player 1; Crown target 0.5 |
| `crown-courier-floor-1.json` | Unattended courier transport; player drives the starter | city vehicle 1; Crown target 0.5 |
| `crown-companion-floor-1.json` | Player and extraction companion | player/companion 1; Crown target 0.5 |
| `crown-player-floor-35.json` | Ordinary P00 recovery | player 35; Crown target 17 |

All vehicle records predate `modelId`. The differing health fields are intentional
output from the old writer, not malformed test data. Tests load these exact files,
verify migration and repeated round trips, and construct contradictory negative
cases from them. Do not regenerate these fixtures with the current serializer:
doing so would erase the compatibility case they preserve.
