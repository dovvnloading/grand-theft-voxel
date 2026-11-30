# 06 — Cinematic, Art & Audio Direction
**Version:** 0.1 | **Status:** Proposed creative direction

## 1. The look

**A model city with real weight.** Port Mercy should look like a dirty, tactile 1998 crime film constructed from hand-painted voxel maquettes. Not a brightly colored toy, not a photorealistic game with a cube filter, not a Minecraft-like building sandbox. Physical forms are simplified; lighting, composition, motion and sound carry emotional realism.

| Layer | Direction |
| --- | --- |
| Geometry | Chunked voxel-inspired silhouettes; readable blocks and modular detail, no noisy micro-voxel uniformity |
| Materials | Oxidized steel, wet asphalt, stained concrete, painted brick, frosted glass, cheap vinyl; limited intentional roughness values |
| Color | Muted industrial neutrals, saturated pockets of human activity, faction accents; night is blue/amber/magenta rather than universal purple |
| Lighting | Overcast industrial daylight, harsh sodium street lamps, headlight cones, window glow, occasional volumetric haze at controlled cost |
| Effects | Stylized damage chips, sparks, smoke, weather and debris; cap active effects and preserve road readability |
| UI | Pager and paper-invoice motifs, restrained typography, tactile clicks, large readable modern accessibility options |

Reference internal mood words: rust, cheap coffee, bruised sky, fluorescent light, wet wool, burning money, warmth behind dirty glass. Inspiration may include the framing of 1990s crime cinema and arcade top-down games, but original designs, score, writing, map and branding only.

## 2. Top-down composition and camera

The player must be able to recognize car orientation, doors, people, corners, intersections and projectiles at default zoom. Vehicle front/rear silhouette differs; headlights and taillights reinforce direction. Buildings are landmarks via roof shapes, signage and height.

**Camera states:**
- Exploration: steady overhead-biased perspective, modest look-ahead, stable north-up default.
- Driving: gradual pull-back and speed look-ahead, not abrupt zoom. If player turns, look-ahead blends; avoid motion sickness.
- Combat: maintain visibility of immediate threats and escape routes, reduce unnecessary shake.
- Interior: fade obstructive roofs/upper walls, keep floor and active doorway readable.
- Authored beat: slow push, controlled drift, or static composition using existing camera, with controls returned explicitly. No camera rotation that secretly changes player movement mid-encounter.

Proposed default pitch: 70–80 degrees downward relative to horizon; near-orthographic or low-perspective feel, validate in graybox. An almost straight-down camera is acceptable if it reads better. Zoom bands need measurable world coverage rather than arbitrary artistic numbers. Keep player within safe composition bounds under lead.

**Cinematic from above:** Cutscenes remain mostly in-engine. Use traffic, door opening, lit windows and character spacing as staging tools. A character walking away across a parking lot can be more powerful than a facial close-up. Limited illustrated portrait close-ups for dialogue only if the style proves cohesive. No mandatory photoreal face pipeline.

## 3. District art kits

| District | Day palette | Night palette | Signature geometry / sign |
| --- | --- | --- | --- |
| Breakwater | Slate, rust, dull orange | Work-light amber, lake black | Crane booms, shipping stacks, red lighthouse |
| Furnace Row | Soot, ochre, dusty blue | Sparse white lamps, furnace glow | Tall brick stacks, jagged steelwork, salvage towers |
| Lowbank | Mud brown, faded green, cream | Warm windows, tired sodium | Floodline markers, patched row homes, Saye sign |
| Crown Ward | Brick red, sun-faded cream, teal | Red shop signs, warm market lights | Underpass arches, checker paint, bus terminal |
| Neon Mile | Desaturated concrete, poster color | Violet, cyan, hot magenta and gold | Marquee, casino quay, converted department store |
| Civic Core | Limestone, asphalt, pale glass | White plaza light, cold blue office glow | Meridian sunburst tower, campaign banners |
| Saint Agnes Heights | Cream, gray, olive | Cold residential lamps, teal patrol accents | Hill roofs, church hall, looping interchange |
| Gold Coast | Ivory, muted green, deep blue | Warm amber mansions, marina reflections | Bluff houses, elegant gates, pavilion sculpture |

Material swatches (initial art direction, adjust for colorblindness): soot #25272B, wet road #373D45, brick #835344, oxidized metal #52736C, sodium #D29B55, cream signage #D8CEB4, lake #344E62, neon violet #9964B5. UI semantic colors have independent symbols and labels. Faction colors are accents, never the only identification.

**Asset hierarchy:** silhouette first → modular forms → lighting/material → small details. Avoid texture clutter and repeated props in active roadway. Interiors include cutaway garage, diner, club, union office, apartment, precinct archive and civic meeting room. Character voxel scale is selected by readability testing, not "one voxel equals X" dogma.

## 4. Animation and violence

