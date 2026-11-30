# 05 — Game design document: the playable city

Design baseline v0.1. This is the intended behavior, not an implemented feature list. Values are initial tuning targets. [Campaign](04-campaign.md) owns unlocks and state; [production](07-production.md) owns prototype gates.

## 1. Experience pillars

1. **Immediate control.** A player can walk to a car, enter, drive, collide, recover and resume within seconds. A beautifully told story cannot rescue mediocre car handling.
2. **Overhead clarity.** The camera is gameplay, not a retro filter. Road choices, approaching threats, vehicle silhouettes and exits must remain readable.
3. **Meaningful improvisation.** A chase should support a fast route, a risky shortcut, changing vehicle or abandoning a bonus, without requiring a designer's one perfect solution.
4. **Consequences with limits.** Police, factions, local economy and story overlays react. No permanent softlock, punitive treadmill or simulated city beyond what the player can actually observe.
5. **Cinematic momentum.** Short conversations, playable travel, strong set pieces and controlled silences. Avoid a cutscene-heavy cover shooter wearing a top-down costume.

## 2. Core loops

- Seconds: move → choose action/route → handle consequence → regain control.
- Minutes: accept a pager/payphone job → travel and acquire mission resources → complete objective using vehicle/foot gameplay → evade or resolve pressure → return or move to next location.
- Session: story mission → optional job or exploration → spend on garage/gear → observe new district conditions → pursue next contact.
- Campaign: status and access rise through six acts; resources and relationships support the final choice but do not determine it.

**First five minutes:** bus stop, nearby garage, starter vehicle, a real street route, one clear destination, natural dialogue. No account creation, large inventory tutorial or twenty settings pages before playing. Tutorial prompts are contextual and can be disabled.

## 3. Camera and movement

Default fixed north-up orthographic or near-orthographic overhead view, roughly 72–82 degrees downward, tuned to avoid perspective skew. 3D verticality is real (bridges, roofs, ramps, tunnels). Camera tracks player smoothly and looks ahead in the direction of velocity, without rotation by default. At intersections show enough road to decide before committing.

Starting targets: on-foot view spans approximately 25–35 m across, driving 45–65 m, high-speed 70–90 m with aspect-aware limits. Look-ahead capped at about one quarter of view; smooth transitions. Boss/set-piece cameras never hide hazards or change controls. Optional classic zoom, fixed zoom, reduced motion, no shake, wider FOV and optional camera-relative rotation only after testing. Camera should not snap when entering a car.

On foot: directional movement with acceleration small enough to feel immediate. Separate aim direction. Walk/run, contextual interact, dodge/short sprint; no complex stamina bar for ordinary traversal. Contextual cover is soft protection from world geometry, not sticky third-person cover. Roof occlusion fades or slices only relevant structures with a clear edge; don't expose enemies through closed walls. Render floor/height indicators at bridge crossings.

### Input defaults (fully remappable)

| Action | Keyboard/mouse | Controller |
| --- | --- | --- |
| Walk/drive steer | WASD | Left stick |
| Aim/look | Mouse | Right stick |
| Interact / enter / exit | E | Y / triangle |
| Sprint / handbrake | Shift / Space | Left bumper / face button |
| Aim / accelerate (driving) | RMB / W | Left trigger on foot / right trigger driving |
| Fire / brake-reverse | LMB / S | Right trigger on foot / left trigger driving |
| Reload / vehicle contextual action | R | X / square |
| Switch weapon / radio | Wheel / Q | D-pad |
| Map / pager | Tab / M | View / touchpad |
| Pause | Esc | Menu |

Input contexts own ambiguous bindings; mouse aiming remains independent of movement. Vehicle horn and cinematic skip separately bindable. Toggle/hold options, analog deadzones, sensitivity and assisted driving configurable. Full controller navigation. No required rapid button mashing.

## 4. Driving model

Arcade, not simulation. Responsive initial steering, speed-sensitive turn rate, readable understeer/oversteer and handbrake slides. Vehicles differ by acceleration, top speed, mass, traction, turn radius, braking, durability and cargo space. Wet roads reduce grip gently; no random spin. Reverse engages predictably. Curbs and minor props produce satisfying feedback without stopping every car.

