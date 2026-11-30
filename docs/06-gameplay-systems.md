# 06 — Gameplay systems
**LOW WATER | v0.1 | Design targets, not implemented**

## Core loop

Hear pager/radio or encounter a contact → select contract → choose car, equipment and approach → drive through reactive city → perform objective → escape, deliver or resolve → receive cash, favor, access and narrative consequences → repair/customize/reinvest or explore. The player should be able to abandon a side activity to cause trouble and return without breaking story state. A mission can introduce temporary stakes but cannot take ownership of the sandbox indefinitely.

### Controls

| Action | Controller concept | Keyboard/mouse concept |
| --- | --- | --- |
| Move / steer | Left stick | WASD |
| Aim on foot / look ahead in vehicle | Right stick | Mouse |
| Accelerate / brake | RT / LT | W/S |
| Handbrake / sprint modifier | A | Space |
| Enter/exit/interact | Y | E |
| Attack / contextual action | RT on foot | Left mouse |
| Equipment / radio | D-pad | Number keys / scroll |
| Map / journal | View / Menu | Tab / M |

Provisional mappings; full remap, controller deadzone, hold/toggle options and separate steering sensitivity required. Driving direction is screen-relative with acceleration/brake and steering; test optional assisted turning. Foot movement and aim are independent. Auto-aim assistance configurable. Never bind two incompatible mandatory actions to a single ambiguous input in the same context.

## Driving is the priority

Use stylized arcade vehicle physics with mass, acceleration curve, top speed, grip, drift, turning radius, suspension response, surface modifiers and recoverable impacts. Keep road friction readable; rain slightly reduces grip. The car should feel planted until the player asks it to slide. Camera lookahead is velocity-based and capped; never rotate gameplay view during a chase by default.

| Archetype | Feel | Role |
| --- | --- | --- |
| Compact | quick turning, modest top speed | crowded streets |
| Sedan | balanced, stable | common starter |
| Muscle coupe | strong acceleration, loose rear grip | aggressive arcade driving |
| Sports car | high speed, precision required | late-game luxury |
| Van | weight, slow turn, cargo slots | crew/cargo |
| Truck / tow | heavy inertia, low agility | recovery and barrier set pieces |
| Taxi | balanced, passenger capacity | taxi activities |
| Patrol / security | responsive, durable | sandbox opportunities, fictional enforcement recognition |
| Motorcycle | nimble, exposed | stretch goal, not vertical-slice dependency |

Each uses a shared base controller with authored parameters. Initial slice: compact, sedan, coupe, van, patrol. Full target 30–36 visual variants across 7–8 archetypes (motorcycle optional). Damage is readable via dents, detached cosmetic voxels, smoke, tire behavior and a health gauge; catastrophic failure has a generous exit window. Vehicles do not permanently trap mission-critical props. Repair at garages or replacement loaner. Vehicle theft is one contextual game interaction; locked vehicles use a simple fictional duration/skill check rather than real techniques. No instructional burglary simulation.

## On-foot action

Fast 8-direction or analog movement, twin-stick aim, sprint, contextual interaction, melee and weapon pickup. Combat is brief, noisy, risky. Default aim readability through silhouettes, target markers and tracer contrast; no hit-scan ambiguity behind roof fade. Proposed equipment classes: unarmed, blunt melee, light sidearm, compact automatic, heavy firearm, throwable distraction; all fictionalized and balance-driven, not replicas or instructional mechanics. Cover uses clear prop geometry and optional crouch; no elaborate cover animation system in slice. NPC surrender/retreat exists for appropriate encounters. No mission requires attacking civilians for progression.

Health plus optional armor, stagger with brief recovery, readable hit feedback, medical station/consumable restoration. Death or arrest returns to checkpoint during missions; in free roam respawn at safe location with bounded cash fee and temporary carried contraband loss. Always preserve owned vehicles, main evidence and essential access. No repeated corpse runs. Friendly fire on nonessential NPCs affects witnesses/community; mission-critical characters enter protected downed or retry states.

