# After Hours: rare street racing

After Hours adds discoverable nighttime races to the existing city simulation. The cars use normal vehicle physics, traffic perception, damage, road geometry and police systems. Entry, results, reputation and rival memories use the existing checkpoint and reward ledger.

## Find a meet

The city clock advances from its opening time of 23:18. A full day lasts 48 minutes of simulation time, with gradual dusk and dawn lighting. Pausing also pauses this clock. Crews assemble from 21:00 until 05:30. Dawn disperses an unentered meet; a paid race can finish after sunrise.

Meets are uncommon, temporary encounters. The director initially waits 90–180 seconds of eligible nighttime play, then looks for a clear course near the player. Completed or dispersed meets normally impose a further 6–10 minute quiet interval. A crew waits for 165 seconds. Traffic or an obstructed grid can prevent an event from assembling; the director tries again later.

Find the actual cars. Cones, checked start paint, work lamps, a timing table and idling engines identify the gathering. A meet becomes known within roughly 92 metres with a clear approach. Only then does it appear on the atlas and in the journal. The nearby entry card disappears beyond 105 metres, while the discovered map marker remains until the meet ends.

Races are available to Mara between jobs and story encounters, with no active pursuit, recovery, indoor visit or other side activity. Racing reserves the relevant interactions until the result or retirement is settled.

## Enter and drive

Bring a stopped, roadworthy civilian car: at least 45 condition, no fire, enough performance for the course, and dimensions suitable for the street grid. Motorcycles, emergency vehicles, military vehicles, commercial and service rigs, heavy vehicles and stolen rival cars are refused. Pull within 34 metres of the meeting point and use the normal interaction control: **E** by default, controller **Y**, or touch **USE**. Rebound keyboard controls are shown correctly.

The first interaction states every finishing return and the rules. A second interaction within 12 seconds commits the entry fee. No cash is taken if the grid is blocked or a rival car cannot start. The player takes the fourth position in a single-file grid that leaves the opposing lane open. The start holds the pedals through **READY → 3 → 2 → 1 → GO**.

| Course | District | Length | Entry | First | Second | Third | Fourth |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Last Ferry | Breakwater | 640 m | $75 | $225 | $60 | $15 | $0 |
| Shift Change | Switchyard | 960 m | $125 | $375 | $100 | $25 | $0 |
| Afterimage | Blackglass | 1,280 m | $200 | $600 | $160 | $40 | $0 |

Each course is one lap. Returns are gross cash returned, including any recovery of the original stake; they are not profit. A clean finish adds 20% of the entry fee, including for fourth place. The result receipt separates stake, cash returned, included clean bonus and net result.

The timing slip shows position, elapsed time, lap, the next numbered gate, distance, turn guidance, penalties and standings. The world maintains the next two gate sets, while the atlas shows the discovered course and actual competing cars. Gates must be crossed in order and in the correct direction. Skipping to the finish, driving backward through a marker, or an implausible discontinuous move does not advance the race. Penalties count toward official finishing time; a provisional finish remains open long enough for another car to beat that adjusted time.

## The crew remembers

| Driver | Car | Driving character |
| --- | --- | --- |
| June “Switch” Serrano | Vandal Circuit | Fastest and most precise; closes racing room when provoked. |
| Cal “Dime” Dyer | Kestrel Endurance | Values a clean car and getting home; responds defensively. |
| Len “Fuse” Ward | Revere Stock | Heavy, slower car; angers quickly and will counter-ram after sustained provocation. |

Rival pace is established when the entry is accepted. There is no position-based speed boost or teleport catch-up. They steer, accelerate, brake, avoid traffic, look for passing space and attempt bounded reverse recovery through the same simulation as other cars. Damage and fire can force retirement. A rival's completed finish remains valid even if that car crashes afterward.

A minor scrape receives a proportionate warning. Contact is attributed from the incoming motion of both cars, and an attacking rival cannot manufacture anger from its own hit. Deliberate heavy contact adds three seconds and a strike. Repeated ramming increases the particular rival's anger, removes the clean bonus, escalates blocking and can cause disqualification. Three strikes, or sufficiently sustained destructive contact, forfeit the race.

Leaving the course warns the player after a short interval and allows six seconds to recover. Sustained cutting adds five seconds and a strike, with time between repeated penalties. It angers all three drivers according to their temperaments: repeated cheating can provoke defensive driving before the third strike disqualifies the player. Ordered gates remain mandatory regardless of penalties.

