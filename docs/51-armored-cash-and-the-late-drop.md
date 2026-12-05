# Crown Armored and The Late Drop

Two connected pieces of crime work. Crown Armored cash trucks run collections across Vesper Bay and can be robbed any number of times. Robbing one successfully leads to a single anonymous page, which opens The Late Drop: a one-time job on Vesper Mutual that needs both leads.

Every tuning value below is a choice made for this feature, not a figure the owner set. The values live in `game/armored.ts` and `game/heist.ts`.

## Crown Armored

### On the street

- **Collections.** Trucks run 07:00–20:00, curb to curb between eleven landmark stops. A truck appears 140–260 m from the player, out of sight.
- **When trucks don't appear.** Never during the bank job, while Kian waits at the wheel, during a story job, or while another encounter holds the city.
- **Cooldown.** After any run ends, the next truck waits 150 s.
- **The crew panics.** Attacking the truck hits the panic button: it reports a level-2 crime and flees for Crown's depot.
- **Lockdown.** Stopping the truck triggers lockdown. Either box it in for 2.2 s or beat its chassis below 58. The crew seal themselves in and the loudspeaker taunts the player.
- **Getting away.** The truck escapes if it is still running after 70 s, or once it is out of sight 190 m away.

### Breaking in

The rear doors hold 1400 points, and the factor applies to the raw hit:

| Method | Factor | Rough effort |
| --- | ---: | --- |
| Hammer | 1 | about a minute |
| Fists | 1 | about three minutes |
| Hard rams | 2 | a dozen |
| Gunfire | 0.22 | wasteful |
| Explosives | 1.5 | each blast burns 4% of the cash |

- **Chassis.** While sealed, the chassis cannot wreck or burn.
- **Gun ports.** A port fires at anyone beside the truck but not at its rear doors: 9 damage every 2 s within 14 m.
- **Crown response.** Two armed guards arrive 42 s into the lockdown, in Crown's slate uniform.
- **Progress feedback.** The doors darken, dent and spring a gap as they weaken. An integrity bar floats over them. Notices fire when the doors dent, buckle and lose their hinges.

### The money

- **Bags.** The breach drops four to six bags worth $34,000–58,000 each and reports a level-3 crime.
- **Dye packs.** A bag has a 35% chance of a dye pack, which goes off 8–13 s after pickup and costs 70% of that bag.
- **Transponders.** A bag has a 40% chance of a transponder.
  - It pings the player's position every 8 s.
  - Cutting it out takes a 3 s hold somewhere with no police within 30 m.
- **The fence.** Augie Moret takes the bags at drum six, Brine Ship Repair, once the player is clear and the transponders are out.
  - He keeps 30%.
  - He pays 35% of the rest on the night.
  - The remainder comes in four installments five minutes apart. One installment can arrive as goods: armor kits, medkits, a slug shotgun, grenades or a filed heavy pistol.
- **The badge.** The first breach yields Benny Ruiz's Route Nine badge.
- **Recovery.** If the player is taken while carrying bags, the bags are lost. Installments already promised still arrive.

## The Late Drop

### Unlock

The page waits for all of these:

1. One fenced robbery.
2. The badge.
3. Kian on call: story stage M07 or later, or free roam.
4. 75 s after the latest drop at drum six.
5. A free moment: no pursuit, no venue, no other encounter.

> NICE WORK ON THE CROWN TRUCK. THE REST OF IT SLEEPS AT VESPER MUTUAL. BIGGER BITE IF YOU HAVE THE STOMACH. PAYPHONE, CANAL ST MARKET. —T

### Who T is

The caller is the stranger from M01: the courteous Crown fixer who asked Mara about the back seat at Bell Auto, played by the same performer. "Someone will be in touch," he said then. On the payphone he says it was him all along.

He finds what Crown loses. Crown's Friday late drop parks the Highwater escrow at Vesper Mutual, and that money is off the books. Crown can never say how much went missing.

Lorraine Hatch, the vault teller, is his inside woman. She holds half of the dual-control code and needs her injuries to look real.

### Flow

