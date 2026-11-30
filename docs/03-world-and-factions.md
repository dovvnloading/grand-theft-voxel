# 03 — Port Mercy: world, factions and lore

Proposed canon v0.1. Fictional northeast/mid-Atlantic American industrial harbor in 1998, not a reproduction of a real city. The map should be dense, drivable and recognizable from the overhead silhouette.

## 1. City DNA

Port Mercy was built around a deep inner harbor and an estuary. Rail and shipyards made it wealthy; deindustrialization, redlining and speculative property deals divided it. A ceremonial city center sells a story of renewal while the old port still works around the clock. Blackwater Night made the inequality visible. The 1998 Mercy Line concession threatens to formalize it.

This is a real-feeling city first, playground second: people commute, wait for buses, go to work, leave clubs, deliver goods, drink, protest and go home. It is not uniformly miserable; Friday night on Static Row can feel like the best place on earth. The player must understand why people stay.

## 2. Geography and circulation

Three boroughs connected by bridges, a tunnel and industrial roads. North-up orientation is canon for UI and map authoring; geographic relationships below are relative design, not an actual scale map.

    NORTH / INLAND
      CROWN HILL —— CIVIC SQUARE —— GLASS QUAY
         |             |                |
      WARD SIX —— OLD MERCY —— STATIC ROW
         |             |                |
      BLACKWATER —— CHAIN DOCKS —— SALT YARD
    SOUTH / ESTUARY

- Lowwater borough: Ward Six (west), Old Mercy (center), Static Row (east). Starter district cluster, dense local streets and mixed-use blocks.
- Crown borough: Crown Hill, Civic Square, Glass Quay. Opens after M12. Wide avenues, wealthy housing, legal and administrative sites.
- Breakwater borough: Blackwater, Chain Docks, Salt Yard. Opens for unrestricted free roam after M24; M07–12 provide authored dock access for jobs, with clear ferry/road transitions and return routes.
- Old Mercy–Civic Square avenue is the principal north/south route; the Jubilee procession uses it in Act VI.
- Glass Quay–Salt Yard tunnel and Ward Six–Blackwater viaduct provide alternative cross-borough paths; unlock at their appropriate story gates, never via invisible walls. A flood-damaged causeway is reopened for M25.
- Streets have multiple loops, readable dead ends, car parks and alleys. A district must have at least two viable exit paths once fully unlocked. Aim for 45–75 seconds across one district at normal speed and 3–5 minutes end-to-end; validate scale with prototype. Road gates are narrative roadworks/checkpoints with explicit map indicators, not arbitrary permission popups.

## 3. District brief

| ID / district | Visual identity & landmark | Social / faction pressure | Mission and exploration purpose |
| --- | --- | --- | --- |
| D1 Ward Six | Silt-stained brick, empty foundations, half-finished memorial, levee shadows | Vera's neighbors; absentee landlords; Chain remnants | M18 memory drive, M24 evacuation choice, side stories; narrow lanes and damaged road grid |
| D2 Old Mercy | Corner groceries, rail arches, Lantern diner, Della's garage | Mixed petty crews, Marrow collections, ordinary residents | Starter missions, shops, garage, vehicle variety, multi-exit intersections |
| D3 Static Row | Neon marquees, record store, club queues, rooftop water tanks | Saints nightlife, artists, predatory venue landlords | M05 radio, M15 live event, M22 venue rescue; night traffic and narrow side streets |
| D4 Crown Hill | Mansions, terraces, stone retaining walls, private clubs | Voss associates, private patrols, affluent residents | M14 hotel work, M27 gala; hills and long sweeping curves |
| D5 Civic Square | City Hall, archive, courthouse, TV screens, Jubilee scaffolding | Stroud administration, ordinary police, Civic Shield | M17 archive, M23 public record, M35–36; plazas, civic avenues |
| D6 Glass Quay | Corporate glass, pristine waterfront, imported cars, media towers | Meridian finance, Marrow brokers | M13 reception route, M28 ledger, M29 concession; wide roads and security chokepoints |
| D7 Blackwater | Huge barrier, pump buildings, service roads, memorial plaques | Public works, displaced residents, Civic Shield pressure | M25 engineer, M33 return to barrier; industrial scale and open driving |
| D8 Chain Docks | Container stacks, rail, cranes, loading sheds, shift gates | Mags' criminal Chain, independent union members | M07–12 job access, M26 coalition, cargo and heavy vehicles |
| D9 Salt Yard | Scrap heaps, mortuary annex, abandoned amusement pier, freight terminal | Marrow Outfit, small independent operators | M30 tow depot, M31 obligations, M36 exit; off-road handling and broad spaces |