Characters need readable walk/run/idle, aim, interact, enter/exit, stagger, fall, surrender, carry and conversation poses. Vehicles need steering, brake lights, suspension response, door open, tow attachment, damage stages. Favor expressive motion with short anticipation and follow-through. Avoid long uninterruptible entry animations during pursuits.

Violence can be harsh and unglamorous in story scenes; arcade combat uses stylized hit effects and body reactions, not anatomically detailed gore. Optional intensity settings reduce splatter, persistent bodies and strong flashes without changing hit feedback or objectives. A death scene uses sound and absence more than close-up injury. No sexualized violence staging. Nightlife includes implied adult sexuality, adult conversations and relationships without explicit sex scenes. Addiction stories portray individual experience and exploitation rather than glamorized instruction.

## 5. Score and radio

Music should feel contemporary to 1998 without using unlicensed songs or imitating a particular recording. Commission or create original tracks. A score identity built from analog synth pads, live drums, detuned piano, bass and tape noise moves from restless rhythm to sparse grief. Adaptive layers respond to pursuit and mission phase; radio continues where appropriate, ducks for dialogue, fades on authored emotional beats.

### Radio stations (fictional)

| Station | Format | Host | Tone / evolution |
| --- | --- | --- | --- |
| WPMR 98.7 — Mercy Public | Local news, interviews, eclectic late-night music | Tess Navarro / Mona Kells | Establish ordinary city; investigate flood; ending-dependent coverage |
| K-DOCK 104.3 | Hard rock / industrial / grunge-adjacent originals | "Big Hal" | Working-class frustration, irreverent traffic news |
| CROWN 93.9 | Underground hip-hop / breakbeat / original local acts | Jax Frame | Cars, rivals, neighborhood pride, scene reports |
| AFTERIMAGE 106.1 | House, trip-hop, techno, downtempo | Vee & Luz | Nightlife, club ads, increasingly anxious election nights |
| THE PULPIT 710 AM | Call-in talk, conspiracy and ads | "Reverend" Lou Briggs | Ridiculous satire, then genuine scandal confuses his brand |
| GOLD 89.5 | Jazz, soul, smooth adult contemporary originals | Valerie Stone | Affluent sponsorship, civic optimism, awkward post-election changes |

Initial target 24 original loopable tracks across stations plus a short adaptive score suite. Target 40–60 short radio segments, ads and stingers, with act-specific variants. Later scope only after proving radio does not repeat annoyingly. Use 30–90 second talk modules, 10–20 second ads, station IDs and music blocks. Track play history and phase gating; avoid hearing late spoilers early. Station progression keyed to completed missions, not actual calendar date.

**Original fictional ad copy:**
- Mercy Tomorrow: "A better neighborhood is just one relocation away. Ask about our flexible transition packages."
- Saye Recovery: "You don't have to call us first. Just remember we're usually the second call."
- Silver Current Casino: "Everybody deserves a second chance. Third chances available at the cashier."
- Saint Agnes Home Security: "Peace of mind, billed monthly. Terms apply. Peace not guaranteed."

**Sample talk segment, Act II:**
LOU: "They're calling it a revitalization project. That's rich. Last time my ex called something a revitalization project, I lost a boat."
CALLER: "Lou, I lost my house in eighty-seven."
LOU: [beat] "Okay. Tell me where."
The tone shift is the point. Satire can turn into discomfort without treating the caller as a joke.

**Sample Exposure radio, December:**
TESS: "Meridian's lawyers say our reporting misrepresents the city's historical obligations. We've invited them to explain those obligations. So far, nobody has agreed to come in."
CALLER: "My mother's name was on the list."
TESS: "What's her name?"
[Station music starts only after the caller answers.]

## 6. Sound design

- Vehicle sound provides speed and grip cues: engine load, tire slip, surface change, collision mass. Each class has a recognizable profile.
- Police sirens indicate distance and direction; accessibility icon/pulse mirrors the cue.
- Distinctive district ambiences: cranes and gulls, machine-shop fans, freight rails, bus brakes, crowd murmur, club bass through brick, office HVAC, lake wind.
- Pager tone is a tiny recognizable two-note motif; optional vibration/visual cue.
- Dynamic mixing prioritizes mission instructions and threats over music. No constant over-compressed noise.
- Character voices are cast for specificity; original accents and cadence, no cloning identifiable actors without rights. Profanity varies by class, age, temperament and context.
- Subtitles include speaker, crucial non-speech cues and timing. Avoid dialogue during unavoidable precision action; use short lines or defer longer lines.

## 7. Key scene treatments

### Scene A — OPENING (M01, playable)

**EXT. PORT MERCY BUS TERMINAL — MORNING. OVERCAST.**

A freight train crosses the frame. The last carriage clears; a bus pulls in, its brakes sighing. Mara stands at the curb holding a clear plastic bag. Passengers walk past her. No music yet.

Player walks across the station lot to a battered tow truck. Frank leans on the hood. His radio is too loud.