## Wanted / pursuit

Heat is an abstract game-state system, not a reproduction of real police operations. Separate from story pressure and faction hostility. Escalation comes from witnessed sandbox offenses, authored mission beats and repeated aggressive actions. Clear HUD meter, radio chatter, pursuit status and search zone. Law enforcement cannot magically teleport inside the visible camera; spawn outside visible envelope on valid lanes, with limited active agents. Pursuit is exciting when the player reads intersections and tradeoffs.

| Tier | Gameplay behavior | Unlock |
| --- | --- | --- |
| 0 | normal patrols, witnesses and traffic | P00 |
| 1 | one pursuing unit, forgiving decay | P00 |
| 2 | coordinated arcade pursuit, occasional intercept | M05 |
| 3 | broader search, multiple units, scripted barrier prop | M14 |
| 4 | specialized fictional response, restricted routes, durable units | M27 |
| 5 | authored climax response only in baseline | M33–35 |

States: idle → alert → active pursuit → searching → cooldown → clear. Pursuit continues while tracked by nearby agents; break game line-of-sight and remain outside search contacts until timer expires, or complete a designated mission-safe handoff. Safehouses reject active pursuit, then unlock after cooldown. Use visible meters, not hidden penalties. Cash cannot erase active pursuit. Ordinary heat resets appropriately on death/arrest or mission checkpoint; authored Blue Room pressure survives. Free roam capped at unlocked tiers, max 4 baseline. Escalation event queue avoids simultaneous infinite reinforcements.

## Faction and district simulation

Each faction has trust (-100 to 100), stance, service permissions and authored story override. Trust bands: hostile below -40; wary -40 to -1; neutral 0–39; trusted 40–79; inner circle 80+. Start neutral except story-set stances. Major story events can override service access while still retaining trust for later dialogue. Community goodwill is a separate 0–100 stat; it changes services, dialogue and civilian support, never universal moral ranking.

District threat uses 4 narrative phases and a local temporary disturbance meter. Encounter director selects bounded faction events, ambient police and civilian density by district/phase. Active faction clashes are sparse and readable; no random firefight every block. Trust modifies prices within ±20%, optional backup, greeting barks, access routes. Essential providers have neutral fallback or baseline loaner. Story gates use mission flags rather than numeric faction requirements. A faction can hate Mara yet need her evidence; the story acknowledges transactional meetings.

### Entity simulation

Near camera: full steering, avoidance, physics and animation. Mid-range: reduced updates, simplified navigation. Far: scheduled coarse counters and authored state, no continuous physics. Pedestrians obey walk/idle/cross/panic/return behaviors and visible sidewalks; traffic follows lane graph, signals and yield rules, reroutes around blocked segments. Emergency vehicles get arcade-priority behavior. Faction combatants patrol authored areas, warn, fight, retreat and regroup. Distinguish witnesses, neutral civilians, allies, hostile armed actors and mission-critical actors in data. Avoid spawning agents into visible space or in occupied cells. Fixed budgets and deterministic event seeds support reproducibility.

## Economy and progression

Cash is a resource, not a score replacement. Main job pay and optional bonuses fund customization, equipment, repair, garage slots and optional favors. No mandatory grind. Draft values (fictional 1998 dollars, to tune after slice):

| Item | Initial target |
| --- | --- |
| Starting cash / baseline car | $250 / loaner |
| Early main mission | $300–650 |
| Mid main mission | $800–1,500 |
| Late main mission | $1,800–4,000 |
| Side job | $150–700 |
| Ordinary repair | $40–250 |
| Major repair | $250–600 |
| Used vehicle purchase | $900–3,500 |
| Premium vehicle | $5,000–12,000 |
| Cosmetic | $50–500 |
| Performance upgrade tier | $300–1,500 |
| Extra garage slot | $400–1,200 |
| Free-roam arrest/death fee | min(10% cash, $500) |