Each district ships with a recognizable main route, one hub, a payphone, a service/business, a safe local spawn, at least one side story location, multiple vehicle archetypes, a distinct radio ambience, and district-specific events. Avoid homogeneous block grids. Interior spaces: short handcrafted roof-cutaway rooms for diner, garage, radio, clubs, archive, hotel, office and depot; do not promise full enterability.

## 4. Faction dossiers

### F1 — The Chain

**Mark:** broken link in ochre on industrial navy. **Leader:** Mags Bell. **Base:** old dock club and loading sheds. **Membership:** a criminal clique rooted in a few former union officers, not the legitimate union as a whole. **Front:** salvage, contracting and security. **Gameplay identity:** heavy vehicles, escorts, territory events, industrial driving.

They present themselves as the only protection workers have. Some provide real help, others use union history to justify exploitation. Their rival Marrow wants control of contracts and freight; the Saints want cheaper venue supply and independence. Meridian offers to protect pensions if Mags cooperates; the lie splits his crew. Flint uses the Chain as both enemy and occasional source.

Rae enters as an outsider, earns access, then chooses whether to work with Mags after M21. Faction support can provide a marked heavy vehicle, an allied escort or an alternate mission starting location; none requires real-world procedural crime. Legitimate workers remain available via Len even if the faction turns hostile.

### F2 — Saints of Static

**Mark:** magenta broken waveform in black. **Face:** Juno Pike; Opal Baines manages venues. **Base:** pirate radio studio and club network. **Front:** events, record distribution, nightlife. **Gameplay identity:** nimble cars, timed deliveries, venue defense, radio-driven events.

The Saints mix promoters, DJs, criminal associates and community organizers. Some exploit the nightlife they claim to protect. Juno's idealism and the club owners' pragmatism collide as Civic Shield raids and Meridian property pressure grow. They clash with Marrow debt collectors and distrust Chain muscle. Their influence is communication and access, not a magical citywide surveillance network.

High trust yields an operational relocated studio and extra support on M35; low trust yields the independent broadcast fallback in M34. Side stories include unpaid performers, adult vice, neighborhood parties and artistic compromise.

### F3 — Marrow Outfit

**Mark:** ivory keyhole on burgundy. **Leader:** Celia Rook; Cal Mercer commands field crews until M30. **Base:** mortuary office, salvage yard and private lounge. **Front:** funeral services, auto salvage, private hospitality. **Gameplay identity:** expensive cars, professional rivals, controlled entrances, personal debts.

Marrow is old criminal money learning to speak corporate. Celia wants to outlast every administration. Cal wants his own influence. Meridian offers new contracts conditional on stability. The Chain resents encroachment; Saints despise Marrow's venue debts. Marrow is not defined by nationality, religion or ethnic stereotype.

Rae can take lucrative Marrow work without committing to Celia's worldview. After M12 she knows Celia's protection is conditional. M30 determines the composition of the remaining crews. Cal's death or exile removes him from their active roster.

### F4 — Civic Shield