| Class | Role | Tradeoff |
| --- | --- | --- |
| Compact / hatchback | starter, alleys | agile, low durability |
| Sedan / taxi | everyday balance | ordinary acceleration |
| Muscle coupe | chase, time trials | high acceleration, loose rear grip |
| Luxury sedan | elite access, comfort | expensive repair, heavy |
| Pickup / van | cargo jobs | slower corners, more capacity |
| Tow truck / freight truck | industrial work | heavy, long braking distance |
| Bus | transit/service challenge | large, slow, hard to turn |
| Police cruiser / pursuit car | pressure and special unlock | not permanent immunity |
| Armored response vehicle | late-act scripted pressure | slow, expensive, limited availability |

Target 24–32 distinct models across classes, plus color/trim variants; not 100 near-identical cars. Starter sedan remains useful to the end. Motorcycles and boats are stretch goals only; no aircraft planned for launch. Use wheel/axle animation, brake lights, body roll, tire marks, smoke and localized voxel damage. Handling and collision proxy should be independent of individual decorative voxels.

Vehicle acquisition uses contextual game interactions and readable risk; legal purchases, rentals, mission loaners and stolen vehicles all exist. No simulation of real security bypass. Exit blocked side chooses nearest safe side, never clips through walls. Unoccupied vehicles persist locally; owned vehicles live in garage slots and recover through a service with capped fee or free starter replacement. Critical vehicles are protected mission objects or recoverable checkpoints.

Damage states: cosmetic → handling impairment → disabled → optional stylized destruction. Warning cues before disable; no instant explosions from a single ordinary bumper collision. Civilian collisions are physically readable and have consequences; no campaign XP for random harm. Vehicle damage can affect delivery bonus, not story access.

## 5. Foot combat and encounter design

Compact arcade combat: aim direction, line-of-sight, directional cover, weapon archetypes, readable reload and impact. Keep encounters short and spatially interesting. No real firearm models required; fictional sidearm, compact automatic, scatter weapon, long-range weapon and melee/tool archetypes. Starting target 8–12 weapons/variants with distinct roles. Limited throwable/game-prop effects only if readability and rating review pass; no complex crafting or realistic weapons instruction.

Player health is one readable meter with optional armor. Damage model is arcade; no limb simulation, execution minigame or gore requirement. Mature voxel impacts, optional reduced blood. Enemy signals: stance, muzzle/impact effects, clear threat indicators and distinct audio. AI communicates intent without omniscience. Friendly and civilian silhouettes are distinct from hostile; never rely on color alone.

Encounters offer readable approaches: move, use cover, flank via adjacent passage, drive away, negotiate or protect an objective if specified. Difficulty changes reaction time, damage, aim tolerance, pursuit density and checkpoints; not evidence availability or endings. Combat is not a prerequisite for every mission. Civilians panic or seek safety. No reward loop for targeting noncombatants. Sandbox violence can raise heat and close local services temporarily, with guaranteed recovery. Children are not combat NPCs.

## 6. Police and heat: fair escalation

Separate **local heat** (0–100), **active pursuit** and **story Shield pressure** (0–3). Ordinary patrols respond to witnessed game events; Civic Shield hostility and roadblocks are authored. Do not equate all police NPCs with Flint. UI shows level, last-known area and whether a unit currently has sight.

| Heat | Band | Typical response budget (initial, local) |
| --- | --- | --- |
| 0–9 | Clear | Ambient patrol; no pursuit |
| 10–29 | Suspicion | 1–2 patrol units investigate |
| 30–49 | Wanted | 2–3 units, active local pursuit |
| 50–74 | City alert | 3–5 units, telegraphed game roadblocks |
| 75–100 | Lockdown | 4–6 units plus authored heavy response where allowed |

Example tuning: minor collision/witness +4–8; witnessed vehicle theft +15; repeated serious violence +25; scripted encounter starts at specified band. Avoid exact replication of police procedures. Heat increases from game events only, with witness perception and cooldown so one act cannot score repeatedly every frame. Investigations use last-seen position, short search, uncertainty; no units spawning in camera or instantly knowing a replacement vehicle. Offscreen entry points are budgeted and nav-reachable.