1. **The call.** Mara answers the payphone at Canal Street Market. Kian has to switch to Mara first.
2. **Casing (optional).** Mara can walk into the bank during business and note three things:

   | Spot | What she learns | Effect on the night |
   | --- | --- | --- |
   | Teller cameras | Two cameras, both on the teller line | Nothing films the loading door, so the getaway is reported one level lower |
   | Darlene's pedal | The silent-alarm pedal under Darlene's window | 25 s more before police arrive |
   | The empty cart | The late-drop tag | Duffels fill in 4.5 s instead of 6 |

3. **The rally.** Mara stops any working car within 46 m of the bank and presses Q.
   - Kian slides behind the wheel, and his previous car is released.
   - This step is saved.
   - Switching characters now puts the job back at step 2.
4. **The vestibule.** Mara walks in and shows Otis the badge.
5. **The takeover.** She takes the room. Everyone's hands go up, the silent alarm trips and the countdown starts: 80 s, or 105 s with the pedal cased.
6. **Gordon's key.** She takes it from the manager's office.
7. **Dual control.** Lorraine waits at the keypad.
   - E hits her: one backhand.
   - Q refuses: Lorraine slams her own face into the counter, and Tally takes $20,000 out of the first drop for her dentist.
8. **The strongroom.** The door swings open. Mara holds E at the doorway to fill up to six duffels; each duffel she fills lands on the pile beside her.
9. **The handoff.** Control passes to Kian when the police reach the front, or earlier if Mara leaves by the loading door with at least one duffel.
   - Mara waits at a loading door on clear ground beside the bank, with the duffels at her feet.
   - Kian has 85 s to stop beside her. After 32 s she starts shouting and waving.
10. **The getaway.** Every patrol has the car. The pickup reports a level-4 crime, or level 3 if the cameras were cased.
11. **The cold car.** A clean Marlow waits under the Archive overpass. Switching into it drops the pursuit to a search around the abandoned car.
12. **Flat 4.** Once the search ends, Kian drives to Flat 4 and stops in the garage bay.

Wrecking the car, or being too slow at the loading door, ends in arrest. Recovery returns to the bank door with Kian at the wheel.

### Payout

