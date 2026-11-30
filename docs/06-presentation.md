# 06 — Art, audio and cinematic direction

Proposed creative baseline v0.1. Art direction is original; reference other work for principles, never reproduce another game's content or brand. This document is a brief, not generated concept art or an asset pack.

## 1. Visual thesis: a city made of hard edges and soft light

Port Mercy should look like a miniature city photographed on 35mm stock, not a toy shelf. True voxel-built meshes and a coherent unit scale, detailed where the camera can actually see. The surfaces are wet, dirty, painted, worn, repaired. The city's richest blocks are almost offensively clean. Crisp silhouette first, material detail second, atmospheric lighting third. Avoid uniform cubes for every object; assembled stepped geometry should communicate a car, hydrant, person, crane or building instantly.

Reference principles: 1990s overhead arcade readability, urban crime cinema's long shadows and practical light, miniature architectural models' roof texture, period print design and analog media. No imported logos, screenshots, characters, music, vehicle badges or copied map layouts. Create original period-inspired silhouettes.

## 2. Art specification

- World unit proposal: 1 voxel art grid unit = 0.15–0.25 m depending on asset category, consistent grid snapping; large architecture may use coarser block modules. Validate with test assets at actual play zoom. Collision uses merged simplified proxies, not voxel-by-voxel physics.
- Characters: readable 1.6–1.9 m adult silhouettes, differentiated shoulders, hair, coat length, gait and accessories. Hands, head turns and posture deliver acting. Face portraits are optional stylized close-ups, not required photorealistic faces.
- Cars: distinct rooflines, wheelbases, headlights, tail lamps, side stripes and damage stages. Readability at speed beats exact historical replicas. No real manufacturer trademarks.
- Buildings: modular walls, roof elements, HVAC, signage, parapets, street-level detail; cutaway interior variants. Tall structures use occlusion masks; roofs fade only where needed.
- Streets: lane markings, crossings, pothole/patch decals, sidewalks, rail lines, drains, poles, period newspaper boxes, payphones, vending machines. Distinct curb and drivable surfaces. Static and breakable props visibly distinct.
- Effects: short voxel debris bursts, tire dust, smoke, rain splashes, sparks and fire stylized to support threat readability. Limited blood with reduced setting. Particles pooled and budgeted. No extreme flicker/strobing.
- Lighting: day/night and weather palettes; headlight cones, streetlamps, window glow, neon, water reflections approximated. Avoid crushed blacks that hide enemies or routes. Readability render pass before expensive screen effects. Optional grain, bloom and chromatic effects default restrained/off where appropriate.

### District palettes (starting art targets, not UI semantic colors)

| District | Base / accent | Lighting and texture |
| --- | --- | --- |
| Ward Six | silt gray #655F59 / faded teal #628A87 | cold damp brick, tungsten refuge windows |
| Old Mercy | rust #8A5841 / cream #D6C4A1 | dense brick blocks, shop awnings, warm street pools |
| Static Row | charcoal #242331 / magenta #CC438B | neon waveform, cyan signs, bright entrances |
| Crown Hill | sandstone #C3B393 / forest #37574D | elegant dry stone, manicured grounds, warm gold |
| Civic Square | concrete #A0A3A4 / blue #375F8B | civic banners, CRT news screens, stark plaza light |
| Glass Quay | navy #30475F / champagne #CCAE73 | glass highlights, clean avenues, corporate glow |
| Blackwater | concrete #777D7A / algae #586B4A | industrial scale, flood marks, fog |
| Chain Docks | iron #515C62 / ochre #C99B42 | sodium work lamps, cranes, freight containers |
| Salt Yard | maroon #663C45 / oxidized orange #AC613E | scrap, broken amusement pier, long shadows |

Faction marks and silhouettes follow [world](03-world-and-factions.md); accessibility patterns make hue redundant. UI heat tiers use text/icon and color, not color alone.

## 3. Camera language

Default overhead view is the brand. Cinematic sequences are made within that world: crane-like pulls, tight overhead frames, split-location cuts, roof cutaways, carefully staged car motion. Preserve north-up orientation when returning control. Only authored noninteractive scenes may move camera freely; no mandatory behind-car sequences. Keep cameras predictable at intersections and during combat.