Escape loop: break in-game line of sight, leave highlighted search radius or reach marked legal resolution/mission safe zone; visible search countdown; heat decays after loss of pursuit. Time targets: 15–30 seconds for low tier, 45–90 for high tier under normal conditions; story encounters specify different goals. No unending pursuit at low levels. Police surrender/busted resets to a station or checkpoint with capped cash fee and noncritical equipment loss; maintain starter vehicle/gear and no mandatory item loss. Accessibility assist can reduce pursuit intensity.

Story high pressure adds patrol density, district checks and encounter selection without forcing perpetual wanted status. Checkpoints have clear alternate routes or defined mission authorization. Save/load cannot duplicate police units or trap player in a search.

## 7. Factions, relationships, city reaction

Trust per F1–F3 and community, initial 0 on scale -100..+100. Bands: hostile below -40, uneasy -40..-11, neutral -10..+20, friendly +21..+60, loyal above +60. Major authored decisions ±15–35, optional work ±5–15, sandbox incidents bounded per session. Main story choices write explicit flags independent of numeric trust. Shield pressure and Meridian opposition are authored, not friendliness meters.

Effects: variant greetings; optional job availability; marked allies/rivals; price changes capped at ±15%; local event selection; one conditional support slot. Mandatory contacts have neutral fallback. Trust does not give faction members ESP or remove all ordinary police. Rival street encounters capped per cell/session; no faction farming via repeated NPC spawn kills.

District influence weights normalize only among eligible criminal groups; community activity and Shield pressure separate. Authored act overlays drive large changes; side jobs move a district's influence within capped variation. Store both canon overlays and runtime damage. World states are visible through signage, radio, staffing, closures and NPC routes, not just minimap paint. Avoid permanent citywide demolition. Critical streets, roofs, story buildings and bridges are protected or restored by a plausible bounded repair/reset system.

## 8. Economy, equipment and player progression

Cash, vehicle collection, services, access, reputation and optional arcade score are different resources. Story progression is mission-driven. No RPG XP grind or escalating enemy health sponge. Proposed nominal fictional dollars reflect game balance, not historical cost claims.

| Stage | Main job payout range | What changes |
| --- | --- | --- |
| Act I | $60–350 (+ optional bonus) | starter vehicle, repair, basic gear |
| Act II | $200–1,000 | heavier cars, faction jobs, first extra garage slot |
| Act III | $0–900 | Crown access, premium vehicles, evidence |
| Act IV | $0–2,400 | service disruption, temporary base, meaningful cash fork |
| Act V | $0–1,400 (+ possible bonus) | full city, advanced upgrades, independent support |
| Act VI | $0–1,800 | support choice and finale; cash cannot buy ending |

Indicative prices: repair $30–180 by class/state; basic equipment $100–500; common used vehicle $600–1,800; premium $2,500–5,000; garage slot $700–1,500; tuning upgrade $250–800. Early jobs cover repairs without grind; late campaign can afford several chosen purchases, not necessarily everything. Recovery fees capped by available funds; emergency transport and starter equipment free. Optional contracts average $100–500, with diminishing repeated bonuses only to prevent exploits, not force daily chores. Balance via no-side-jobs test and high-spend test.

Upgrades: tires/handling, engine response, durability and garage customization, each limited sidegrades or modest improvements (target 5–15% per relevant tier, not multiplicative runaway power). No mandatory armor or best-in-slot. Ward Six's rebuilding option is narrative and cosmetic with service benefits, not passive-income obligation. Optional legal and fictional criminal business contracts use shared mission systems; no realistic laundering mechanic or cash-to-real-money exchange.

Arcade score is optional noncurrency: smooth near-miss driving where safe, mission precision, race times, chain of successful game actions and clean escapes. No points for indiscriminate civilian harm. Medal replay uses a sandboxed mission snapshot, does not duplicate cash or rewrite canon. Local leaderboard only initially.

## 9. Living-world simulation

Three simulation tiers:
- Near active gameplay: full vehicle physics, local navigation, animation, combat perception, collision, pedestrian decisions.
- Near-background: simplified route-following, less frequent decisions, stable visible transitions.
- Far: coarse traffic/district occupancy schedules and persistent summaries, no individual full-rate simulation.