Weapon discharges or detonations near the crew, attacks on a competing car, or a serious player-caused injury to a nearby bystander stop an unsettled race, forfeit the pot, damage crew standing, impose a longer entry ban and trigger police attention. A missed bat swing or the act of throwing a canister is not reported as gunfire; actual hits and detonations have their own consequences. Attacking parked participants before paying also matters: warnings escalate into dispersal, bans and normal traffic behavior—cautious drivers flee while a bold driver can answer an in-car threat. Stealing a waiting rival's car cancels the meet rather than letting the player move a competitor away and then pay to race. Violence after an already settled finish is recorded as a new consequence without rewriting the honest finishing receipt. The retaliation display states that the payment stands. A later, lesser offense never shortens an existing ban.

Aggression is bounded. An angry rival can deny a lane, and a sufficiently bold driver can attempt a short counter-bump. Race retaliation lasts at most 18 seconds after disqualification, requires a nearby drivable target, and does not chase the player on foot. Standard police and traffic behavior continue separately. Clean finishes improve crew respect and reduce stored grudges; disruptive conduct persists across saves.

## Retirement and persistence

The pause menu offers an explicit retirement confirmation with the committed stake. Changing cars, abandoning the entered car for more than ten seconds, wrecking it, running out of time or making no progress also ends the run. Leaving the car during the countdown or race puts its return deadline and distance on the timing slip. A race broken up by police is not described as a voluntary withdrawal. Retirement is unavailable after crossing the finish while official penalty timing is pending.

Paying the entry commits the cash, entered car and a serial-numbered receipt immediately. Each settlement uses a unique `race_pay_` reward key, including a zero-dollar forfeit. A reload with an unsettled paid entry records an interrupted race: the crew disperses and the stake remains spent. It cannot resurrect a running field or issue a second payout. Recovery commits the forfeit without replacing the existing recovery position with an unsafe pose.

The version-one save format remains backward compatible. Older saves without racing data receive a fresh record. New data validates course IDs, rival IDs, finite bounded counters, aggregate records, entry stake and payment serials. The journal keeps discovered circuits, starts, wins, clean finishes, best adjusted times, standing and the latest result. Event cleanup relinquishes vehicles acquired by the player and protects retained cars, garage cars and both protagonists' transport.

## Implementation map

| Area | Source |
| --- | --- |
| Courses, drivers, incident dialogue | `game/street-racing-content.ts` |
| State and hooks | `game/street-racing-types.ts` |
| Director, entry, AI, gates, conduct, settlement | `game/core/street-racing.ts` |
| Backward-compatible save reader | `game/core/street-racing-save.ts` |
| Shared day/night clock | `game/world-clock.ts` |
| Meet props, grid and gates | `game/render/street-racing.ts` |
| Timing slip, receipts, retirement and journal | `game/ui-racing.ts`, `game/racing.css` |
| Queued CB dialogue | `game/racing-voice.ts` |

The simulation owns decisions and payments. Rendering, maps and audio consume that state and its events. Temporary race scenery and departing vehicles have bounded lifetimes. Rival motors use the ordinary vehicle audio context. Dialogue yields to campaign conversations, avoids stale repeated barks, and preserves captions without an audio device. See [dialogue and recording credits](street-racing-audio.md) for the five reused recordings and authored lines that remain caption-only.

## Release verification

The December 4, 2026 severe QA pass exercised 160 distinct existing regression cases across combat, arsenal integration, saves, controls, audio, climate, traffic and city life. All passed after repairing two failures that also reproduced on the incoming release: the first witnessed shot could be omitted from incident bookkeeping after a collision, and an older serialization assertion omitted the weapon store's existing `owned` field. The production TypeScript and Vite build passed. No new test cases, assertions, test tools or CI jobs were added; one existing expected-key assertion was maintained.

Manual simulation rehearsals cover all three routes with the normal city fleet, gate direction and ordering, penalty-adjusted settlements, collision blame, hostile retaliation, bystander and weapon consequences, save interruption, acquired-car cleanup and audio transitions. They use ordinary simulation controls for driving and are not human handling or visual acceptance evidence. The severe pass also identified an actual rival traffic gridlock requiring a focused driving correction; detailed before-and-after results are recorded in the [QA report](street-racing-qa.md).

The managed local preview relay remained unavailable. The extension browser rendered normal-zoom nighttime city gameplay, but its approximately one-frame-per-second cadence prevented meaningful race driving review; another visible browser reported that WebGL 2 was unavailable. Actual racing presentation, responsive layout, representative hardware performance and live listening acceptance remain unverified. Five existing recordings are available; 29 authored line variants remain caption-only because the speech service failed. The [QA report](street-racing-qa.md) distinguishes verified fixes from those remaining release-quality gates. This work does not claim a completed AAA approval.
