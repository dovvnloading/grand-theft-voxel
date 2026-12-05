<div align="center">

# Rising Tides: Syndicate

**One wrong car. A whole city in your rearview.**

[![Promotional artwork: a lone hatchback beneath the lights of Vesper Bay's rain-soaked docks.](docs/showcase/rising-tides-syndicate.webp)](https://dovvnloading.github.io/grand-theft-voxel/)

**Vesper Bay, October 1998.** A repo driver takes the wrong car, and the people who run the city want back what was inside it.<br>
An original open-world crime drama, built from voxels and played in the browser.

### [▶ Play free in your browser](https://dovvnloading.github.io/grand-theft-voxel/)

Single-player · Two playable leads · Keyboard and mouse, controller or touch · WebGL 2 · Open source

[The story](#the-story) · [The world](#the-world) · [How it plays](#how-it-plays) · [Off the main road](#off-the-main-road) · [First steps](#pick-up-the-keys) · [Saves](#save-and-load) · [Controls](#controls) · [Settings](#settings-and-accessibility) · [Run it yourself](#run-it-yourself) · [Docs](#documentation) · [Status](#project-status)

</div>

<div align="center">

[![An Aster hatchback accelerates through Breakwater and turns at a freight-road intersection.](docs/showcase/gameplay/night-drive.gif)](https://dovvnloading.github.io/grand-theft-voxel/)

<sub>Breakwater after dark, replayed through the game's own simulation and renderer. The captures in this README come from the December 1, 2026 build; the city has grown considerably since.</sub><br>
<sub><a href="docs/showcase/gameplay/README.md">Still gallery and capture notes</a></sub>

</div>

## The story

Nine years after the Long Night flood, Vesper Bay is ready to approve a gleaming new waterfront at the Founders' Night gala. **Mara Venn** repossesses cars for Rook & Venn and doesn't talk about the flood. On the last pickup of a bad shift she takes a Crown fleet sedan whose recovery was cancelled too late. Inside is a missing city accountant's satchel, and a red book of accounts that some very powerful people want back.

The rest is yours to drive: who you trust, which job you take, how you get away, and what you do once you hold leverage over the people who rebuilt the city on top of the flood.

### Two leads, one city

**Mara Venn** knows Vesper Bay by the sound of its cars. **Kian** is the worker she gets out of a guarded service yard in *Everybody Eats*, and his own story starts with *Friday List* at the freight exchange. After that job, press **T** or the character button during free roam to switch leads. Each keeps their own position, health, vehicle, wardrobe and body condition. Cash, story progress and equipment are shared. An activity that belongs to one lead keeps that lead until the visit ends.

**Ride Together** brings the other lead along. Meet up, share a car, and have your partner follow, hold position or watch your back. [Companion controls](docs/ride-together.md)

### The campaign

The story runs from a prologue through **six acts and 35 numbered missions** to **three finales**, each followed by a playable December epilogue. Most scenes play with recorded dialogue and timed captions; a few middle-act scenes still play as captions and on-screen notices.

| Act | Missions |
| :--- | :--- |
| **Prologue** | P00 *The Wrong Car* |
| **I · Bad Debt** | M01–M06, plus Kian's first job, *Friday List* |
| **II · People Like Us** | M07–M11 |
| **III · High Water** | M12–M18 |
| **IV · The Price of a Name** | M19–M24 |
| **V · All the King's Horses** | M25–M30 |
| **VI · Low Water** | M31–M35, then one of three finales |
| **Epilogue** | E01 *The City After*, December 12, 1998 |

The map opens outward as the story goes: upriver to Northbank, into the upper county, out along the coast and across the estuary to Charter City. At South Ferry, Mara commits to **Open the Books**, **Buy the City** or **Leave Before Dawn**. Each finale continues into its own epilogue and the credits. The game keeps the ferry arrival as a replay point for the endings you didn't choose. Each ending you finish is recorded, and a separate free-roam copy lets you keep exploring the city as it stood before the finale.

<details>
<summary><strong>Every mission title</strong> (mild spoilers)</summary>

| Act | Missions |
| :--- | :--- |
| Prologue | P00 The Wrong Car |
| I · Bad Debt | M01 Outstanding Balance · M02 Harbor Rate · M03 Everybody Eats · M04 Siren Test · M05 Courtesy Call · M06 A Bad Investment · Friday List (Kian, after M03) |
| II · People Like Us | M07 Cover Charge · M08 No Forwarding Address · M09 Private Room · M10 Double Entry · M11 Retaliation Rate |
| III · High Water | M12 A City Worth Saving · M13 The Better View · M14 Dead Air · M15 Carbon Copy · M16 Paid in Full · M17 The Second Set · M18 Everything Burns |
| IV · The Price of a Name | M19 Spare Parts · M20 No Saints Here · M21 An Address · M22 Back Rent · M23 The Woman Who Said No · M24 First Refusal |
| V · All the King's Horses | M25 Guest List · M26 The Last Open Door · M27 Closing Costs · M28 Terms of Affection · M29 Out of Town · M30 For the Record |
| VI · Low Water | M31 Founders' Night · M32 A Room Full of Heroes · M33 In the Report · M34 Shelter from the Weather · M35 The Last Fare |
| Finales | M36A Open the Books · M36B Buy the City · M36C Leave Before Dawn |
| Epilogue | E01 The City After |

</details>

**Start somewhere else.** [Play *People Like Us* from Mercer](https://dovvnloading.github.io/grand-theft-voxel/?chapter=people-like-us) in its own chapter save. Or choose **Visit Palace Boardwalk** on the title screen for a separate summer evening on Saltmere's timber promenade and pleasure pier. Neither touches your campaign. [Palace Boardwalk](docs/palace-boardwalk.md)

## The world

Vesper Bay is a fictional harbor city in 1998: container stacks and flood-marked brick by the water, clean stone and quiet money up the hill. The map grows with the story.

| Region | What's there | When it opens |
| :--- | :--- | :--- |
| **Vesper Bay** | Six districts, the harbor, the Baylink railway and most of the city's work, shops and nightlife. | From the start |
| **Bellwether County** | Latchford, Wren Orchard, Alder Fen, Pinebreak Wood, Kiln Bank's tidal flats, Bracken Mere and working farms east of the city. | Through the story at M17, or early with the county pass |
| **Northbank** | The industrial city upriver, across the Works Bridge into Foundry Gate. | M19 |
| **Upper Bellwether** | The county beyond its northern ridge, over the rebuilt Cut Creek bridge. | M21 |
| **Saltmere Reach** | The outer eastern headland, with Netmarket, the Cannery Causeway and the Palace Strand boardwalk. | M23 |
| **Charter City** | The commercial city across the upper estuary, reached by the service viaduct. | M25 |
| **Saltwind Cay** | An island holiday with a beach, café, bungalow and lighthouse, sailing from South Ferry. | Won in the state lottery |

**The county pass** opens Bellwether early. Finish all six opening missions and all ten Night Work stories. Then drive east over the County 8 bridge from Switchyard, or take the free coach from near Vesper Freight Exchange to Latchford. [Bellwether County](docs/bellwether-county-plan.md) · [Regional campaign map](docs/regional-campaign-map.md)

### Vesper Bay

| District | What's waiting |
| :--- | :--- |
| **Breakwater** | Working docks, freight courts, salt-stained workshops and the lights of East Quay. |
| **Low Ward** | Flood-marked tenements, market stalls, a neighborhood clinic and names people still remember. |
| **Switchyard** | Rail sidings, scrap stacks, service yards and independent mechanics. |
| **Municipal Core** | Civic stone, bus bays, public records and offices that close before the questions do. |
| **Crown Hill** | Pale terraces, formal gardens and quiet money above the flood line. |
| **Blackglass** | Theater marquees, neon hotels, late-night courts and rain-dark streets. |

<p>
  <a href="docs/showcase/streets/breakwater.webp"><img src="docs/showcase/streets/breakwater.webp" width="245" alt="Bell Auto's ribbed barrel roof across the street from Rook &amp; Venn in Breakwater"></a>
  <a href="docs/showcase/streets/low-ward.webp"><img src="docs/showcase/streets/low-ward.webp" width="245" alt="A parish hall, glazed market arcade and corner pub in Low Ward"></a>
  <a href="docs/showcase/streets/municipal-core.webp"><img src="docs/showcase/streets/municipal-core.webp" width="245" alt="Municipal Core's council chambers, records building and transit hall"></a>
  <a href="docs/showcase/streets/crown-hill.webp"><img src="docs/showcase/streets/crown-hill.webp" width="245" alt="A courtyard manor and neighboring belvedere among Crown Hill gardens"></a>
  <a href="docs/showcase/streets/blackglass.webp"><img src="docs/showcase/streets/blackglass.webp" width="245" alt="A roof pool, flatiron and record club along a Blackglass street"></a>
  <a href="docs/showcase/streets/switchyard.webp"><img src="docs/showcase/streets/switchyard.webp" width="245" alt="Five roundhouse bays opposite the Vesper Freight Exchange in Switchyard"></a>
</p>

Street-level detail fills the gaps between landmarks: worn paving, shaped curbs and drains, service fittings, traces of daily use and planted gardens that change with the season. [Lived-in Streets](docs/39-lived-in-streets.md) · [Street surfaces](docs/46-street-surface-craft.md) · [Regional detail](docs/regional-environment-detail.md)

### Day, night and weather

A running clock carries the city from day into night. Racing crews gather after 21:00, and the dance clubs run their programs from 20:00 to 05:00. In free roam a weather front passes about every 90 seconds, and every four fronts the season turns. The campaign opens on a rainy October night.

**Tonight in Vesper** gives the city a second shift: eighteen destinations with evening crowds, late suppers, dance floors, listening rooms and a busy Palace Boardwalk. The hotel, washhouse, community radio station and ferry terminal have their own overnight company. People gather in small groups, share food, take photographs, applaud, browse records and drift home. Sixteen occasional programs rotate across a fourteen-night bill, retaining six ordinary nights; each program has arrivals, sets or sittings, intervals and a closing. Join the pavilion dance, watch a picture or the bay, and see kitchen steam, turning laundry, record players and readers inside the public rooms. Pause → **Tonight in Vesper** shows what is happening now, the next change in each performance, upcoming evenings, weather holds and directions. [City after dark](docs/55-city-after-dark.md)

**Settings → City Weather** holds a season or picks clear skies, overcast, harbor fog, rain, a thunderstorm, snow, a **Superstorm** or a **Blizzard**. Standing water and packed snow cost grip and braking, and crosswinds push cars sideways. With graphics on **High**, streetlamps cast moving shadows, emergency beacons and brake lights spill onto the road, and wet paving holds reflections. [Severe weather](docs/severe-weather.md) · [Reactive lighting](docs/reactive-lighting.md)

![Highwater Gardens in spring bloom, summer green, autumn rain and winter snow, captured in the game.](docs/showcase/vesper-seasons.webp)

### Wildlife

**36 species** live across the city and county: **235 individual animals** in 85 habitat groups, from pets and livestock to waterfowl and fish. They feed, rest, scatter from traffic and spread alarms. Territorial geese, guard dogs, boar and Pinebreak Wood's night wolf pack can hurt you, but every strike comes with a warning. [Animals across Vesper Bay and Bellwether](docs/animal-ecosystem.md)

### On the radio

| Station | Format |
| :--- | :--- |
| **90.5 FM · Blue Hour** | Jazz, soul and trip-hop for the waterfront's last shift. |
| **96.6 FM · Saint FM** | House and two-step from under the Palace marquee. |
| **102.3 FM · Iron Radio** | Industrial, post-punk and garage from the shop floor. |
| **740 AM · WVB Civic** | Road notices, ferry reminders and civic instrumentals. |
| **88.1 FM · Dead Air** | *Public Nuisance* with Ada and Static: night news, listener mail, callers and local dubplates. |

Four regional stations broadcast beyond the city: **Shift Change** (91.7 FM, Northbank), **Cut Creek AM** (830, Upper Bellwether), **Soundings** (94.1 FM, Saltmere) and **Charter Stereo** (101.1 FM, Charter City). Tune with **[** and **]** or the D-pad while driving, and press **R** to turn the radio on or off. [Dead Air broadcast script](docs/dead-air-full-broadcast.md) · [Cast](docs/dead-air-public-nuisance.md#cast-and-direction) · [Radio credits](public/radio/README.txt)

## How it plays

### Behind the wheel

**189 original vehicle models across 30 body families.** 105 fill the everyday traffic and parking pools, ten belong to particular districts and the county, and 74 are reserved for story scenes and events. Hatchbacks and estates share the road with muscle cars, SUVs, pickups, vans, bikes, scooters, taxis, trucks, buses, emergency vehicles and farm machinery. Every model has its own speed, grip, braking, mass, damage resistance and seating. Some seat only one, so a fare needs a car with room. [Vehicle roster](docs/vehicle-roster.md) · [Local fleets and farm machinery](docs/40-regional-vehicles.md)

**Weight and feedback.** The body pitches under braking and rolls through corners. Automatic gears, engine revs, tire scrub and lasting skid marks tell you what the car is doing. Dipped headlights throw real beams across wet streets.

**Damage you can read.** Impacts crumple the panel they hit, scrape paint, shatter glass and break individual lamps. Engine damage costs acceleration. Tires puncture, go flat or blow out down to sparking rims. A critical hit can start an engine fire, with an eight-second window to get out before the blast. Repair kits and garages fix the damage, and saves keep the dents. [Vehicle systems](docs/38-vehicle-overhaul.md) · [Tires, lamps and wear](docs/50-vehicle-damage-and-wear.md)

**Traffic with temperaments and rules.** Cautious locals, commuters, hotheads and professionals drive with different speed, patience and following distance. Cut off the wrong one and you may get a short chase. Traffic lights, all-way stops and posted limits govern the junctions. A patrol that sees you run a red light can pull you over: pay the fine with **E**, refuse with **Q**, or run and turn a ticket into a pursuit. [Traffic drivers](docs/traffic-drivers.md) · [Traffic law](docs/traffic-law-enforcement.md)

**Signals that light the street.** Detailed steel masts carry recessed signal lenses, shaped visors and curb repeaters. Active lenses feed HDR bloom, colored pavement spill and the existing wet-road reflections; nearby fixtures cast their current signal color onto vehicles and street surfaces. Drivers stop with their front bumper behind the bar, yield to oncoming traffic when turning left, and wait for room beyond the junction before entering.

### On foot and under fire

**Two arsenals.** The **field arsenal** (**B**) holds **45 weapons and field items** plus unarmed combat: melee implements, handguns, compact automatics, rifles, shotguns, precision and heavy weapons, throwables, and utility gear such as medkits, armor, repair kits and extinguishers. A new campaign starts with three firearms, a knife, a bat and essential field gear. The **street locker** (**L**) tracks eight street weapons, from the Mercer P9 to the Undertow gravity well. You collect each one at its address once the story or city contracts unlock it. [Arsenal guide](docs/27-arsenal-expansion.md)

**Every weapon handles mechanically.** Slides cycle, cylinders swing open and shotguns pump. Recoil recovers, and reloads happen in stages. Grenades use contact or timed fuses, smoke breaks sightlines, and electricity stuns people and stalls cars. The Harbor Launcher and Marlowe R4 lock on to a running vehicle's engine heat. Blood can be set to **Full**, **Reduced** or **Off** without changing damage. [Weapon overhaul](docs/45-weapon-overhaul.md) · [Combat and impacts](docs/26-combat-and-impact-system.md)

**Take cover.** With a firearm or throwable drawn, hold **C** (controller **LT**, touch **COVER**) beside a wall or a stopped car to brace against it, then aim to lean out. Protection follows the actual geometry, and armed opponents use cover too. [Tactical cover](docs/52-tactical-cover.md)

**Brass & Iron** sells **53 weapons and field items** at nine counters: six in the city and three in Bellwether County once it opens. Turn the actual voxel model, compare specifications and see the total before you buy. [Branches and shopping](docs/42-brass-and-iron.md)

### The law

<div align="center">

![A Crown Regent turns through Blackglass with a police patrol in pursuit, then breaks contact around the next block.](docs/showcase/gameplay/after-hours.gif)

<sub>Lose the line of sight. Then lose the tail.</sub>

</div>

**Police chase what they saw.** Witnesses and officers report a vehicle's model and broad color. Break the line of sight and switch cars unseen, and the new car can stay unconfirmed. Officers can still recognize the driver, and the old car stays on record. [Police descriptions](docs/police-identification.md)

**A search with a plan.** The wanted panel separates a witness report from visual contact and shows how old it is, and the map marks the search area. A lead unit follows contact, backup covers your route, and other units check streets and exits in person. [Police search](docs/police-hunt.md)

**Escalation.** At three stars a patrol car can block the road ahead, a police helicopter can join with a searchlight and gunner, and SWAT squads start to respond. At four stars a spike strip unfolds in front of the roadblock. Military units respond at five. Marine police launches patrol the harbor and board stopped boats. [Roadblocks and spike strips](docs/police-containment.md)

**OPEN FILE: the report survives the chase.** Serious, reported street crimes can leave an investigation on a detective's desk after the stars clear. Open **Pause → OPEN FILE**, or its street HUD card, to inspect the actual observations, identified people and vehicles, and remaining quiet time. A delayed call remembers the car that was seen; a vehicle report alone does not identify its hidden driver.

Let the file cool through quiet free roam. Trace an unmarked Marlow, follow its real drive, take the physical field copy at the handoff and get clear. Or meet the Archive liaison and trade two earned Underworld Rivals intelligence: your file closes, the crew comes under pressure, and its collector remembers who gave them up. A separate confirmation shows the exact cost. Evidence and settled deals survive saves and retries; each case gets at most one patrol-triggered follow-up, and story work retains priority. [OPEN FILE: choices, consequences and controls](docs/open-file.md)

### Getting around

**The street atlas.** Press **M** or **Tab** (controller **View**) for a map you can drag, zoom, filter and search with **/**. Select a place to check its status and route, then choose **Set route** to put it on the minimap, the world marker and a turn-by-turn navigation slip. Routes follow real roads, walking paths and harbor channels. Save favorite places and up to 24 named pins. [Atlas and navigation](docs/interactive-atlas.md) · [Browse the visitor atlas without WebGL](https://dovvnloading.github.io/grand-theft-voxel/?atlas=1)

**Baylink.** Two three-car trains run the 2.8 km Vesper Circle through all six districts on an open steel viaduct. Route to a station, walk to the lift and ride free between assignments. [Baylink](docs/51-baylink-circle.md)

**The harbor.** Seven kinds of boat work the water south of Breakwater, from the Needle 90 jet ski to the Breakwater 32 diesel workboat. Board one at a marked landing on the southern quay, and slow down to step ashore or swim. You can hijack a skippered boat, but marine police will respond. [Living Waterfront](docs/living-waterfront.md)

**Helicopters.** Kestrel helicopters wait at Vesper General's air transfer apron and at Breakwater Air Services. Hold **Space** to climb, **C** to descend and **Shift** to hover. Land gently before you get out.

**The pager.** Contacts, businesses, favors and the fixer page Mara and Kian. Read pages with **P**, then call back from any payphone on foot to hear what they want. Missed pages lapse or wait, and never cost you anything. [Pager network](docs/pager-network.md)

### A city that answers back

**Streets that break.** Bins, benches, café furniture and bicycles break under a car. Lamps topple and go dark, and hydrants spray water across the road. The damage survives saves, and maintenance repairs it after you leave. [Reactive streets](docs/reactive-streets.md)

**Emergencies get a response.** Badly injured residents and burning vehicles bring a real ambulance or fire engine through traffic. Their crews walk to the scene, treat the survivors and put out the fire. [Emergency response](docs/emergency-response.md)

**The working city.** Refuse crews collect bags over successive curb stops and load the truck's hopper. Utility crews attend failed traffic signals while drivers use all-way-stop rules, then restore power after a clear junction. Patrols pull over ordinary NPC drivers, check their details, and release them. Occasional ambulances travel through with sirens. Building-fire crews connect hoses, suppress the actual flames, and check for hot spots before leaving. These services have physical arrivals, work, boarding and departures, with quiet intervals between them. [Street services and event design](docs/street-services.md)

**Roadside trouble.** Fender benders, cars that won't start and storefront fires happen on their own. Tow trucks, roadside mechanics, paramedics and fire crews drive in, work the scene and leave. Help, take advantage, or keep driving. [The City Has Problems](docs/53-the-city-has-problems.md)

**Street crime.** **48 repeatable incidents** in twelve families bring pickpockets, muggers, car thieves, collectors and six rival crews onto the street. Intervene, report it or keep moving. Some thieves target Mara herself, within strict limits on what they can take. [City crime and crews](docs/40-city-crime-and-gangs.md)

**Underworld Rivals.** Each crew has a named collector who remembers you, adapts, climbs the ranks, or leaves the chair to a successor. Build intelligence, raid a collection meeting and take the ledger. Then choose the cash or expose the crew on community radio. [Underworld Rivals](docs/underworld-rivals.md)

**People remember.** Residents linger, talk, wave back and look for each other after a scare. Someone you helped may return the favor later; someone you threatened will remember your face.

## Off the main road

### Stories between the jobs

| Strand | What it is |
| :--- | :--- |
| **Night Work** | Ten street stories across all six districts, picked up while driving between assignments. [All ten](docs/35-night-work.md) |
| **Ambitions** | After M16, personal pages lead Kian to voice work and Mara to a first paid song, a city day apart. Hold USE to read and sing; Kian’s advert airs on the car radio and Mara chooses the name on the Saint Electric bill. The work ends, but their keepsakes and choices remain. Short VO scripts currently play as captions. [Story and recording notes · spoilers](docs/54-ambitions.md) |
| **Rare encounters** | 25 stories that belong to one lead: 13 for Mara in Vesper Bay and 12 for Kian in Bellwether County. Some end in minutes; others come back on later visits. [Encounters](docs/rare-encounters.md) |
| **Long events** | 15 voiced three-chapter stories: two starting in each of Vesper Bay's six districts for Mara, and three in Bellwether County for Kian. You return over several visits, and your choices change the street. [The fifteen stories](docs/long-events/README.md) |
| **Deadweight** | Eight industrial story assignments and two repeatable jobs for Mara, at Brine Ship Repair, Vesper Freight Exchange, Quinn Scrapworks and Union Garage, with a playable gantry crane. [Mission guide](docs/50-industrial-deadweight.md) |

### Work and money

**City contracts.** Twelve repeatable jobs, three each of **Courier**, **Taxi**, **Circuit** and **Salvage**, with base fares from $220 to $800. Twelve street finds hide local history and $60 apiece. Three garages and three first-aid stops keep you working.

**Four businesses to buy.** Each has its own premises, dispatcher, company vehicle and five-chapter story, for 20 business chapters and 12 rotating regular shifts in all. Finish chapters to earn income every five minutes of active play, then collect it in person. [Business arcs and progression](docs/41-owned-businesses.md)

| Business | Price | Where | The work |
| :--- | ---: | :--- | :--- |
| **Cross Town Cabs** · Mina Cole | $2,400 | Low Ward | Reopen the taxi yard and win the citywide dispatch contract. |
| **Beacon Medical Dispatch** · Len Ortiz | $3,600 | Municipal Core | Keep an independent ambulance company alive with patient transfers and restocks. |
| **Patchwork Roadside** · Jo Flint | $3,000 | Switchyard | Repair stranded customer cars on foot and build fleet cover. |
| **Harbor Parcel Co.** · Ada Finch | $2,000 | Breakwater | Clear returned parcels and win back commercial routes. |

**After Hours racing.** After 21:00, crews gather in three districts. Find the grid, pay the stake, and race three named rivals through live traffic. [Street racing](docs/street-racing.md)

| Course | Distance | Entry | First place |
| :--- | ---: | ---: | ---: |
| **Last Ferry** · Breakwater | 640 m | $75 | $225 |
| **Shift Change** · Switchyard | 960 m | $125 | $375 |
| **Afterimage** · Blackglass | 1,280 m | $200 | $600 |

**Rampage.** Six chaos contracts rotate across twelve street locations, marked **R** on the atlas. Finish alive and the fixer pays the fee and clears your wanted level. Die, get arrested or run out of time and you get nothing.

**The Evening Register.** Every evening at 17:00 the motor classifieds list six cars from private sellers. Drive to the address, look the car over, take it for a drive and decide whether it's worth the money. A car you buy joins your Bell Auto collection. [Classifieds](docs/classifieds.md)

**The state lottery** reopens after *A Bad Investment*. Buy **Fortune** tickets ($50) or **Saltwind Escapes** entries ($150) at six licensed shops. Prizes include cash, supplies, real cars and a holiday on Saltwind Cay, and the terminal publishes every prize's odds. [Lottery and Saltwind Cay](docs/49-state-lottery-and-saltwind-cay.md)

**The Back Room.** Union Taproom's pool room has a playable eight-ball table with simulated balls, spin and stroke power. Four regulars rotate through at night, each with their own style and stakes, and a practice rack is always free. [Eight-ball](docs/53-the-back-room.md)

### Crime you start

**Hold-ups.** Threaten the cashier at any of 22 counters (ten venue tills, nine Brass & Iron counters and three clothing shops), hold on for the take, then lose the police. A reported till stays locked for six minutes. [Hold-ups](docs/47-interior-quality-and-holdups.md)

**NO SCRIPT.** Turn Second Shift, STATIC or Vale & Row into a free-roam standoff. Make demands, collect the goods, take a hostage or release one, or surrender, while the city and the police keep moving. The take only counts once you get away clean. [NO SCRIPT](docs/no-script.md)

**Crown Armored and The Late Drop.** Armored trucks run cash collections from 07:00 to 20:00, and you can rob them again and again. Pull one off and an anonymous page sets up *The Late Drop*, a one-time job on Vesper Mutual that needs both leads. [Armored cash and The Late Drop](docs/51-armored-cash-and-the-late-drop.md)

### Places to go

**Open doors.** Twenty-three public rooms open across the city. They include two dance clubs with live programs from 20:00 to 05:00, a cocktail lounge, a taproom, diners, a fish market, a hotel, a union hall, a clinic, a washhouse, a radio station, a bank and an arcade. Six licensed shops sell lottery tickets at their counters. Browse them in **Pause → Open doors · Places**. [Open doors](docs/41-open-doors-plan.md)

**Food and body condition.** Seven kitchens serve five-dish menus that restore health. Overeat and the current lead's weight and silhouette change; walking, sprinting and dancing work it off. [Restaurants](docs/48-restaurants-and-body-condition.md)

**Clothes.** Three stores sell 36 complete looks that either lead can wear: **Second Shift** (Low Ward, $45–$205), **STATIC** (Blackglass, $160–$420) and **Vale & Row** (Crown Hill, $480–$1,200). Mara and Kian keep their own wardrobes. [Clothing stores](docs/44-clothing-retail.md)

**Bell Auto.** A personal garage with two spaces, expandable to six. Register a road car for $150, or buy one of six cars from the $950 Aster Hatch to the $6,200 Kestrel RS. Choose from twelve paint finishes and pick gearing, grip, brakes and bodywork, each with a real tradeoff. Repair and recover your cars here too. [Workshop guide](docs/workshop.md)

**Flat 4.** A safehouse in the West Tenements, with a steel cabinet for stowing gear and a private garage bay.

### Ride Together

Open **Pause → Ride Together · Partner** to meet the other lead where they are, or have them come to you by cab. Your partner follows on foot, takes a real passenger seat, holds position or helps defend you. If they go down, reach them and hold **E** (controller **Y**, touch **USE**) for three seconds to help them up. [Companion controls](docs/ride-together.md)

## Pick up the keys

<div align="center">

![Mara steps out of the Aster, answers the harbor payphone, returns to the car and pulls away.](docs/showcase/gameplay/street-life.gif)

<sub>Every job starts somewhere. This one starts with a ringing phone.</sub>

</div>

1. **[Launch the game](https://dovvnloading.github.io/grand-theft-voxel/)** in a browser with WebGL 2. A keyboard or standard controller is recommended.
2. Choose **New Game**. You start in the Aster on the Breakwater waterfront.
3. Press **E** (controller **Y**) to step out, walk to the ringing harbor payphone and press **E** again to answer.
4. Follow the first delivery to Rook & Venn and finish the handoff at Denny's desk in person.

**Continue** returns to your latest autosave. **Pause → Missions & Objectives** shows the current objective and your job record, and the atlas keeps recent transmissions in case you miss a line.

## Save and load

Open **Load Game** on the title screen, or **Pause → Save / Load** in game. One list shows your **Autosave**, **eight save slots** and automatic **Backups**, each with its mission, objective, location, cash, play time and when it was made. Loading another save or starting a new game backs up the game you're leaving first.

Export any save as a `.gtvsave` file and import it in another browser. The South Ferry replay point, the endings you've earned and the free-roam copy travel with it.

Saves are stored in the browser, per address. The hosted game and a local copy keep separate saves, and clearing site data removes them. Chapter links and the Palace Boardwalk use saves of their own. [Open saved games without WebGL](https://dovvnloading.github.io/grand-theft-voxel/?saves=1) · [Save, load and recovery guide](docs/campaign-archive.md)

## Controls

| Action | Keyboard and mouse | Standard controller |
| :--- | :--- | :--- |
| Accelerate / brake and reverse | W / S | RT / LT |
| Steer | A / D | Left stick |
| Handbrake | Space | A |
| Horn | H | Click left stick |
| Walk / sprint | WASD or arrow keys / hold Shift | Left stick / A |
| Enter, exit or interact | E | Y |
| Aim / fire or strike | Mouse, hold right button to aim / left click or F | Right stick / RT |
| Dodge | Space | B |
| Sneak, or take cover with a ranged weapon drawn | Hold C | Hold LT |
| Companion follow / wait | Q | X on foot |
| Field arsenal | B or the Arsenal button | D-pad up |
| Quick slots / next weapon / reload | 1–4 / V / X | D-pad left for unarmed / D-pad right / D-pad down |
| Street locker / draw a street weapon / holster | L / Shift+1–8 / 0 | Click right stick on foot / select in the locker |
| Street atlas | M or Tab | View |
| Pager | P or the pager button | Hold View |
| Switch Mara / Kian | T or the character button | Character button in the pause menu |
| Radio on/off / previous or next station | R / [ and ] | X / D-pad left or right, while driving |
| Camera zoom | + / − or mouse wheel | LB / RB |
| Pause | Esc | Menu |

<details>
<summary><strong>Boats, helicopters, the gantry crane and other special controls</strong></summary>

| Action | Keyboard and mouse | Standard controller |
| :--- | :--- | :--- |
| Boat throttle and reverse / helm | W / S / A / D | RT / LT / left stick |
| Slow the boat | Space | A |
| Swim / faster strokes | WASD / hold Shift | Left stick / A |
| Helicopter forward and back / turn | W / S / A / D | RT / LT / left stick |
| Helicopter climb / descend / hover | Hold Space / C / Shift | A / B / click left stick |
| Gantry crane: move / raise or lower the hook | WASD / hold Q with W or S | Left stick / X with forward or back |
| Gantry crane: take the console, attach or release / leave | E / Space | Y / B |
| Traffic stop: pay the fine / refuse | E / Q | Y / X |
| Help up a downed partner | Hold E for three seconds | Hold Y |

</details>

**Touch screens** get on-screen controls for driving, **USE**, **DODGE**, **COVER** and **SIGNAL**, along with fire, weapon, reload and the arsenal browser. An aim pad handles firearms, and **RISE**, **DESCEND** and **HOVER** appear in a helicopter. Keyboard actions can be remapped in **Settings**, and the **Controls** screen on the title menu lists everything.

## Settings and accessibility

| Setting | Options |
| :--- | :--- |
| **Controls** | Keyboard remapping and steering sensitivity. |
| **Audio** | Master volume, radio volume, station, and radio on or off. |
| **Graphics** | High, with shadows and reflections, or a lighter performance mode. |
| **Subtitles** | Caption size. |
| **Comfort** | Reduced motion, reduced flashes and blood intensity (Full, Reduced or Off). |
| **City Weather** | Hold a season, or pick the weather. |

Reduced motion removes rain streaks, grain, camera shake, weapon recoil and airborne impact effects. Reduced flashes steadies flashing lights and suppresses muzzle flashes and lightning. Neither setting changes driving conditions or gameplay. Blood settings apply immediately, even while paused. **Pause → Performance** takes local frame-time measurements when you start them; nothing is stored or sent.

**If the city won't start,** check that WebGL 2 and hardware acceleration are on, then reload. Choose the performance graphics mode for a lighter render. If the graphics context is lost, reload and continue from your autosave. When graphics can't start at all, [open your saved games without WebGL](https://dovvnloading.github.io/grand-theft-voxel/?saves=1) to export or manage them.

## Run it yourself

You need **Node.js 22 or newer**, npm and a **WebGL 2 browser**. Production packaging also needs `tar`.

```sh
git clone https://github.com/dovvnloading/grand-theft-voxel.git
cd grand-theft-voxel
npm ci
npm run dev
```

Open the address Vite prints. The dev server listens on all network interfaces, so other devices on your network can reach it too.

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Start the Vite dev server with hot reload. |
| `npm run typecheck` | Type-check the project. This is the check pull requests run. |
| `npm test` | Run the Node test suites in `tests/`: simulation, input, world, audio and saves. |
| `npm run build` | Type-check, build the game into `dist/` and package its corresponding source. |
| `npm run preview` | Serve the production build locally. |
| `npm run vehicles:qa` | Drive, board, crash and place every vehicle model, then soak seeded city simulations. Add `-- --json <path>` for a report. |
| `npm run vehicles:sheet` | Re-render the offline geometry sheet of all 30 body families. |
| `npm run vehicles:render-qa` | Render the fleet in Chromium, check the frames and save them for human review. Needs Playwright Chromium. |
| `npm run city:review -- --output <dir>` | Render deterministic city geometry views without WebGL. It does not check shaders or gameplay. |
| `npm run arsenal:qa` | Run the Chromium acceptance pass for arsenal controls and production city views. Needs Playwright Chromium. |
| `npm run combat:showcase` | Build the standalone combat visual bench at `artifacts/combat-showcase.html`. |
| `npm run combat:qa` | Build the bench and run the Chromium combat presentation checks. |
| `npm run radio:master` | Rebuild the radio masters from originals in `artifacts/audio/raw`. Needs FFmpeg and ffprobe. |

The simulation, vehicle, browser and audio reviews are on-demand tools. Run the ones a change actually calls for.

<details>
<summary><strong>Links into the game, and development-only tools</strong></summary>

These query parameters work on the hosted game and on a local server:

| Add to the URL | Opens |
| :--- | :--- |
| `?saves=1` | The Save / Load screen, without starting the renderer, audio or simulation. |
| `?atlas=1` | The visitor atlas of public places, without loading a campaign. |
| `?chapter=people-like-us` | *People Like Us* from Mercer, in its own chapter save. |
| `?chapter=m11` | *Retaliation Rate* (M11), in its own chapter save. |
| `?chapter=palace-boardwalk` | The Palace Boardwalk seaside visit, in its own save. |

The dev server also serves tools that are left out of the production build:

| Path | Tool |
| :--- | :--- |
| `/tools/vehicle-showroom.html` | Inspect every vehicle model, its spawn pools and its specifications. |
| `/tools/city-review.html` | Compare repeatable district views through the production renderer in clear, rain, fog and snow. [Notes](docs/30-city-beauty-pass.md) |
| `/scripts/combat-showcase/` | Replay ten seeded firearm, reload and impact scenes with pause and frame stepping. [Notes](scripts/combat-showcase/README.md) |

None of these tools reads or writes player saves.

</details>

## Inside the repository

The game is **TypeScript**, rendered with **Three.js** and built with **Vite**. It needs no game engine and no server. Saves live in browser storage. The simulation in `game/core/` is plain TypeScript that runs without a renderer, so the Node test suites drive it directly.

| Path | What lives there |
| :--- | :--- |
| [`index.html`](index.html) · [`game/entry.ts`](game/entry.ts) | The page shell and the entry router for the game, `?saves=1` and `?atlas=1`. |
| [`game/main.ts`](game/main.ts) | Startup, the game loop, and the wiring between simulation, renderer, audio and interface. |
| [`game/core/`](game/core) | The simulation: driving, traffic, police, combat, actors, story state, encounters, long events and saves. |
| [`game/render/`](game/render) | The voxel renderer: streets, buildings, the county and regions, vehicles, weapons, interiors and weather. |
| [`game/regions/`](game/regions) | Northbank, Upper Bellwether, Saltmere and Charter City, Acts V and VI, and the finales. |
| [`game/long-events/`](game/long-events) | The long-event catalog, scripts and voice manifest. |
| [`game/`](game) | Content and interface modules (campaign, activities, venues, stores, vehicles, radio, atlas and menus), plus dialogue scripts and cue timings in JSON. |
| [`public/`](public) | Shipped audio, radio, interface art and other static assets. |
| [`tests/`](tests) | 92 Node test suites. |
| [`scripts/`](scripts) | Source packaging, QA harnesses, showcase capture and audio mastering. |
| [`tools/`](tools) | Development-only HTML entry points. |
| [`docs/`](docs) | The design bible, player guides and implementation records. |

**Continuous integration and releases**

- **Pull requests** run a TypeScript check, with a two-minute limit, when they change TypeScript, game JSON, dependencies, the compiler configuration or the workflow itself. Documentation and media changes skip it.
- **Every push to `main`** builds the game and publishes it to GitHub Pages, including the corresponding-source archive linked from the title screen.
- **Manual reviews** run from [Actions](https://github.com/dovvnloading/grand-theft-voxel/actions). *Manual game QA* runs one suite at a time: simulation, vehicle audit, vehicle rendering, combat, arsenal, street memory or sidewalk flow. *Sidewalk voice review* records the street mix in all six districts or checks the published sidewalk audio.

**Audio pipeline.** Recorded performances are mastered locally with the `scripts/master-*` scripts, and `npm run radio:master` rebuilds the radio. Web Audio synthesis provides the music bed and fills in for any recording that is still loading. [Audio and asset provenance](docs/13-audio-and-asset-provenance.md) · [Voice cast](docs/23-character-voice-cast.md)

> The project started life as *LOW WATER*. That name still appears in the package metadata, save keys, the source archive (`low-water-source.tar.gz`) and older documents.

## Documentation

<details open>
<summary><strong>Player guides</strong></summary>

- **Getting around:** [Street atlas](docs/interactive-atlas.md) · [Baylink](docs/51-baylink-circle.md) · [Living Waterfront](docs/living-waterfront.md) · [Pager network](docs/pager-network.md) · [Ride Together](docs/ride-together.md) · [Save / Load](docs/campaign-archive.md)
- **Cars:** [Bell Auto workshop](docs/workshop.md) · [Classifieds](docs/classifieds.md) · [Vehicle roster](docs/vehicle-roster.md) · [Vehicle systems](docs/38-vehicle-overhaul.md) · [Damage and wear](docs/50-vehicle-damage-and-wear.md) · [Local fleets](docs/40-regional-vehicles.md)
- **Combat:** [Arsenal](docs/27-arsenal-expansion.md) · [Weapon overhaul](docs/45-weapon-overhaul.md) · [Tactical cover](docs/52-tactical-cover.md) · [Brass & Iron](docs/42-brass-and-iron.md) · [Combat and impacts](docs/26-combat-and-impact-system.md)
- **The law:** [Police descriptions](docs/police-identification.md) · [Police search](docs/police-hunt.md) · [OPEN FILE investigations](docs/open-file.md) · [Roadblocks](docs/police-containment.md) · [Traffic law](docs/traffic-law-enforcement.md)
- **Work and play:** [Businesses](docs/41-owned-businesses.md) · [Street racing](docs/street-racing.md) · [Deadweight](docs/50-industrial-deadweight.md) · [Lottery and Saltwind Cay](docs/49-state-lottery-and-saltwind-cay.md) · [Eight-ball](docs/53-the-back-room.md) · [Palace Boardwalk](docs/palace-boardwalk.md)
- **Stories:** [Night Work](docs/35-night-work.md) · [Ambitions · spoilers](docs/54-ambitions.md) · [Rare encounters](docs/rare-encounters.md) · [Long events](docs/long-events/README.md)
- **Crime:** [City crime and crews](docs/40-city-crime-and-gangs.md) · [Underworld Rivals](docs/underworld-rivals.md) · [Hold-ups](docs/47-interior-quality-and-holdups.md) · [NO SCRIPT](docs/no-script.md) · [The Late Drop](docs/51-armored-cash-and-the-late-drop.md)
- **Places:** [Open doors](docs/41-open-doors-plan.md) · [Restaurants](docs/48-restaurants-and-body-condition.md) · [Clothing](docs/44-clothing-retail.md)

</details>

<details>
<summary><strong>The living city</strong></summary>

[Traffic drivers](docs/traffic-drivers.md) · [Reactive streets](docs/reactive-streets.md) · [Emergency response](docs/emergency-response.md) · [The City Has Problems](docs/53-the-city-has-problems.md) · [Animals](docs/animal-ecosystem.md) · [Severe weather](docs/severe-weather.md) · [Reactive lighting](docs/reactive-lighting.md) · [Lived-in Streets](docs/39-lived-in-streets.md) · [Street surfaces](docs/46-street-surface-craft.md) · [Regional detail](docs/regional-environment-detail.md) · [Sidewalk dialogue](docs/32-pedestrian-dialogue.md)

</details>

<details>
<summary><strong>Story and design</strong> (full spoilers)</summary>

- **The vision:** [Creative direction](docs/01-creative-vision.md) · [Story bible](docs/02-story-bible.md) · [Characters](docs/03-characters.md) · [World and factions](docs/04-world-and-factions.md) · [Cinematic treatment](docs/09-cinematic-campaign-treatment.md)
- **The design:** [Campaign and missions](docs/05-campaign-and-missions.md) · [Gameplay systems](docs/06-gameplay-systems.md) · [Art, audio and cinematics](docs/07-art-audio-cinematics.md) · [Side stories](docs/10-rivalries-and-side-stories.md) · [Progression and narrative state](docs/11-progression-and-narrative-state.md)
- **The campaign as built:** [Act I](docs/16-act-i-campaign.md) · [Friday List and Cover Charge](docs/friday-list-and-cover-charge.md) · [People Like Us](docs/37-people-like-us.md) · [High Water](docs/high-water-m12-m16.md) · [Regional campaign](docs/regional-campaign-map.md) · [Act V](docs/act-v-m26-m30.md) · [Act VI](docs/act-vi-m31-m35.md) · [Finales and epilogues](docs/m36-finales-and-epilogues.md)

</details>

<details>
<summary><strong>Production</strong></summary>

[Production roadmap](docs/08-production-roadmap.md) · [Campaign completion roadmap](docs/campaign-completion-roadmap.md) · [Game completion plan](docs/game-completion-plan.md) · [Engine architecture](docs/14-engine-architecture.md) · [Interface art](docs/interface-art.md) · [Audio and asset provenance](docs/13-audio-and-asset-provenance.md) · [Character voice cast](docs/23-character-voice-cast.md)

</details>

Design documents and implementation records describe the game as it stood when they were written, and a few planning headers predate the systems that later shipped. The game on `main` is the reference.

## Project status

**The whole campaign is in the game.** `main` runs from *The Wrong Car* through M35, all three finales and their December epilogues, surrounded by everything above. What separates it from a 1.0 is mostly proof, stability and finish:

- **A start-to-credits run.** Acts V and VI and the finales have been rehearsed separately; one continuous playthrough from a new game to the credits is still to come.
- **Side-story arcs.** The design names eight three-job arcs (S01–S24). Only *Names on the Wall* is in the game so far, as Act V's optional memorial chain.
- **Voice coverage.** Some middle-act scenes (M17–M20, M22, M24 and M25) play as captions and notices without recorded dialogue.
- **Live acceptance.** Several recent systems have passed code and simulation review but still need a visual, audio-mix and controller pass in the running game.
- **Defects.** Known bugs are tracked by priority in [Issues](https://github.com/dovvnloading/grand-theft-voxel/issues).

The [game completion plan](docs/game-completion-plan.md) sets out the remaining work as a proposal. None of it is committed scope until the owner decides.

Found a broken route, a bad checkpoint or a moment worth improving? **[Open an issue](https://github.com/dovvnloading/grand-theft-voxel/issues)** with what happened, how to reproduce it, your browser, and a screenshot if it helps.

## License and credits

- **Software:** [AGPL-3.0-only](LICENSE). Every production build ships its corresponding source, linked from the title screen.
- **Music and radio:** tracks and station IDs were produced in Suno Studio and mastered for the game. Credits and rights are in [`public/radio/README.txt`](public/radio/README.txt).
- **Voices:** dialogue, announcements and broadcasts were performed with ElevenLabs from original scripts. [Voice cast and provenance](docs/23-character-voice-cast.md)
- **Showcase:** the cover is promotional artwork made with an image generator. The clips and stills are real gameplay replays. [Showcase credits](docs/13-audio-and-asset-provenance.md#readme-showcase)

---

<div align="center">

**The phone is ringing.**

### [Start your shift ↗](https://dovvnloading.github.io/grand-theft-voxel/)

</div>