Cinematic budget: short 10–60 second scenelets, 1–3 minute major scenes at M18/M30/M36 when earned. Most dialogue rides along with gameplay. Silence is a tool. The strongest image can be a car stopped under a single light while the city keeps moving.

- Opening: overhead prison transport, Rae a tiny figure; camera slowly follows as an ad blares. Title appears as she crosses the street.
- M12: interlocking rail lines and moving cars, controlled pan across exchange before returning to gameplay.
- M18: no rapid flashback montage. Hold overhead over familiar streets during the tape, disable incidental radio, preserve player steering and captions.
- M19: first see familiar garage from same angle as M01, now ruined. Avoid spectacle of suffering.
- M30: two figures under depot lights, old car between them, street outside still moving. Explicit choice only after the confession.
- M35: overhead Jubilee traffic as fireworks reflect on wet roads; use controlled effects so road hazards remain readable.
- M36: three different final images, same slogan as opening. End on the city or departure, not a victory scoreboard.

## 4. Radio as the city's second narrative

Stations have continuous or simulated-position playback, period genres, original announcers, fictional commercials, news updates and reactions. Commission or license original tracks; no use of copyrighted songs without clearance. Each station starts with 8–12 tracks or an equivalent curated music bed target; reduce station count or tracks if rights/recording budget demands it.

| Station | Identity | Narrative role |
| --- | --- | --- |
| OPEN FREQUENCY | Juno; underground house, breaks, alternative hip-hop, independent rock | witness and community, goes silent M22, may return elsewhere |
| WPMR 98 | polished news, adult contemporary, civic sponsors | official narrative, shifting excuses |
| DOCKSIDE 620 AM | talk, call-ins, country/soul, sports parody | workers, layoffs, pension dispute |
| STATIC GOLD | late-night synth, industrial, alternative | nightlife and lonely driving |
| MERCY CLASSICS | soul, funk, jazz, oldies-inspired originals | familiarity and melancholy |

Radio update system: act overlays, mission completion tags, rare ending snippets; queue short 10–25 second segments only between tracks or when safe, never interrupt essential mission audio. Avoid repeated headline within a short play session. In-car radio mute independent of dialogue. On-foot ambience from storefronts and passing cars; caption story-critical broadcasts. When Open Frequency is lost, static and a scheduled fallback music feed are audible; a permanent mute is not forced on the player.

### Original in-world broadcast samples

WPMR, Act I: "Mercy has a future for everyone. That's not just a slogan. It's also the name of our sponsor's new residential prospectus."

Dockside, Act II: "They say we're getting a new waterfront. Fine. Ask them what happened to the people who worked on the old one."

Open Frequency, Act III: "You know the names of the men on the statues. Tonight, we're reading the names of the people whose homes went under."

WPMR, Act IV: "City officials describe tonight's closures as temporary measures. Residents are encouraged to cooperate. Our sponsor wishes you a safe evening."

Juno, Act VI: "If you can hear this, you're not alone. And if you can't, there's somebody down the street who can."

Commercial: "Bayside Pawn & Loan. Your memories have never been worth less! Come see us today. We accept most major regrets." All names/copy are fictional. Political satire targets institutional behavior, not a real party or person.

## 5. Sound design and score

Engine layers by throttle/load/speed, tire grip and collision feedback, subtle transmission character, siren direction cues, environmental reverb for tunnels and underpasses, rain on roofs, machinery and water. Readable audio tells player a vehicle is failing or pursuit has lost sight. Avoid mixing action louder than dialogue. Use scalable audio voice limits and prioritize critical sounds. Separate music, dialogue, effects and radio sliders; mono option, dynamic range presets.

Original score motif: three-note descending figure suggesting a receipt stamp, a pager and a ship horn. Act I sparse bass and drums; II confident breaks; III polished instrumental textures with dissonance; IV raw sparse percussion; V heavier industrial pulse; VI motif fragmented into three ending variants. M18 tape is not underscored until after playback; let the voice stand. Adaptive chase score fades on clear pursuit boundaries, not every heat point.

Voice direction: lived-in period American speech, class differences without cartoon accents, strong profanity when earned, not every line. Record clean alternate barks for repeated systems. Critical characters voiced target; noncritical NPCs use short role barks and text. Budget by scene and word count after script lock.

## 6. Sample screenplay moments (original draft)

### OPENING — M01

