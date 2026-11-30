# 05 — Gameplay, Systems & Progression
**Version:** 0.1 | **Status:** Proposed systems design, values subject to playtesting

## 1. North star: immediate freedom, deliberate depth

The game should feel good within ten seconds: drive a car, cut a corner, knock over a bollard, jump out, run into a garage, hear the pager, go. The primary fantasy is an arcade crime sandbox, not a procedural crime simulator, realistic police evasion manual, survival crafting game, or inventory spreadsheet. Depth emerges from familiar mechanics interacting with authored goals and competing factions.

**Core loop:** choose a job or improvise → acquire a vehicle/equipment → traverse and react → resolve objective → escape or return → receive payout, trust, leverage and new opportunities → maintain and expand the operation.

**Session:** 2–5 minute free-roam encounter, 5–12 minute contract, 15–25 minute story mission, 60–90 minute chapter segment. Allow saving in the world outside active encounters, and automatic checkpoints during story missions.

## 2. Control, camera and movement

| Action | Keyboard/mouse proposal | Controller proposal |
| --- | --- | --- |
| Movement / steering | WASD | Left stick |
| Aim / look | Cursor | Right stick |
| Accelerate / reverse | W/S or remappable separate axes | RT/LT in vehicle |
| Brake / handbrake | Space | A / cross equivalent |
| Enter/exit vehicle | E | Y / triangle |
| Interact / take job | F | X / square |
| Primary action | Left mouse | RT on foot |
| Secondary / aim assist | Right mouse | LT on foot |
| Sprint / dodge | Shift | Left stick click / remap |
| Pager / map | Tab / M | View / touchpad |
| Radio next/previous | Q/R remappable | D-pad |
| Pause | Escape | Menu |

Inputs are proposals, fully remappable; no binding collisions in the final defaults. Vehicle entry/exit selects a clearly highlighted adjacent door, with interruption handled by animation state. Use input buffering for interaction during short transitions. Context UI shows which vehicle is selected. No precision pixel-clicking required.

Camera: elevated perspective near orthographic, heading fixed by default (north-up), smoothly follows player/vehicle; forward look-ahead grows with speed. Optional rotation with snap-back. Zoom is bounded, with accessibility options for wider readable framing. Camera anticipates rather than whips. Occlusion fade based on view and active elevation. Threat arrows for offscreen danger; no essential enemy attacks from offscreen without telegraph. See 06 for visual grammar.

On-foot motion: immediate acceleration, readable eight-way directional body/aim, brief sprint with cooldown rather than stamina micromanagement. Basic cover is contextual: approach solid cover to gain visual/defensive benefit; no elaborate cinematic snapping required. Ladder/door/height transitions are authored and telegraphed. Swimming and extensive climbing are not launch promises.

## 3. Vehicles: the protagonist's primary tool

Vehicles should feel distinct after three corners. Build arcade physics from responsive steering, speed-sensitive turning, grip, braking, body mass and recoverable slides. Damage affects appearance first, then performance, then failure. Cars must not explode after a minor collision. A spectacular crash should be readable and often recoverable by leaving the vehicle.

| Class | Strength | Weakness | Unlock / use |
| --- | --- | --- | --- |
| Beater compact | Nimble, common, cheap repair | Fragile, low top speed | M01 baseline |
| Sedan / taxi | Balanced, inconspicuous visual profile | Average acceleration | M02 |
| Muscle / sport compact | Fast acceleration, controlled slides | Less forgiving in wet streets | M06/M14 |
| Tow truck | Recovery interactions, heavy impact | Wide turn, slow acceleration | M01 job loan |
| Van / utility SUV | Tough, cargo capacity | Slow, broad silhouette | M08/M11 |
| Heavy freight truck | Convoys, high mass, unique jobs | Needs route planning, poor turns | M25 |
| Premium sports / grand touring | High speed, precise steering | Expensive damage, traction demands | M15 loan/M27 ownership |
| Specialty / service | Unique siren or utility interactions in authored missions | Restricted availability | Context-dependent |

Launch target: 24 distinct vehicle models across these classes, each with a few palette/trim variants. Core minimum 12; do not prioritize hundreds of statistically similar cars. Every class has a test loop, acceleration/brake/turn profile and damage threshold. Tune to a consistent fictional unit scale (not real vehicle specs). Visual damage: chipped paint voxels, bent silhouette modules, smoke warning, detachable cosmetic parts under a strict budget. Critical components must remain visible for gameplay even in low-detail mode.

