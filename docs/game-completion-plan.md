# Rising Tides: Syndicate — fifteen elements between this build and a finished game

**Completion plan · December 5, 2026 · Proposal awaiting owner decisions · Light campaign spoilers**

Claude drafted this plan at the owner's request from `main` at `6057e27`, the build published to GitHub Pages that day. It is a proposal. Nothing in it is approved scope until the owner rules on the decisions listed at the end. Counts and issue numbers describe that commit and will drift.

## Where the game stands

`main` carries the whole campaign: the prologue through M35, three finales and their December epilogues. Around the story sit businesses, racing, heists, the lottery, rail, boats, helicopters, the pager network, a pool hall and more.

What separates this build from a finished game is mostly proof, stability and finish. The one real content gap is the set of side-story arcs.

"Finished" here means the alpha, beta and release-candidate gates in the [production roadmap](08-production-roadmap.md), applied to the game as it now exists. The [campaign completion roadmap](campaign-completion-roadmap.md) remains the reference for the story spine.

| Phase | Elements |
| --- | --- |
| 1 · Prove the spine | 1 Start-to-credits sign-off · 2 P1 defects · 3 Side stories · 4 Voice coverage |
| 2 · Make it hold | 5 P2 backlog · 6 Saves · 7 Frame rate and recovery · 8 Loading |
| 3 · Make it welcoming | 9 Onboarding · 10 Economy · 11 Assists and accessibility · 12 Feel |
| 4 · Finish and ship | 13 Sound · 14 Identity · 15 Content lock and 1.0 |

The order is a recommendation. Elements 3 and 14 start with an owner decision, so they can be ruled on at any time.

## Phase 1 · Prove the spine

### 1 · Start-to-credits sign-off

- **Open.** The campaign roadmap still lists one continuous fresh run to South Ferry, then each ending and December epilogue, as release evidence. Its recorded fresh run reaches M23. Acts V and VI and the finales were rehearsed separately.
- **Plan.** Carry a New Game to M35 by ordinary Continue. Play all three finales and epilogues from that one ferry save. Then resume the returning saves the campaign roadmap names. Fix what the run exposes before other work.
- **Approval.** This is the only element that needs the running game. Under `AGENTS.md` it waits for the owner's explicit instruction and approval.
- **Done when.** Credits are reached three ways from one ferry save, and the ending marks survive a replay and the free-roam copy.

### 2 · The eleven P1 defects

