# The Back Room · Eight-ball at Union Taproom

Union Taproom's rear pool room used to be scenery. It is now a playable eight-ball table with simulated balls, cushions, pockets, spin and stroke power. Four regulars rotate through the room at night. Each one has a distinct way of playing, talking and betting. The table is open at all hours for a solo practice rack.

This document is the design and the implementation record. Darts, backroom cards, playable pinball and a jukebox with unlockable music remain possible future work. None of them is built here.

## Player flow

1. Walk to the cue rack beside the table and press the interact control. The prompt reads **Pick up a cue**.
2. The **Back Room** panel pauses the game. It lists the regulars in the room tonight, each with a greeting line, playing style, record against you and the stakes they will accept. Regulars who are out show when they usually arrive. **Practice rack** is always available and free.
3. Choose an opponent and a stake, then **Rack 'em**. The camera moves from the room to a steep view over the table. The table's long axis runs across landscape screens and up portrait screens. The city clock, room tone and weather keep running.
4. Play the rack. Players alternate turns under the house rules below. Opponents walk to the shot, size it up, take practice strokes and play it with the same physics.
5. At the end of the rack, money changes hands and the checkpoint is saved. Choose **Rack again**, take a counter-offer or **Step away**. Stepping away returns control beside the table.

A match is part of the transient room visit. Quitting mid-rack keeps the last checkpoint: the money and record from finished racks stay, and an unfinished rack is dropped.

## Physics

All simulation uses SI units in a table frame. `x` runs along the table, `y` runs across it and `z` points up. The renderer maps this frame onto the room at a fixed 1.15 scale, which leaves a 7-foot bar table legible beside the stylized characters.

| Quantity | Value |
| --- | --- |
| Playing surface | 1.981 × 0.991 m (7-foot bar table, cushion nose to cushion nose) |
| Ball | 57.15 mm diameter, uniform solid sphere (I = 2/5 mR²) |
| Corner mouth | ~124 mm between cushion noses, jaws funnel 10° |
| Side mouth | ~136 mm between noses, jaws funnel 12° |
| Sliding friction | μ = 0.20 |
| Rolling resistance | μ = 0.011 |
| Spin (vertical-axis) friction | μ = 0.044 |
| Ball–ball | e = 0.94, contact friction μ = 0.05 (cut- and spin-induced throw) |
| Cushion | e = 0.90 − 0.035·v (clamped 0.62–0.90), μ = 0.18 |
| Cue speed | 0.25–8.5 m/s, with finer control at the low end |

**Ball state.** Each ball carries position, velocity and full angular velocity. The contact-point slip `u = v + ω × (−R ẑ)` decides its state. A sliding ball decelerates along the slip, and the slip decays at 7/2·μg. When the slip reaches zero, the ball rolls with ω locked to v. Rolling decelerates under rolling resistance, and vertical-axis spin decays independently. Draw, follow and stun all come from this model: a stun shot stops the cue ball, backspin pulls it back, and topspin carries it through after contact. The same model makes a rolling ball's path curve as it comes off a cushion.

**Cue strike.** The cue is level, so there is no massé or jump. The strike point can be offset up to half a ball radius in any direction. A centre hit slides, then rolls at 5/7 of its initial speed. A hit 0.4R above centre rolls immediately. Side English sets vertical-axis spin and squirts the cue ball up to 0.7°.

**Collisions.** The integrator advances 240 substeps per second and finds every contact by exact time of impact inside each substep. Ball pairs solve a quadratic. Cushions and jaws are line segments, and cushion noses are points. Events are processed in time order, so a thin cut always meets the geometrically correct contact normal. Ball–ball contact applies a normal impulse plus a capped friction impulse in the plane. This reproduces throw and transfers side spin to the object ball. Cushion contact adds the English that alters a rebound.

**Pockets.** Each pocket has cushion noses, funnelled jaws and a drop zone set deep enough that a ball can rattle in the jaws, hang in the mouth or fall. A pocketed ball leaves the simulation and plays a short drop animation.

**Rack.** A seeded triangle places the eight in the centre and one solid and one stripe in the back corners. Gaps of 0.15–0.35 mm keep the rack slightly imperfect, so no two breaks are identical.

The simulation is deterministic for a given rack seed and stroke. Opponents plan against the same engine they shoot with.

## House rules

The room follows posted eight-ball house rules, close to WPA play with bar-room calling:

- The breaker shoots from behind the head string with the cue ball in hand. A legal break pockets a ball or drives at least four object balls to a cushion. An illegal break gives the opponent the next break of a fresh rack.
- An eight pocketed on the break is spotted. A break scratch is a foul.
- The table stays open after the break. The first ball pocketed legally afterwards assigns the groups. Hitting the eight first on an open table is a foul.
- A legal shot first contacts a ball from the shooter's group, or any object ball except the eight on an open table. After contact, a ball must be pocketed or any ball must reach a cushion.
- A foul gives the opponent ball in hand anywhere. Fouls include a scratch, the wrong ball first, no contact, or no cushion after contact.
- The shooter keeps the table after legally pocketing a ball from their group.
- Shooting the eight requires a called pocket. The guide proposes a pocket, and the player can pick a different one.
- Win by pocketing the eight legally in the called pocket. Lose by pocketing it early, in another pocket, or with a foul. Conceding the rack also loses it.

## Controls

The cue strokes directly. There is no oscillating meter.

| Action | Mouse | Keyboard | Controller | Touch |
| --- | --- | --- | --- | --- |
| Aim | Point at the table | A/D or ←/→ (hold) | Left stick | Drag on the table |
| Fine aim | Hold Shift; wheel nudges | Hold Shift | Gentle stick deflection | ◀ ▶ nudges |
| Power and stroke | Hold left button, pull back, release | W/S set power, Space strikes | Pull right stick back, flick it forward | Pull the power slider, release |
| Spin | Drag the cue-ball dial | Hold C + WASD | Hold LT + left stick | Drag the dial |
| Call the eight | Click a pocket | Q cycles | X cycles | Tap a pocket |
| Lock aim | Right-click | — | — | — |
| Concede the rack | Panel button | X | D-pad down | Panel button |
| Guide detail | Panel button | V | D-pad right | Panel button |

The guide shows the ghost ball and the object ball's line of centres. It also shows the cue ball's tangent line and its first cushion path. It does not predict throw, squirt or multi-ball outcomes, and players can shorten or hide it. Ball in hand moves the cue ball with the pointer over the cloth or the stick. A click, E or Y sets it down; the ring turns rose where placement is illegal. The table keeps ball in hand until the stroke, so E or PLACE picks the ball up again. Whoever is down on the shot fades while the table is framed, so the cue ball and the line stay visible.

## The regulars

Regulars appear in the room during their hours. The Back Room panel lists them only then. Each one combines a planning style, an error model and a written voice. Their lines are text only; this feature adds no recorded dialogue.

| Regular | Hours | Personality | How they play | Stakes |
| --- | --- | --- | --- | --- |
| **Clive Dunmore** · "The Wrist" | 17:00–01:00 | Terrible but completely confident. Names his shots, narrates his own highlights and blames the chalk, the humidity and the table's lean. | Always chooses the flashiest pot available, including long cuts and banks. Hits too hard. Has a wide aim error and never plays safe. | Friendly, $10, $20. He proposes $20. |
| **Irene Szabo** | 21:00–03:00 | Plays only for money. Polite, unhurried and always counting. | The hustle. The first rack is at the minimum stake with the house cue and loose play. She then offers a bigger rack and brings out her own ebony cue. After that she plays accurately, plans position and plays safe when she should. Once the player has seen the real cue, she never pretends again. | $25, $50, $100. Never friendly. |
| **Teo Okafor** | 19:30–02:30 | Night dispatcher at the Vesper Freight Exchange. Dry and methodical. He talks in manifests and routes and swapped his early run to be here, the "I owe you one" on the exchange's shift card. | A solid, safety-minded player. He takes his time, plans position and leaves snookers when no pot is good enough. | Friendly, $10, $20. |
| **Lou** | 18:00–23:30 | Union van driver from **Harbor Rate**. He recognizes Mara. | Average and friendly. Sometimes tries something ambitious. | Friendly or a $5 round. |

**Lou's memory.** Lou's greeting and match lines follow the saved story:

- Before **Harbor Rate** is complete, he does not know Mara.
- If Mara gave up the bonus load to give him a seat, he says so and still owes her the coffee.
- If Mara kept the load, Vince collected him. He bears no grudge, but he remembers.
- He speaks of Vince only after **People Like Us** has revealed Vince's death.
- If Mara stood with him at the Cold Storage shutter, he remembers that too. If she took the Palace job instead, he notices and says nothing more.
- Kian is recognized as Mara's friend.

## Opponent planning

Planning runs outside the fixed simulation step, under a per-frame time budget, during the opponent's visible think time. It never stalls a frame.