**Mark:** silver chevron on charcoal; distinct from regular city police. **Leader:** Elias Flint. **Base:** Civic Square offices and Blackwater compound. **Front:** fictional public-private public safety program. **Gameplay identity:** escalated pursuit, authored checkpoints, armored response, institutional pressure.

Shield is a coalition of officers and private contractors operating under city authorization. Some are loyal to Flint personally; some believe they are enforcing law; ordinary police are a separate gameplay faction. Civic Shield does not possess perfect knowledge. Scripted story lockdowns are telegraphed; sandbox enforcement follows the same visible perception rules as other AI.

Shield opposes all organizations that become inconvenient, including supposed allies. No permanent friendship meter; it has story-stage hostility and a local alert state. Exposure ends Flint's immediate command but not every police system.

### F5 — Meridian Trust

**Mark:** three gold horizontal lines across a pale square. **Leader:** Silas Voss, mayor Stroud as political partner. **Base:** Glass Quay offices and Crown Hill venues. **Front:** finance, real estate, infrastructure concessions. **Gameplay identity:** access, negotiation, protected corporate spaces, financial stakes.

Meridian owns claims, partnerships and influence, not the entire city. Its clerks, engineers and service staff are not inherently criminals. Its power is the ability to make harmful decisions look ordinary. In 1992 its incentives aligned with Stroud's disastrous priority order; in 1998 it needs the concession to finalize. It courts Marrow, deceives Mags and funds Shield. It is antagonistic to independent voices. It has no open street turf army; security is outsourced and context-driven.

### F6 — Independent Port Mercy

Not a gang. Vera's community network, Della's garage, Len's legitimate dock workers, small businesses, ordinary residents, and independent press. No single leader. Gameplay: services, aid, information, civilian street stories. Community trust is a separate state and cannot be bought wholesale. Do not assign civilians automatic combat allegiance. They may refuse work, change schedules or seek safety.

## 5. Relationship and territory rules

| Pair | Act I–II | Act III–IV | Act V–VI |
| --- | --- | --- | --- |
| Chain / Marrow | Competition over freight | Overt fracture after M12 | Conditional truce or hostility |
| Chain / Saints | Uneasy commerce | Pressure from Shield | M26 brokered support or neutrality |
| Marrow / Saints | Debt and venue dispute | Increased protection demands | Celia may send opposing crew |
| Meridian / Marrow | Quiet patronage | Conditional access | Concession leverage |
| Meridian / Chain | Promises of labor protection | Betrayal exposed | No durable trust |
| Shield / all street groups | Selective enforcement | Targeted crackdown | Jubilee lockdown |
| Community / criminals | Mixed, individual responses | Displacement and fear | Branch-specific help or distance |

District territory is bounded and authored, not a conquest minigame that paints the whole city one color. Each district has influence weights for F1–F3 plus Shield pressure and civil activity. Milestones change weights; optional district challenges move them within a limited band. Use controlled spawn tables, shop prices within caps, graffiti/signage, radio lines and event availability. A hostile faction does not magically recognize every player car. Civilian safe exits and neutral service remain available. After story gates, no reputation value can block access to the next mandatory mission.

### Initial dominant presence / late-act shift

- Ward Six: community / mixed → Shield pressure, community support according to M24.
- Old Mercy: mixed / Marrow → garage damage and local services recover or remain strained.
- Static Row: Saints → station loss → relocated broadcast or fallback.
- Crown Hill: Meridian → heightened private security → outcome-dependent signage.
- Civic Square: administration → Shield lockdown → final route.
- Glass Quay: Meridian → security cordon during M28–35.
- Blackwater: municipal workers → Shield pressure and memorial gathering.
- Chain Docks: Chain → pension split → M26 coalition state.
- Salt Yard: Marrow → Cal removed, Celia absorbs remaining crews.

## 6. Culture, businesses and daily life