EXT. WARD SIX BUS STOP — EARLY EVENING, OCTOBER 18, 1998

The transport leaves. A single suitcase-sized bag sits beside Rae. The pager vibrates once. Across the street a pawn shop's CRT plays a smiling mayor.

STROUD (TV): A city isn't its past. It's the future we decide to build.

Rae looks at an empty rectangle of foundation beyond a fence. She walks to a payphone. Player takes control before the call.

DELLA (PHONE): You get my address?
RAE: I used to live here.
DELLA: Yeah. Well, now you live over a garage. Don't get emotional. The roof leaks.

Rae hangs up. Player drives the loaner through Old Mercy. Title on first unobstructed road.

### THE LAST BUS — M18

INT. CAR / EXT. WARD SIX — OVERCAST

Iris presses play on a small cassette player. No cinematic reenactment of the disaster; the camera stays on the car traveling through today's streets. Playback can be paused or repeated.

MATEO (TAPE): There are still people waiting on Larch. Tell Rae to leave the bus.
DISPATCH (TAPE): Rae? You got that?
RAE, 1992 (TAPE): He always thinks it's the end of the fucking world.
SUPERVISOR (TAPE): The order stands. Move it. You'll get the extra.
RAE, 1992 (TAPE): Fine.

The tape clicks. The car reaches a familiar intersection. The player may stop.

RAE: Play it again.
IRIS: I already did.
RAE: No. From the start.

Later, at the garage, Della turns off a radio. She does not ask whether Rae is all right. The engine ticks as it cools.

### THE DEPOT — M30

EXT. SALT YARD TOW DEPOT — NIGHT

Two adults stand beneath a work light. Rain moves in the headlamp beams of the old sedan.

CAL: I kept the car.
RAE: I noticed.
CAL: I thought maybe one day we'd—
RAE: What did they pay you?
CAL: It wasn't about the money.
RAE: Then tell me the number.

Silence.

CAL: I was scared.

Rae looks at the car. The city is audible beyond the fence.

RAE: So was he.

Cal confirms the payment and false account. Only after the confession does the player receive a clear, non-timed choice: kill Cal or let him leave. Both end with Rae alone at the depot. The camera returns to gameplay on the same shot. No score, money or celebratory sound.

### PUBLIC RECORD — M36 epilogue

EXT. CIVIC SQUARE — MORNING

A city worker removes a sponsored banner. Beneath it, someone painted the names of the Blackwater dead. Rae stands on the opposite curb. Vera leaves a coffee by the memorial.

VERA: Don't make this into a story about you.
RAE: Okay.

The traffic light turns green. People cross. Rae remains still. Cut to credits.

### THE OWNER — M36 epilogue

INT. LUXURY CAR / EXT. OLD MERCY

Rae is in the passenger seat. Her driver passes the Lantern. A security vehicle blocks the lane behind. On a billboard: PORT MERCY HAS A FUTURE FOR EVERYONE. Under it, Rae's new company mark.

DRIVER: Want me to stop?
RAE: No.

The car accelerates. The diner goes out of frame.

### NO RETURN — M36 epilogue

INT. OUTBOUND TRANSPORT — DAWN

A pager vibrates in Rae's hand. A message from Vera is visible but unanswered. Rae switches it off. The overhead camera pulls away from the road, leaving the vehicle as a tiny dark shape moving out of the city. No dialogue. Credits over distant traffic.

## 7. Asset pipeline and art acceptance

Asset ID naming: category_district_variant_lod; faction and act overlays separate. Maintain source assets, exported mesh/texture or voxel data, collider proxy, palette/material reference, animation metadata and license/provenance. Modular kit per borough with 3–5 district-specific landmark sets. Reuse material atlas and shared geometry; budget draw calls by chunk. Test art at actual camera zoom before adding detail. Do not use generated placeholders as final art without review and rights validation.

Slice asset minimum: 4 vehicle classes, 3 protagonist/hostile/civilian silhouette families, 1 garage and cutaway, 1 diner facade, 1 impound yard, 3 city blocks, 1 payphone, 1 intersection, 1 radio station bumper and short music loop. Quality checks: silhouettes legible at target zoom, all roads readable at night/rain, no roof blocks mandatory route, damage communicates vehicle state, subtitles survive every background, no repetitive audio fatigue, target frame budget measured. Add more content only after the basic street is beautiful and playable.