1. **Candidates.** The planner builds candidates from ghost-ball geometry: every legal target to every pocket with clear lanes, plus one-rail banks for players who like them. Each pot receives an analytic success probability from cut angle, distances, pocket acceptance and the player's aim error.
2. **Simulation.** The best candidates are simulated to rest with several speed and spin variants on the real engine. The planner scores the legality and pot. It also scores position, using the best follow-up pot available from the resulting cue-ball position.
3. **Safeties.** When no pot is good enough, safety-minded players simulate soft legal contacts. They choose the one that leaves the opponent the poorest shot.
4. **Ball in hand.** The planner places the cue ball behind promising pots and evaluates each placement the same way. The break uses a personal break position and power.
5. **Execution.** The chosen stroke receives seeded aim, power and spin error for that player. The rules judge the result exactly as they judge the player's shot.

## Stakes, records and saves

Money changes hands only at the end of a rack, and only when a checkpoint can be captured, the same rule restaurant purchases follow. A stake requires the cash in hand. Conceding pays the stake. A rack dropped by quitting the game never settles.

Persistent progress lives in an additive `nightlife` checkpoint block. It stores, for each regular, racks played, racks won and net money. It also stores practice racks and whether Irene has shown her real cue. Saves without the block load as a fresh record. Present records are validated strictly.

## Presentation

- **Table.** The table has a walnut-framed bar box with leather-lined pockets, nickel-grey sights, worn green cloth and a foot spot. A long shaded lamp hangs over the table and casts real shadows from the balls. The felt is deep green, not teal.
- **Balls.** Each ball has a canvas-painted number and stripe. The cue ball has a small rose spin marker. Ball rotation integrates the simulated angular velocity, so numbers roll and spin visibly.
- **Cue and stance.** The shooter stands behind the cue ball outside the rail and leans into the shot. Their cue draws back with stroke power and follows through. Opponents take practice strokes before playing. Irene's own cue is ebony with ivory points and a rose ring.
- **Audio.** All sound is procedural, through the effects bus. Ball clicks vary with impact speed, cushion thumps are low and soft, and jaw rattles and pocket drops are distinct. The cue tip makes its own sound, and a low rumble follows the rolling balls. Impacts are panned across the table.
- **HUD.** A scoreboard shows groups, remaining balls, stake and turn. The HUD also has the power column, the cue-ball spin dial, context hints, opponent lines and a rack result card. The palette is charcoal, ivory and rose throughout, with no teal or gold.

## Implementation map

| File | Role |
| --- | --- |
| `game/pool-table.ts` | Table geometry, cushion and pocket layout, ball identities and seeded rack |
| `game/core/pool-physics.ts` | Ball dynamics, exact-contact integrator, cue strike and guide geometry |
| `game/core/pool-rules.ts` | Eight-ball rules and shot judgement |
| `game/core/pool-ai.ts` | Incremental opponent planner |
| `game/core/pool.ts` | Match lifecycle, commands, stepping, wagers, records and lines |
| `game/pool-regulars.ts` | Regulars, hours, stakes, play styles and lines, including Lou's memory |
| `game/nightlife.ts` | Persistent nightlife record and save validation |
| `game/render/pool-table.ts` | Table, balls, cue, guide, stance, lamp and table camera |
| `game/pool-play.ts` | Client controller: input mapping, stroke, spin, planner scheduling, audio feed |
| `game/ui-pool.ts`, `game/pool.css` | Back Room panel, match HUD and result card |

The match lives in `VenueVisit.pool` and steps inside the venue branch of `stepGameFrame`. Room walking, holdups and interactions are suspended while it runs. The world, room tone and lights keep running.

## Verification

This change was type-checked, then played locally in Chrome against the dev server. That run found and fixed four faults:

- the table camera faced away from the table (an `Object3D` rig aims +z; it is now a `Camera`);
- the Back Room panel sat outside the modal layer, blurred behind it, and the shared modal style dropped its top padding;
- the lamp shade stayed over the cloth at 6% opacity;
- ball in hand never ended. A press and release within one frame was also lost, and the ghost spot left the cloth and turned rose in a corner.

After a review of the table geometry, the table was rebuilt and checked in a table-only preview at the match camera, a corner close-up and a room-angle side view. The rebuild adds lacquered walnut rails with rounded edges, pearl sights, pocket holes cut through the cloth into leather cups with a rolled lip, cushions with a rounded nose, and a panelled cabinet on a plinth lit by a low floor bounce.

Confirmed in the browser: the panel and regulars list, a staked rack against a regular, the table framing, the racked balls, placing the cue ball and Mara getting down on the shot with the cue and guide. The run stopped when the browser lost its WebGL context on this memory-starved machine. Still open in the running game:

- the stroke, the break and how it scatters the rack at full power
- the opponent's turn, table talk timing and the result card
- jaw rattles and the click and cushion mix under the room music
- the shooter fade and the table camera on very wide and very tall windows