The late 1990s matter mechanically: payphones, pagers, landlines, cassette tapes, CRT monitors, printed maps, cash, local radio and unreliable fax machines. No smartphone HUD fiction, drones, social feeds or GPS turn-by-turn voice. Modern accessibility navigation remains optional and framed as an out-of-world aid. Vehicle radios are analog stations; no licensed songs assumed.

Recurring institutions:
- **The Lantern:** cheap meals, newspaper headlines, community bulletin board. Not a health-potion dispenser only.
- **Knox Motor & Tow:** repairs, storage, vehicle tuning, home. Destroyed M19; temporary service guaranteed.
- **Mercy Transit:** buses and municipal fleet; old bus depot a recurring motif.
- **Bayside Pawn & Loan:** fictional shop with absurd terms, legal tool purchases and gossip.
- **Voss Civic Futures:** aggressive centennial sponsor; billboards promise clean streets.
- **The Jubilee Committee:** ribbon-cuttings, banners, parades and staged optimism.
- **Open Frequency / WPMR:** rival radio voices; one independent, one polished commercial station.

NPC schedules: worker flow morning and afternoon, shoppers midday, bars and nightlife evening, service traffic overnight. Weather and day/night affect lighting, traction modestly and density; no mission depends on an untelegraphed random condition. A stylized population with cohorts and schedules is sufficient; no simulation of every citizen's entire life.

## 7. Environmental narrative and district change

Each district gets at least one before/after visual pair, one authored street story, one recurring civilian face and one clue tied to the main plot. Examples: Ward Six watermarks and memorial list; Crown Hill charity invitations; Civic Square contradictory inquiry headlines; Glass Quay a scale model of the future waterfront; Chain Docks pension notices; Salt Yard a stripped copy of Rae and Cal's old car. Clues enrich understanding but cannot gate mandatory evidence.

Act I: Jubilee signs go up; people complain about detours. Act II: rival tags and closed venues appear. Act III: beautiful downtown lights contrast with Ward Six darkness. Act IV: garage shuttered, station silent, extra patrols, community tents. Act V: coalition graffiti, corporate gala decorations, disputed signs. Act VI: crowded celebrations and contested radio narrative. Epilogue overlays differ by ending; do not silently revert to the Act I city.

## 8. Side stories and activities

Twelve authored street stories, 8–15 minutes each, not procedural fetch filler:
1. Last Shift — worker's final shift, Chain Docks.
2. The Spare Mattress — displaced adult finds housing, Ward Six.
3. A Record Nobody Bought — artist owed money, Static Row.
4. The Honest Meter — cab driver challenges a crooked dispatcher, Old Mercy.
5. The Donation — charity worker discovers hypocrisy, Crown Hill.
6. Complaint Form 17 — citizen navigating bureaucratic obstruction, Civic Square.
7. The Empty Office — laid-off clerk, Glass Quay.
8. High-Water Mark — retired resident's memorial ritual, Blackwater.
9. Spare Parts — salvage worker wants an honest business, Salt Yard.
10. Night Service — bus driver returns to Ward Six after dark.
11. The Other Union — legitimate dock workers resist Mags's faction.
12. A Song for Pauline — Vera's late wife remembered without turning her life into a clue.

Nine district challenges (one curated driving/combat/service challenge per district), 24 races/time trials across multiple road and vehicle classes, six contacts with three optional jobs each (see [campaign](04-campaign.md)). Reusable taxi, tow, delivery, rival pursuit and emergency-response activities use fictional scoring, explicit vehicle handling constraints and bounded consequences. Do not expand into a separate business simulation.

## 9. World building tests

Can a player recognize the borough without the map? Identify a faction car by shape and markings without color alone? Find an alternate escape route without memorizing a minimap? Notice one changed landmark from the last act? Understand why residents stay? If not, improve the district's identity before adding more land.

No real city, gang, police department, landmark or organization is depicted by name. Use fictional in-world brands, license plates and radio callsigns. All map measurements and visual materials require validation and rights clearance during development.