FRANK: "Six years."
MARA: "You counting?"
FRANK: "I got a calendar."
[He hands her a wrapped sandwich.]
FRANK: "You want the good news or the work?"
MARA: "What's the good news?"
FRANK: "I got work."

He tosses her the keys. Control returns immediately. The first original score cue begins only when the vehicle moves.

**Purpose:** establish the city, physical interaction, mentor and debt in fewer than two minutes. No narration, no tutorial wall. Player learns through the drive.

### Scene B — A SEAT AT THE TABLE (M15)

**INT. LAKEVIEW COUNTRY CLUB — EVENING.**

Top-down room. Waiters move around a scale model of future waterfront towers. Sable stands beside the model. Mara's jacket looks out of place. The player walks to him, can examine three model labels before interaction.

SABLE: "Your father was a very useful man."
MARA: "He'd be thrilled."
SABLE: "I meant that as a compliment."
MARA: "I know."

He slides a folder across the table. Camera holds the space between them, not a close-up.

SABLE: "I paid for your lawyer. Frank was the one who knew how to get the money where it needed to be."
MARA: "What do you want?"
SABLE: "A less expensive misunderstanding."

Choice: accept one contract / decline. No hidden ending lock. A distant applause sound comes from the fundraiser while the player leaves.

### Scene C — DEAD AIR (M19)

**INT. WPMR EDIT ROOM — NIGHT.**

Tess presses play. Camera lowers just enough to see the tape turning. Thomas's voice is distorted but intelligible, confirming he signed a changed record. A second voice says the original authorization has to stay out of the file. Tess pauses it.

MARA: "Play it again."
TESS: "Mara."
MARA: "Play the fucking thing again."

Tess plays the relevant line. The score does not tell the player how to feel. No jump scare, no conspiracy montage. Tess places Paul Dietz's name beside the 1992 job date. Mara has nothing to say.

**Purpose:** reframe the protagonist's past with two pieces of information, not a ten-minute villain explanation. Give the player time to look at evidence before leaving.

### Scene D — THE MAN WHO PAID (M22)

**INT. SAYE RECOVERY OFFICE — DUSK.**

The shop is closed. The clock has stopped; Frank is in the chair Mara remembers. Tess places her recorder on the desk with permission. Old car keys, an invoice and a sandwich wrapper fill the scene.

FRANK: "I knew what was in the building."
MARA: "You said it was paperwork."
FRANK: "It was paperwork."
MARA: "A man died."
[Long silence.]
FRANK: "I know."
MARA: "Did you know when you put me in that car?"
FRANK: "I knew enough."

He tells her about the lawyer money and Thomas. Choice: denounce / acknowledge without forgiveness / silence. In all versions he says:

FRANK: "I kept telling myself I was taking care of you. What I was doing was keeping you."

Tess stops the recorder. Nobody receives a relationship-positive jingle. The subsequent attack in M23 begins after transition to exterior. Frank's death happens before direct control returns; the playable objective is escaping with Tess.

### Scene E — THE FINAL NOTICE (M36-E variant)

**EXT. WPMR / CIVIC CORE — RAIN.**

Mara's car arrives damaged if the player drove badly. Traffic lights flicker in the distance. Tess is in the studio, holding the signing packet. The player protects the last handoff in a readable bounded encounter. The sound of the broadcast gradually replaces the score.

TESS (ON AIR): "The original authorization names Victor Sable's representative. The claims records link Meridian Trust to the purchases. The dispatch recording names Thomas Vale."
[Beat.]
TESS: "And in nineteen ninety-two, the driver hired for the annex fire was Mara Vale."

The player can move while listening. No triumph fanfare. The city is still there: lights, cars, people. A diner TV shows the election ticker. Later, the same terminal camera as M01 frames the public defender and Mara. Let silence close the story.

### Other finale staging

**Control:** Sable's meeting room looks like a nicer version of Frank's office. The paperwork changes hands. Mara gets into a company car while someone else carries a bag. The station she normally listens to is discussing the deal she just made. She can change the station; she cannot change what happened.

**Exit:** A bus ticket, not a suitcase of cash. In the playable pursuit, the player is protecting departure rather than conquering territory. At the terminal the train crosses; Mara is not being delivered to a job or a court appearance. The December yard is ordinary, small and free of the former empire. Keep Tess's independent reporting alive.

## 8. Production discipline

Every cutscene must specify: camera state, player control boundary, skip behavior, objective changes, dialogue variants, accessibility and repeat/checkpoint handling. Skip preserves all critical flags and offers journal recap. Long scenes have pause and subtitle controls. Use temp performances with clear rights, then record final scripts once timing is locked. No cutscene may assume a unique outfit or pristine vehicle unless the scene supplies one.

Art acceptance: screenshot at gameplay zoom must communicate district, vehicle direction, player, hostile threats and objective without captions. Audio acceptance: a player with music off can identify hazards and instructions; a player with sound off can complete every objective with visual equivalents. Cinematic acceptance: scene survives camera pullback and subtitles; the emotional beat does not depend on a close-up face or expensive bespoke animation.
