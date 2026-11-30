# GRAND THEFT VOXEL

## THE PRICE OF MERCY

> Everybody owns a piece of this city. Until somebody comes to collect.

**Project status: pre-production / design baseline v0.1.** No playable build or selected engine exists in this repository yet. All features, dates within the fiction, performance budgets and content quantities below are proposed design targets, not implementation claims.

A single-player, top-down, open-world voxel crime game set in the fictional American port city of Port Mercy in 1998. The immediate, dangerous arcade play of late-1990s overhead crime games meets a character-driven neo-noir story about debt, corruption, revenge and the ownership of a city.

You are Rae Varela, an ex-municipal tow driver released from prison six years after a flood killed her brother and devastated her neighborhood. You return with forty dollars, a prison jacket and a pager that belonged to a dead man. One stolen car opens a trail of evidence leading from street gangs to City Hall. In three weeks, a centennial redevelopment agreement will hand Port Mercy's waterfront to a private monopoly. Everybody wants the evidence. Nobody wants the truth.

### The promise

- **Driving is the language of the game.** Steal a car, feel its weight, carve through traffic, improvise, escape, change your mind. A great chase is as important as a great cutscene.
- **An entire city under glass.** True 3D voxel geometry, predominantly overhead camera, dramatic street lighting, distinctive roofs, breakable street furniture, crowded intersections and local damage. A miniature world with human consequences.
- **The city remembers.** District control, faction trust, local heat, businesses and radio react to authored milestones and bounded player choices. Chaos is fun; consequences are legible, not a morality meter.
- **A rise with a price.** Start as a disposable wheelman; end as the person who can expose, inherit or walk away from the city's criminal machinery.
- **Adult by design.** Profanity, addiction, vice, political corruption, coercion, murder, grief, betrayal, class conflict, sexual references, dark humor. No children's-toy presentation or sanitized gangsters. Violence is stylized, not the sole measure of maturity.
- **Original intellectual property.** New city, cast, organizations, music, vehicles, mission scripts, symbols, art and mechanics presentation. An homage to a genre and camera style, not a remake, licensed adaptation or use of another game's assets. GRAND THEFT VOXEL and THE PRICE OF MERCY are working titles; commercial naming/trademark clearance remains open.

### Experience targets

| Dimension | Proposed target |
| --- | --- |
| Campaign | 6 acts, 36 numbered main missions (including a three-route finale), 1 fixed protagonist |
| Setting | 1998; October 18–November 7, plus ending-specific epilogue |
| World | 3 boroughs, 9 authored districts; approximately 3–5 km² playable target, to be validated by traversal tests |
| Play time | 14–18 hours campaign including travel and story; 25–35 hours curated completion target |
| Optional content | 18 character jobs, 12 authored street stories, 9 district challenges, 24 race/time trials, repeatable systemic jobs |
| Perspective | Fixed north-up overhead camera by default, dynamic zoom; no mandatory first-person or behind-car sequences |
| Platforms | PC first, controller and keyboard/mouse; console evaluation after slice |
| Business model | Premium offline single-player; no mandatory account, live-service grind or monetized power |
| Rating | Intended mature audience; official classification not yet obtained |

### Design library

These documents define the first shared baseline. Spoilers are intentional in the internal design files.

| Document | Purpose |
| --- | --- |
| [Narrative bible](docs/01-narrative-bible.md) | Complete chronology, conspiracy, act-level plot, themes, revelations and endings |
| [Characters and relationships](docs/02-characters.md) | Cast biographies, motivations, secrets, dialogue and relationship arcs |
| [World, factions and lore](docs/03-world-and-factions.md) | City history, geography, nine districts, criminal and institutional organizations, territory |
| [Campaign and mission progression](docs/04-campaign.md) | All 36 missions with playable beats, unlocks, state changes, branch logic and side content |
| [Game design and systems](docs/05-game-design.md) | Controls, driving, combat, AI, police, economy, progression, simulation, UX, save and balance |
| [Art, audio and cinematic direction](docs/06-presentation.md) | Voxel visual language, atmosphere, cinematography, radio and sound, sample scenes |
| [Production and vertical slice](docs/07-production.md) | Architecture options, prototype gates, implementation order, milestones, QA, risks and acceptance criteria |

### What makes this different

The fundamental loop is **answer a call → enter a living district → get a vehicle or job done → survive consequences → spend or invest the proceeds → discover who really benefited**. Missions do not require a score quota to unlock chapters. An optional arcade score system rewards improvisation and clean execution without breaking dramatic stakes. The player earns access through relationships and plot decisions.

Port Mercy is not a giant map with a thin film of content. The same street should feel different at the start and end of the game. The diner you used to visit can become a boarded-up memorial, a protected refuge or an expensive tourist attraction. You should recognize who paid the price.

### Repository

The existing LICENSE is retained. Consult it for repository licensing; third-party assets, music, fonts, trademarks and contributed story/art require their own rights review before distribution. No build instructions are provided until the first reproducible prototype exists. See the [production plan](docs/07-production.md) for the first implementation gates.

**Creative decision rule:** if a feature does not make driving more expressive, the city more alive, or a character's decision more consequential, it must earn its cost before entering scope.