NPC roles: commuter, pedestrian shopper, service worker, nightlife patron, driver, officer, gang member, mission actor. Perception events are bounded queries and have clear stimuli. State machines (idle, travel, interact, startled, flee, investigate, pursue, engage, recover) with role-specific transitions. No giant universal behavior tree required. Traffic follows lane graph, intersection reservations/signals, yielding, obstacle reroute and recovery from gridlock. Mission priority traffic can reserve space without making normal traffic vanish.

Initial near-scene budget targets (profile before commitment): 25–40 active vehicles and 40–80 pedestrians, plus 8–12 combat actors during encounters. No false promise that these meet frame target on all platforms. Object pools, nav partitioning, offscreen spawn/despawn with hysteresis. World event director uses district/time/act, weighted tables, cooldowns, active event cap 1–2 within player vicinity, and no spawn while a critical mission scene is running.

Examples: broken-down vehicle, street performance, traffic jam, late-night rival argument, market delivery, community convoy, police incident, rain-related slowdown. Events can be ignored; no chore notifications every block. Event seeds and last-completed timestamps avoid repetition. World feels more alive through animation, audio and schedule changes than sheer NPC counts.

## 10. Missions, checkpoints and save semantics

Data-driven objective types: go_to, interact, acquire_protected_prop, drive_to, deliver, escort, survive, evade, defend, timed_challenge, choose_branch, dialogue, assemble_evidence. Mission director orchestrates these, AI actors and encounter volumes. Each phase declares start/complete/fail conditions, waypoint, NPC contracts, optional bonus and checkpoint. No custom code for routine courier missions.

Checkpoint snapshot captures mission phase, actor resources, protected props, money before/after commit, local world override, player equipment, vehicles and RNG seed as necessary. Completion is atomic: objective complete → validate prerequisites → rewards/flags exactly once → cleanup → save. On failure restore snapshot, never charge repeat mission expenses. Restart full mission optional. Main missions are replayable for medals independently of canonical state.

Save: 3 manual slots minimum, autosave at mission completion and safehouse, pre-M35 After Hours snapshot, pre-M36 branch save. Avoid save while transitioning/loading; autosave indicator and recovery. Schema versioning and migration plan; persist unique mission rewards, garage ownership, quest flags, act overlays and current district state. Transient NPCs regenerate safely; no need to serialize entire world. Corruption recovery via last-known-good backup. Ending snapshots are explicit, not overwritten by free roam.

## 11. UX, accessibility and content controls

HUD: health/armor, contextual weapon or vehicle condition, heat icon + text, minimap/road direction, short objective line, pager notification. Optional classic minimalist HUD. At speed prioritize road and chase info; never cover exits. Full city map with districts, story contacts, optional jobs and services, filters and user markers. Paper-map aesthetic; route assistance optional.

Pager holds call history, mission recaps, contact status, evidence journal with E1–E3 summaries and known/unknown labels. Dialogue captions speaker labels, adjustable size/background, hearing-critical cue indicators; essential audio replayable. No puzzle relies solely on sound or color. High contrast icons, reduced flashes, gore toggle, reduced camera motion, steering/aim assistance, difficulty at any checkpoint, hold/toggle and remap all actions. Pause during single-player cutscenes and missions. Skippable scenes with recap. Controller text entry minimized. No mandatory rapid QTEs or accessibility-dependent endings.

Mature content notice at start and granular descriptions in settings. Non-explicit adult sexuality, vice, addiction, violence and coercion presented as part of fictional world. Optional reduction for visual blood and intense flashes; story themes remain. No real criminal tutorial, sexual assault gameplay or paid exploitative mechanics.

## 12. Scope and quality gates

Launch core: driving, foot traversal/combat, heat, local AI, 9 districts, 36 missions, 3 ending routes, curated side content, garage, radio and save system. Stretch only after slice: additional vehicle classes, more interiors, extended district stories, weather variety. Explicit non-goals: online multiplayer, infinite procedural city, fully destructible infrastructure, aircraft, realistic criminal trade simulation, fully voiced branching for every NPC, giant crafting or inventory system.

Playtest targets: a new player enters and drives within 3 minutes; 80% of first-time testers understand local heat and escape after tutorial; vehicle camera never hides critical road choice at normal speed; players can complete mandatory missions from zero cash with no optional allies; at least 2 viable routes in each planned chase encounter; testers can articulate what E1/E2/E3 mean and why each ending matters. These are proposed targets to measure, not results.