- **The take.** Six duffels at $290,000 each: $1.74 million on paper.
- **On the night.** The teller drawers pay $60,000 clean.
- **The drops.** Tally keeps 35% for the wash. The rest comes in eight dead drops, 4.5 minutes apart, at landmarks across the city. Each drop is paged as it comes due.
- **Drops in kind.** Every third drop carries something instead of part of the cash:
  - armor kits;
  - Gordon Pell's unreported desk revolver;
  - medkits;
  - box 1121 (Gordon's watch and his letters to Darlene);
  - uncut stones.

  Valuables are fenced and arrive as cash.
- **Aftermath.** The bank stays closed afterwards. A notice inside the glass refers depositors to Crown Development.

## Two leads

- **The van.** Either lead can rob a truck. Before M07 only Mara can.
  - Carrying Crown bags blocks switching characters until Augie has them.
  - The van's spoken lines belong to Crown's crew and Augie, so no recording depends on which lead is playing.
- **The page.** It is addressed to Mara, and only Mara can take the call.
- **The night.**
  - Mara works inside.
  - Kian drives, and takes control at the handoff.
  - While Mara waits at the loading door, she is drawn in the street with the duffels at her feet.
  - Once she is aboard, her pose follows the car.
  - At Flat 4 she steps out on foot, and Kian remains the active lead.
- **Locks.** Switching characters is locked from the moment Mara walks in until the duffels are stashed.

## Interior: Vesper Mutual

The bank occupies the ground floor of the Crown Title Building in Crown Hill. Its family history runs through the room:

- Ambrose Pell founded it in 1911.
- His grandson Gordon now lends Crown money against the fishing crews.

Fixtures:

- the teller line;
- Otis's security podium;
- the manager's railed office;
- the deposit-slip table;
- the Highwater Gardens display;
- the rate board, thanking Crown as founding depositor;
- a strongroom with a swinging round door, dual-control pad and cash cage;
- two teller-line cameras;
- a staff-only loading door.

The palette is warm stone, dark wood and oxblood.

## Score

The main theme carries the job's hot points:

- the opening edit when Tally's call lands;
- the tension edit from the takeover through the handoff, and whenever a Crown truck is sealed or fleeing nearby;
- the escape edit when the search ends;
- the success edit at Flat 4 and at every drop at drum six.

## Script and cast

The timed script is in `game/heist-dialogue.ts`. Every scene has a recorded master in `public/audio/late-drop/`, and the captions follow the master's clock. Two scenes are heard from the truck's position: the loudspeaker taunt at lockdown and the guard at the breached doors. Everything else plays at full presence.

The cast reuses performers already in the voice cast (docs/23) wherever one fits. Castings marked "Claude" were chosen for this feature and have not been reviewed by the owner.

| Character | Performer | Voice ID | Why |
| --- | --- | --- | --- |
| Mara Venn | Emma · Wry, Gritty Hero | `dmWfLQZJq7wNPv9WmtiM` | Lead |
| Kian | Jesse | `rLl4PSDTzX3VHL4wjSFI` | Lead |
| T (Tally) | Silas · Weathered Villain | `WzVKtqQpTUUQ2JNx8YxI` | He is the M01 stranger |
| Augie Moret | Jason · Deep | `5twnJltlSSdyUY8dfVUR` | Claude: relaxed low-mid dockside register |
| Crown guard | Rusty Malone | `507tTFX0IPtqFzGd1CAL` | Crown's guards already use this voice |
| Lorraine Hatch | Meaghan | `mrmaApeLxpgZi4RK7oGq` | Claude: clear, even delivery under pressure |
| Otis Bramwell | Bill · Wise, Mature, Balanced | `pqHfZKP75CvOlQylNhV4` | Claude, at recording: an older, warm guard who is no hero. New to the cast |
| Gordon Pell | Eric · Smooth, Trustworthy | `cjVigY5qzO86Huf0OWal` | Claude, at recording: a polished banker who cracks. New to the cast |

### Recording

- **Session.** Recorded 2026-12-05, 02:24–02:43 UTC, in Chrome. ElevenLabs Text to Speech, Eleven v4, stability 50%, similarity 75%.
- **Takes.** One multi-speaker generation per scene, one block per turn. Generation 1 of the two takes was kept. In total: 17 takes, 48 turns, 223.6 s.
- **Cost.** 3,301 credits, which matches the tagged script's character count.
- **Auto-tag.** It ran on every take, as the owner asked, and its tags were kept.
  - On `hx_late` it censored "Where the fuck are you?" That suggestion was undone, and its `[angry]` tag was kept on the original words.
  - Elsewhere it added emphasis the captions don't copy: capitals in the pickup, and ellipses in the vault code and at drum six.
- **Originals.** The unedited MP3s, named by scene key, are kept in `artifacts/audio/raw/elevenlabs/vo-late-drop/`, which git ignores. The folder also holds:
  - a README;
  - `manifest.json`, with each turn's performed tagged text;
  - `takes.json`, with download names and sizes.

### Mastering

`scripts/master-late-drop-voices.py` builds every master from the originals in one pass:

```
python scripts/master-late-drop-voices.py ORIGINALS public/audio/late-drop --ffmpeg FFMPEG
```

1. **Turn boundaries.** The script cuts each take at the boundaries pinned in it.
   - Each boundary sits in the pause between two turns. It was placed from the take's pitch track and from the audio tags in the take's recorded text.
   - Keep the pins. The automatic first guess misplaced boundaries in eight of the fourteen multi-turn takes.
   - `--analyze` prints each turn's span, pitch and speech rate without writing anything.
2. **Perspective.** Each turn is placed where the listener stands:
   - payphone and yard phone: 300–3,500 Hz, lightly driven;
   - radio: 220–4,200 Hz, with a short squelch tail;
   - the truck's loudspeaker: a driven 450–4,200 Hz horn with slap echoes off the storefronts;
   - the car: tight cab reflections;
   - the banking hall: four marble reflections out to 113 ms;
   - the open yard and the Flat 4 room.
3. **The counter slam.** In `hx_refuse`, a 0.62 s beat after "Then look away." carries the recorded heavy contact foley, with the hall's reflections. The game no longer plays its own hit cue for that event.
4. **Level and encode.** Each turn is leveled to −17 LUFS, the house target, then soft-clipped and encoded to mono Opus at 80 kbps.
   - The 17 masters measure −17.97 to −16.75 LUFS integrated, and −1.20 dBTP or lower.
   - The mastering was done without listening. Boundaries and levels come from measurement.