**Ownership:** Steal or borrow ambient cars freely; store owned cars at garages; owned vehicles are insured in fictional game terms, recoverable after loss at a cost capped to prevent bankruptcy. Temporary mission loans vanish at return; their failure never deletes unrelated garage inventory. Named reward vehicles cannot be permanently lost. Cosmetic upgrades and class-specific handling upgrades have explicit trade-offs, not a power treadmill.

**Interaction:** Recovery uses a simplified alignment/attach button; vehicle acquisition uses a short fictional animation; no realism about defeating locks or specific vehicles. Taxis, delivery vans and tow trucks support specific job templates, adding gameplay beyond speed.

## 4. On-foot action and encounter design

Fast, legible, arcade combat. Health, armor, visible projectiles or clear hit feedback, small weapon inventory. Proposed fictional equipment categories: light sidearm, close-range scatter weapon, rapid-fire compact, long-range precision, blunt melee, throwable arcade distraction; no real-brand firearms, recipes, tactical training or realistic ballistics needed. Equipment slots: primary, secondary, melee, utility. Tune for distinct range/tempo roles and readable effects.

Enemies use telegraphed attack, reposition, take cover, panic, retreat or surrender in authored contexts. Faction identity changes encounter patterns:
- Crown: mobile pressure and fast vehicles.
- Salt: durable industrial defense and convoy support.
- Night Shift: limited armed staff/security in designated encounters; social access matters.
- Saints: obstruction, durable interceptors.
- Compact: coordinated reinforcements and protected objectives.

Civilian panic and danger indicators are visual and audio cues. Story encounters separate named allies, ambient civilians and hostile actors with shape, stance, outlines and labels as needed; no color-only identification. Friendly fire may lower local goodwill; mandatory allies use mission-specific health, escape/restart rules rather than permanent unplanned death. No damage numbers floating over every pedestrian unless optional accessibility mode.

Incapacitation: checkpoint during story; clinic/garage recovery in free roam, capped cash fee and loss of temporary carried job item. Preserve key evidence, owned inventory, permanent unlocks and minimum recovery resources. Arrest (if implemented in MVP) is a distinct caught/recovery state with capped fine and timed fade, not a dead-end prison simulation.

## 5. Attention: police heat, local notoriety and authored pressure

Three separate concepts, clearly labeled in UI:

1. **Heat** is a short-lived arcade pursuit level from witnessed public disturbances. It rises through visible game events and falls when the encounter resolves or the player is out of active search. 
2. **District notoriety** is a slower 0–3 band reflecting repeated mayhem or reliable work in a district; changes barks, selected prices and patrol density within caps.
3. **Story pressure** is the Compact's authored interest in Mara; Act III has targeted encounters regardless of ordinary heat. It is not an endless wanted lock.

| Heat | Player-facing signal | Fictional response |
| --- | --- | --- |
| 0 | None | Normal city |
| 1 | One attention segment; visible warning | Nearby patrol investigates |
| 2 | Two segments; pursuit cone visible | One or two responding cars |
| 3 | Three segments; escalation cue | Coordinated road pursuit and additional units |
| 4 | Four segments; critical alert | Stronger interceptors and temporary scripted road obstacles |
| 5 | Full meter; high-risk arcade challenge | Maximum bounded response, no infinite escalation |

Prototype tuning: witnessed low-level event adds a small heat value; serious public damage adds more; player sees a discrete level and a search timer. Units have acquisition, pursuit, search, disengage states. Search radius and timers are game abstractions, never real-world guidance. Units spawn offscreen at valid road nodes under a global cap and must not teleport into view or through a barrier. No perfect omniscience unless explicitly scripted. Temporary mission pressure uses a separately colored/icon-labeled marker.

Escape design: multiple routes, broken line-of-sight in the simulation, time out of active pursuit; garage entry disabled during direct pursuit, accessible after resolving it. The game can present a low-risk reentry route when attention is too high for a story meeting. Maximum response ends rather than punishing players with an endless chase. Story pressure cannot soft-lock a mandatory mission.

## 6. Factions, reputation and human relationships

