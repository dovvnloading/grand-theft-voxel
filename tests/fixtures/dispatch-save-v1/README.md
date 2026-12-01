# Dispatch-desk version-one saves

These golden inputs were emitted by the unmodified `captureCheckpoint` and
`serializeSave` functions at `main` revision
`aa7dadb3f09fbc60a9c5db6a43a3f5a99bb90599` (voiced opening, Denny's dispatch
desk and Siren Test, before vehicle models), using an isolated checkout and
that revision's own test helpers. Each was successfully restored with that
revision's unmodified `restoreSave` before being committed here.

| Fixture | What the old writer recorded |
| --- | --- |
| `dispatch-active-driving.json` | Accepted dispatch slip, Mara driving the repo car (57%) away from the yard. `sideVehicle` present, no `sideJob`. |
| `dispatch-active-on-foot.json` | Accepted dispatch slip, Mara still on foot at Denny's desk. `sideVehicle` present, no `sideJob`. |
| `crown-escape-floor-1.json` | Crown driven during the escape at 0.5%, no saved pose: player copy floored to 1%, target left at 0.5%. |
| `delivery-ticket-pending.json` | The Aster parked in the bay while Denny's signed ticket is pending (`deliveryVehicle`). |
| `siren-test-in-progress.json` | Siren Test accepted, Mara in Tess's coupe (`m04-bell`) at the first gate. |

All vehicle records predate `modelId`. Tests load these exact files, verify
migration and repeated round trips, and derive contradictory negative cases
from them. Do not regenerate them with the current serializer: doing so would
erase the compatibility cases they preserve.