- **Open.** 91 issues are open and none has closed. Eleven are P1:
  - Mission and activity state: [#65](https://github.com/dovvnloading/grand-theft-voxel/issues/65), [#66](https://github.com/dovvnloading/grand-theft-voxel/issues/66), [#79](https://github.com/dovvnloading/grand-theft-voxel/issues/79), [#63](https://github.com/dovvnloading/grand-theft-voxel/issues/63), [#64](https://github.com/dovvnloading/grand-theft-voxel/issues/64), [#80](https://github.com/dovvnloading/grand-theft-voxel/issues/80).
  - Arsenal handoff: [#46](https://github.com/dovvnloading/grand-theft-voxel/issues/46).
  - Input ownership: [#47](https://github.com/dovvnloading/grand-theft-voxel/issues/47).
  - Pursuit cooldown: [#48](https://github.com/dovvnloading/grand-theft-voxel/issues/48).
  - The inactive lead's vehicle: [#56](https://github.com/dovvnloading/grand-theft-voxel/issues/56).
  - Dropped mission receipts: [#95](https://github.com/dovvnloading/grand-theft-voxel/issues/95).
- **Known state.** A local triage records #65, #66 and #79 as fixed but uncommitted in a worktree. It also notes that #48 and #56 may already be resolved on `main`.
- **Plan.** Land the uncommitted batch. Re-check #48 and #56 against current `main` and close them if resolved. Then fix the arsenal handoff, input ownership, the three eligibility checks (#63, #64, #80) and the dropped receipts.
- **Done when.** No P1 is open.

### 3 · Side stories: build, credit or cut

- **Open.** The [side-story scripts](10-rivalries-and-side-stories.md) and the [mission ledger](05-campaign-and-missions.md) promise eight three-job arcs, S01–S24, with campaign payoffs. In the game code only *Names on the Wall* is present, as Act V's optional memorial chain. The storm-night medic in M34 is earned through in-campaign preparation work, not through a separate Night Shift arc. The taxi business has a job called *Meter Running*, which shares only its name with S01.
- **Plan.** Decide arc by arc:
  - Build it.
  - Credit an existing activity, but only when the player, outcome and saved consequence match. This is the campaign roadmap's rule.
  - Cut it and correct documents 05, 10 and 11 so the bible matches the game.
- **Context.** The production roadmap's scope tiers rank side arcs first to compress. No ending depends on one.
- **Done when.** Every arc is playable or struck from the bible.

### 4 · Voice coverage for the middle acts

- **Open.** Recorded dialogue sets are wired for M06–M16, the M21 depot scene, the M23 testimony, and M26 through the epilogues. No recorded set was found for M17–M20, M22, M24 or M25, which appear to play as notices and captions. M02–M05 were not checked.
- **Plan.** Compare the approved scripts with the takes already on disk. List the scenes that are text-only. Bring that list to the owner.
- **Limits.** Nothing is recorded without the owner's direction. This plan assumes no quantity of new dialogue.
- **Done when.** Each story scene is voiced or deliberately text, by the owner's call.

## Phase 2 · Make it hold

### 5 · The P2 backlog, by root cause

- **Open.** 80 P2 issues are open. Four shared causes cover about 24 of them:
  - Reach and line-of-sight checks that ignore parked vehicles and altitude.
  - Rendering from raw simulation poses instead of interpolated ones.
  - Load failures treated as permanent for the session.
  - Teleports and spawns that skip safe placement.
- **Plan.** Fix each shared cause once. Then take traffic AI, county streaming and the remaining single issues. Three issues need an owner ruling first; they are listed under the decisions.
- **Done when.** Every issue is closed or explicitly deferred past 1.0.

### 6 · Save durability and portability

- **Open.** Progress lives in one browser profile at one address. No save export or import was found. Thirteen per-system save readers sit at version 1. Ordinary rewards can exceed the checkpoint cash limit ([#74](https://github.com/dovvnloading/grand-theft-voxel/issues/74)), and checkpoint serialization is synchronous ([#76](https://github.com/dovvnloading/grand-theft-voxel/issues/76)).
- **Plan.** Add save-file export and import from the pause menu. Write down the migration rule for version 1 saves so later patches cannot strand them. Fix #74 and #76.
- **Done when.** A save moves to another browser through a file and resumes on the same objective.

### 7 · Frame rate, memory and graphics recovery

- **Open.**
  - Eight rendering and CPU cost issues, including county scenery built synchronously on first entry ([#107](https://github.com/dovvnloading/grand-theft-voxel/issues/107)).
  - Pursuit route-search hitches ([#61](https://github.com/dovvnloading/grand-theft-voxel/issues/61)).
  - A restored WebGL context that leaves the player on the fatal error overlay ([#115](https://github.com/dovvnloading/grand-theft-voxel/issues/115)).
  - The production roadmap never fixed reference hardware or a frame target.
- **Plan.** The owner picks the reference machines and a frame-time and memory budget. Fix context recovery first, because the player cannot get out of it. Take the rest by measured cost, using the game's existing performance capture.
- **Done when.** The budget holds on the reference machines in rain, at night, during a pursuit.

### 8 · Loading and download budget

- **Open.** `public/` holds 1,233 files and about 233 MB. Fifteen menu images account for 22 MB. Cold start launches broad parallel fetch and decode work with no shared budget ([#121](https://github.com/dovvnloading/grand-theft-voxel/issues/121)). How much a new player downloads before the title screen has not been measured.
- **Plan.** Measure that first. Split assets into title, first-mission and streamed tiers. Recompress the interface art. Queue audio decoding.
- **Done when.** Time-to-title and first-mission transfer meet numbers the owner sets.

## Phase 3 · Make it welcoming

### 9 · Onboarding and system discovery

- **Open.** The opening teaches driving, the payphone and a handoff. The systems added since each have their own design document. This review found no single schedule for when a new player first meets each one or how it is taught.
- **Plan.** Build one table of every system: when it unlocks, where the player first meets it, and how it is taught (prompt, pager or handbook page). Fill the gaps. Spread the first contacts across Acts I and II.
- **Done when.** Every system has a first-contact moment and a handbook page.

### 10 · Economy and reward balance

- **Open.** Money now comes from contracts, Night Work, businesses, races, heists, armored trucks, the lottery, resale and county work. Issue #74 shows ordinary rewards exceeding the checkpoint's cash limit, a sign that the economy has outgrown its original bounds.
- **Plan.** Keep one ledger of every source and sink. The owner sets the intended money curve per act. Tune the outliers. Keep the zero-cash route to every ending.
- **Done when.** No single activity dominates, and prices still matter late in the campaign.

### 11 · Difficulty, assists and accessibility

- **Open.** No difficulty or assist option was found in the code. The production roadmap's exit criteria ask for tested steering and aim assist, and its test matrix says difficulty must not lock an ending. Remapping, subtitle size and reduced motion exist. Their coverage of systems added since Act I is unchecked.
- **Plan.** Choose the model. Claude's lean is assists, not difficulty tiers. Then extend remapping, captions, colour-independent markers and touch controls to everything added since Act I.
- **Done when.** Every action is remappable, every voiced line is captioned, and every ending is reachable at any setting.

### 12 · Driving, movement and camera feel

- **Open.** Four open issues are tuning calls, not defects:
  - On-foot acceleration ([#54](https://github.com/dovvnloading/grand-theft-voxel/issues/54)).
  - Braking and handbrake bite ([#55](https://github.com/dovvnloading/grand-theft-voxel/issues/55)).
  - Camera follow on abrupt turns ([#60](https://github.com/dovvnloading/grand-theft-voxel/issues/60)).
  - Wet roads that do not change grip ([#58](https://github.com/dovvnloading/grand-theft-voxel/issues/58)). Re-check this one, because `main` has since had a wet-road driving pass.
- **Context.** The production roadmap lists "driving feels like sliding cubes" as its first risk.
- **Plan.** The owner sets the target feel per vehicle class. Lock the values. Stop changing handling after that.
- **Done when.** The owner signs off the handling.

## Phase 4 · Finish and ship

### 13 · Final sound pass

- **Open.** A source audit of `main` at `60b0ce4` lists synthesized stand-ins still in play, including police dispatch tones, the engine fallback and cabin rumble. It also lists cues that are not yet wired, such as M04's flood siren. That audit is a sound replacement catalog drafted locally; it is not yet in the repository.
- **Plan.** Follow the audio rules in `AGENTS.md`: audition existing clips first, replace only what fails, and generate only what the owner's instructions cover. Then make one mix pass across voice, engine, street and radio.
- **Done when.** No synthesized stand-in plays in ordinary play.

### 14 · Identity and front door

- **Open.**
  - Three names are live: `low-water` in `package.json`, *Rising Tides: Syndicate* in the game and README, and `grand-theft-voxel` in the repository and public URL.
  - The production roadmap leaves title clearance open and lists franchise confusion as a risk.
  - The README says the story runs through *Everybody Eats*, with later chapters in development.
  - `package.json` describes a "Prologue and Act I campaign build" at version 0.6.0.
- **Plan.** The owner settles the name and URL. Rewrite the README and package metadata to describe the live game. Check the credits against the [provenance record](13-audio-and-asset-provenance.md). Confirm the title screen carries a content advisory.
- **Done when.** One name appears everywhere, and the README describes the game that is live.

### 15 · Content lock and 1.0

- **Open.** New systems were still landing in the week this plan was written: the pool hall, the classifieds and the pager network. In-flight work also sits on unmerged branches.
- **Plan.** Close the feature list. Land or retire each in-flight branch. Finish the rights log. Decide localization and touch support for launch. Tag 1.0.0 when elements 1–14 are closed.
- **Done when.** `main` is the only line of work and the owner signs the release.

## Decisions for the owner

- **Side arcs.** Build, credit or cut, arc by arc (element 3).
- **Name and URL.** One name for the game, the package and the address (element 14).
- **Reference hardware and budgets.** Machines, frame target and load target (elements 7 and 8).
- **Assists or difficulty tiers** (element 11).
- **Launch scope.** Localization and touch support (element 15). Claude's lean is English only at 1.0.
- **Voice gaps.** Which text-only scenes, if any, get a performance (element 4).
- **Handling targets.** The feel to tune toward (element 12).
- **Three open issue rulings** (element 5):
  - Whether Continue restores health exactly or keeps the recovery floor ([#93](https://github.com/dovvnloading/grand-theft-voxel/issues/93)).
  - Whether boarding an aircraft is blocked during an activity ([#65](https://github.com/dovvnloading/grand-theft-voxel/issues/65)).
  - Whether street weapons stop reloading automatically while idle ([#50](https://github.com/dovvnloading/grand-theft-voxel/issues/50)).

## What this plan rests on

- **Sources.** The game source and design documents on `main` at `6057e27`, and the open issue list on December 5, 2026.
- **Not run.** Nothing was run or played for this plan. The feel and onboarding elements rest on the issue and document record, not on a play session.
- **Not measured.** How much of the 233 MB loads before the title screen.
- **Not checked.** Voice coverage for M02–M05.
- **Working rules.** This plan adds no tests or checks. Playtests stay opt-in under `AGENTS.md`, and only element 1 needs the running game.