Persistent trust values for Salt, Crown, Night Shift, Saints, Compact (range -3 to +3; start neutral). Discrete bands: hostile (-3,-2), wary (-1), neutral (0), workable (+1), trusted (+2,+3). Compact familiarity is separate from moral endorsement. A trust value is never the sole gate to critical content.

**Influence is local.** Each district has a dominant faction/independent/contested overlay changed by authored decisions and a small number of contract outcomes. Avoid a full color-painted map that requires extermination. Influence modifies available contracts, patrols and specific support. A player can retain a rivalry without making the city unplayable.

| Example action | Consequence |
| --- | --- |
| Complete M10 and return clerk safely | Salt +1, E1 regardless of prior reputation |
| Share M14 commission | Crown +1, smaller cash bonus |
| Keep M14 contractual commission | Crown -1, larger payout; M27 rival variation |
| Prioritize Night Shift in M28 | Night +1, Salt -1, damaged Salt business scene |
| Pay restitution after M28 | Restore one affected relationship point, not erase narrative harm |
| Take Sable's M15 contract | Compact +1, Salt -1; M31 dialogue |
| Publicly harm faction's ambient crew | Local response capped; major missions use fallback contact |

Eli trust is separate (-2 to +3) and derives from M05, M21, M29, S03 and S13. Do not let gifts or grinding override a relationship scene. Darius respect is separate from Crown trust (race result, M14 deal, M27 resolution). Kit's staff goodwill is distinct from business leverage. Track only flags with authored payoffs.

**Finale support calculation:** select a limited set of assist slots: one route ally, one vehicle/dispatch favor, one police-pressure variant. Hostile rivals can occupy at most one interference slot. Priority order: explicit M26/M27 agreements → M28 priority/restitution → trust bands. All three ending routes have a neutral baseline without allies. Display a preview of likely supporters and cost at commitment. Cap variation rather than authoring a mission for every state combination.

## 7. Progression: from driver to owner

There is no XP grind requirement. Player power is tools, access, skill, capital and relationships. Each critical chapter guarantees baseline kit and unlocks.

| Milestone | Guaranteed access | New activity | Status |
| --- | --- | --- | --- |
| M01 | Starter car, $250, Saye recovery hub | Basic driving | Employee |
| M03 | Pager contacts, E0 | Recovery, small errands | Trusted driver |
| M07 | Independent yard, 3 owned slots | Dispatch and faction jobs | Operator |
| M16 | Dispatch tier 2, 5 slots, broader classes | Multi-faction work | Name in the city |
| M20–23 | Guaranteed replacement loan if needed; yard retained | High-pressure jobs | Fugitive |
| M24 | Dispatch tier 3, 7 slots | Crew contracts, wages | Employer |
| M25–30 | Freight asset, second asset slot, premium classes | Property / district contracts | Power broker |
| M35 | Finale-capable vehicle loan, full archive | Commitment | Kingmaker |
| M36 | Ending-specific assets and contracts | December free roam | Outcome-specific |

Skill mastery badges or medals are optional, separate from narrative gates: clean driving, delivery reliability, time trials, vehicle class mastery. No lethal-civilian challenge leaderboard. Sandbox destruction can be physically satisfying and chaotic without mandatory body counts.

## 8. Economy design and recovery

Use fictional 1998-dollar-flavored values, balanced for game pacing rather than historical accuracy.

| Item / activity | Proposed range |
| --- | ---: |
| Basic recovery payout | $100–300 |
| Courier / race base | $150–500 |
| Freight / faction contracts | $400–1,200 |
| Critical chapter reward / business credit | $800–4,000 |
| Repair ordinary car | $25–150 |
| Replace cheap owned car (recovery fee) | $100–250 |
| Basic equipment | $75–250 |
| Cosmetic vehicle upgrade | $50–500 |
| Vehicle purchase / permanent storage | $500–5,000 |
| First yard | Granted M07 |
| First business expansion | Granted M24 |

Rebalance after measuring median spend per mission. Track gross payout, costs, net earnings and failed-job losses. Do not monetize in-game currency or offer paid shortcuts. No forced interest compounding or real-time passive waiting. Business income posts on discrete successful contracts or chapter advances, not wall-clock farming.