Baseline mission income should afford repairs and the necessary equipment with headroom for at least one meaningful purchase per act. Optional challenge prizes, vehicle unlocks and achievements reward mastery but do not raise mandatory enemy health. No inflation treadmill. No randomized loot rarity, paid currency, procedural property speculation or skill-point grinding.

### Long-term progression

Vehicle mastery through player skill; garage purchases/custom paint; mechanically distinct upgrade choices (grip vs drift, durability vs acceleration within caps); unlock vehicle classes through story; contact favors; crew support charges earned through optional missions; district route knowledge. Equipment is horizontal, with constrained carrying capacity. Story status advances Runner → Earner → Operator → Marked → Broker → Wild Card. Rank is narrative, not XP. Optional arcade score challenges have separate leaderboards only if local/offline; no online service requirement.

## Mission state, saves and recovery

Data-driven mission definitions: ID, prerequisites, phase, triggers, objective graph, dialogue IDs, encounter profile, checkpoint restore policy, reward policy, persistent writes, failure conditions. Mission writes commit atomically once on completion or explicit choice boundary. Retries restore checkpoint inventory/cash and temporary actor state, preventing reward duplication. Persistent state versioned; migration tests required.

Suggested namespaces:
- narrative.completed, narrative.phase, narrative.evidence, narrative.denny_fate, narrative.inez_cooperation, narrative.ending;
- contacts.trust[faction], community.goodwill, side_jobs.flags;
- player.cash, inventory, health, garage.owned, garage.active;
- world.district_state, services, disturbance, ambient_seed;
- meta.endings_seen, settings, accessibility.

Three rotating autosaves, manual saves at safehouses, autosave on mission completion/choice boundaries. No manual save mid-pursuit; checkpoint handles crash recovery. Keep M35 precommit snapshot immutable and separate from ordinary autosaves. E01 credits and postgame sandbox copies cannot overwrite it. The non-canon sandbox copies M35 resources/side-job state, restores ordinary fracture-phase roads and services, re-enables deferred side jobs, and disables ending selection. M29 freezes Denny acceptance and Baird appearance; M31 freezes other eligible supports, after a clear warning. No side jobs execute during M31–E01. The primary E1–E4 physical set is distinct from Ada's working archive and E3/E5 masters; no crash, arrest or retry may lose it before explicit M36 resolution. E5 public release is A-only. On missing vehicle/contact, use relocation or neutral fallback. Save schema validates IDs and defaults before load; never silently delete a corrupted save.

## HUD and UX

Top-down HUD: health/armor compact left; heat status right; objective and destination readable without covering road; contextual prompt near actor; small map optional. Pager animates only when new job arrives, no persistent flashing. Vehicle speed/condition only when needed. Map distinguishes story, side job, safehouse, services, hazard and faction contacts via icons/patterns. Journal shows evidence summaries, active leads, choices made and known consequences; separate spoiler-free progress and optional replay. Subtitles identify speaker, include significant sounds and stay visible over action. Adjustable text scale, contrast, dyslexia-friendly option, colorblind-safe patterns, reduced flashes, screen shake toggle, auto-aim, steering assist, difficulty presets with no narrative penalty, hold/toggle and pause during cutscenes.

## Difficulty and telemetry

Story, Standard and Hardcore tune damage, response delay, AI aggression, checkpoint generosity and assistance. Never lock endings by difficulty. Optional medal times normalize for chosen assists or label category. In offline builds gather local opt-in debug metrics only: time to control mastery, mission failure reason, approach choice, pursuit duration, collisions, readability errors, state validation and frame times. No invasive telemetry. Tune to understandable failures and expressive mastery, not artificial frustration.

See [mission progression](05-campaign-and-missions.md) and [production](08-production-roadmap.md).