**Asset operations:** Owned yard is the center; freight business and a second selected commercial property add distinct contract categories. Staff dispatch UI lists a few fictional contracts, expected payout/risks, vehicle class, fee and time expressed in mission cycles. Assign one crew and resolve after the next player job or a short explicit action, never while the player waits in real time. Staff wage choice affects morale and net payout. Do not turn human relationships into min-max resources without narrative reaction.

**Anti-softlock:** Keep recovery loaner, basic equipment and a minimum transport option available at active yard regardless of cash. Fines/repairs cannot consume the last required resources. Every mandatory mission can be started with guaranteed prior critical rewards; no required purchase above available floor. Critical asset loss is scripted only where a functioning alternative exists.

## 9. Mission interfaces and save state

Pager: 1998-era text flavor with modern readable journal. New job includes contact, title, district, estimated risk, vehicle requirement, and whether accepting changes availability. Map filters for story, contacts, services, repeatables, and lore. Quest title, current objective and contextual interaction visible; optional clean HUD. Do not hide accessibility functions behind retro aesthetic.

Suggested engine-agnostic records:

    CampaignState
      schema_version
      completed_mission_ids
      active_mission_id / active_checkpoint_id
      chapter_phase / calendar_day / time_of_day
      evidence_set / corroboration_set
      choice_flags
      faction_trust / district_influence / district_notoriety
      character_relationships
      assets / vehicle_inventory / wallet / reward_ledger
      ending_id / pre_finale_save_id
      rng_seed / world_overlay_version

    MissionDefinition
      id / act / title / contacts / prerequisites
      start_trigger / ordered_objectives / encounter_templates
      checkpoint_definitions / failure_handlers
      reward_transaction / commit_flags
      phase_overlay / support_variants / audio_ids
      accessibility_overrides

Transaction rule: rewards and permanent narrative flags use stable mission + reward IDs and are applied once. Checkpoint state separates temporary gameplay objects from persistent campaign state. Interrupted dialogue resumes from safe line/scene boundary; autosave cannot occur halfway through a payout. Validate all save migrations and fail gracefully to a previous safe snapshot if corruption is detected. Manual saves with multiple slots, autosave rotation, pre-finale preservation. Offline single-player.

## 10. Side activities and replay

- **Vehicle recovery:** random from curated routes; condition and parking geometry make each different.
- **Racing:** time trials, traffic races, short circuits; optional medals; alternate rain/night versions.
- **Freight:** maneuver larger vehicles and protect cargo; routes use district identity.
- **Story chains:** relationships, labor disputes, nightclub staff, survivors, old recordings (15 authored optional IDs in 04).
- **Restoration:** a few distinctive vehicle rewards from authored salvage finds.
- **Public jobs:** legitimate side work for people outside the criminal ecosystem.
- **Challenge mode:** replay completed encounters with medals and modifiers, separate from story save; no narrative payout duplication.

Postgame preserves consequences. Exposure opens independent work and reform-era city changes; Control opens profitable contracts and hostile challenges; Exit returns to modest operations. No resurrection of Frank, duplicate finale evidence choice, or contradictory asset recovery. New game plus is out of baseline scope.

## 11. Accessibility and tuning

Remap all inputs, hold/toggle options, analog steering sensitivity, aim assist, separate driving and combat difficulty, subtitle scale/background/speaker labels, UI scaling, high-contrast interaction cues and map symbols, screen-shake and flash reduction, camera lead/rotation options, color-independent faction indicators, forgiving checkpoints. Important audio information gets visual equivalent. Timed objectives offer an extended-time setting; no story penalty. Content intensity toggles reduce splatter and explicit radio language where practical, without rewriting central scenes; disclose remaining themes.

Difficulty adjusts response delay, enemy telegraph, damage, vehicle stability and timers within limits; never alters authored choices or evidence availability. Track completion rate, confusion, repeated failure reason, steering correction, mission abandonment and time-to-first-fun in local playtests (opt-in telemetry only if ever implemented).

## 12. Launch guardrails

No multiplayer, full-world destruction, unrestricted voxel construction, complete building interiors, realistic crime procedures, endless simulated economy, or dynamic generated narrative at launch. These are not required for an excellent top-down game. Every feature should answer: Does it make the player feel better driving, choosing a job, improvising in a readable city, or living with a decision? If not, cut or defer it.
