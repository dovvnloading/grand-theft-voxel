# Hostile and fearful sidewalk encounters

Production script for 192 recorded reactions. The 48 original ambient clips have separate proximity triggers. The reaction masters were recorded individually in ElevenLabs using Google Chrome, then downloaded and filed after each cue. The game plays mono Opus files from `public/audio/pedestrians/reactions/<cast key>/<cue>.ogg`. Each uses the original stranger and voice ID from [the casting manifest](../game/pedestrian-dialogue.json). A player can hear one short reaction and walk away. Hearing the rest requires a different action.

## Encounter rules

| Player action | What the player sees and hears | Where it can go |
| --- | --- | --- |
| Brushes past once | The person stops, turns toward the shoulder that was hit and objects. | They make space and go back to their business. |
| Separates, turns and bumps the same person again | They recognize the player and issue their own warning or demand for help. | Avoiders retreat. Fighters square up. A third player-initiated shove during the warning window can start a fistfight. |
| Stands beside someone, or the walker bumps a stationary player | The walker gives room. | Standing still never accumulates offenses. Count a fresh contact only after separation and movement toward the pedestrian. |
| Carries a firearm past someone | A nearby person who sees it can glance at it or give the player room. | Carrying alone leaves any individual confrontation dormant. |
| Deliberately holds a firearm on someone | The nearest person under the aim line who can see the threat reacts. Some raise their hands or freeze. Others back away, or warn the player as they draw. | A frightened civilian bolts when the aim moves off them. An armed defender can fire if the player keeps them covered after the warning and visible draw. |
| Looks away, lowers the weapon or leaves | Hands come down after a beat. Some run, some swear after the player, some watch until the player is gone. | Stop the escalation timer immediately. Returning within the memory window can elicit recognition. |
| Starts a fight or fires | A nearby witness with sight of the incident can call out. People farther away can react to the sound without identifying a target. | One witness gets the line. The rest take cover or flee. An injured, outnumbered or separated fighter can break off. |

Start tuning with 0.5 seconds of deliberate aim, about 2 seconds to leave after a warning, and 20 seconds of personal memory. Test with mouse, touch and controller. These values are proposals. Judge them by whether a player can cross a busy sidewalk, switch targets, or back down without accidentally starting combat.

A person's temperament, equipment and remembered player are stable for the encounter. An armed person can still surrender. Merely bumping an armed pedestrian can start a fistfight but cannot trigger gunfire. Keep the damage and shot presentation in the existing combat system so the player can see the swing or draw, escape, take cover, lose health or armor, and recover through the normal game flow. Interrupt a commitment when the attacker falls, the path is blocked or the player breaks contact. Mission actors keep their authored behavior.

## Cast and recording sheet

**E** withdraws from repeated contact. **B** can brawl when pushed past a warning. **A** can brawl and has a firearm for a sustained armed threat. This first cast has one armed defender per district. The fourth recording belongs to the specific event printed beside it. “On release” means a credible end to the gun threat. “On backing off” means the player respects a contact warning.

| Cast key | Profile | First contact | Repeated contact | Held at gunpoint | Fourth cue | Fourth line |
| --- | --- | --- | --- | --- | --- | --- |
| urn | E | That was my good ear. | Keith, stay on the phone. This prick's back. | Keith? Tell Ma I love her. | After escape | Keith? Fuck, I hung up. |
| coleslaw | E | Cold dressing down my neck. Thanks. | Lady, I'm moving. Let me MOVE. | Okay. Bag's on the ground. | On release | I'm leaving the bag. |
| quarter | E | Excuse you. I had dial tone. | Will someone come stand by me, please? | Both hands? Okay. There's two. | As witness | Dispatch, outside the phone booths! |
| pet-sitter | A | Mind the carrier. | One more shove and I'll put you on your ass. | Put yours away. I'll put mine away. | On release | Easy. We're both walking. |
| bracelet | E | Whoa! Almost swallowed the damn toothpick. | Man, I let the first one slide. Go. | Shit. Is this about the wristband? | After escape | Get inside, man! Door sticks! |
| keys | E | Ow. Did I drop something? | Could you go past me? Either side works. | My keys are in my hand. They're keys. | On release | I think I'm gonna sit down. |
| seagull | B | Stepped on my last smoke. | Do it again. I'll flatten your damn hat. | Oh, hell. Keep the smokes. | On backing off | That's right. Other side of the pier. |
| rent | E | Hey! Pocket's inside out now. | Quit grabbing at my coat! | Take the envelope. Just let go of me. | When recognized | You already got everything I had! |
| court | A | Watch the suit. It's borrowed. | One more and we're settling this outside court. | Slow down. You see what's in my hand? | On release | Good. Save us both the paperwork. |
| sommelier | E | That went right down my sleeve. | Darling, take the hint and fuck off. | Yes. Absolutely. Whatever you say. | After escape | Oh God, I can still taste the cork. |
| cover | B | Easy. Everybody gets in eventually. | Touch me again and you're on the pavement. | Door's yours. I'm stepping aside. | As witness | Everybody inside! Now! |
| starter | B | Easy on that shoulder. | That arm works fine for swinging, pal. | All right. Wrench is down. | On backing off | Lucky for you I'm on the clock. |
| bet | E | Hey, where'd my dollar go? | Buddy, pick on the guy who won. | Can I sit? My legs just went funny. | As witness | Hey! Leave that guy alone! |
| groceries | E | Peaches bruise, genius. | Walk around, you cheap prick. | It's fruit. You want the bag? | On release | Leave 'em. They're all bruised. |
| bus | B | Ow! Those are my toes, sweetheart. | Another one and I'll introduce you to my elbow. | Okay, honey. No sudden moves. | As witness | Driver! Keep that door open! |
| portrait | E | Careful! Wet paint. | Jesus, take your hands off my frame. | Please don't make me drop this. | After escape | Yeah, fuck the painting. Keep going! |
| vampire | A | Keep your teeth to yourself. | Try it again, sweetheart. See who goes down. | You really want two guns out here? | On release | Leave yours there. I'm going. |
| dog | E | Easy. You'll spook him. | You follow us again, I'm yelling for help. | It's a dog lead. Look. | As witness | Get the dog inside! |
| thermos | B | Watch it! That's hot. | Ram me again and I'll sit you down myself. | All right, tough guy. Hands are up. | When recognized | You again? Pick another dock. |
| dentist | E | Ow! Bit my fucking cheek. | That's twice. What is your problem? | I have cash. Can I reach for it? | After escape | I can taste blood. Look at my lip. |
| witness | E | Oh! I thought you were somebody else. | Keep your hands where I can see them, please. | Can't hear you. My ears are ringing. | As witness | Hey, the one with the gun! Over here! |
| sprinkler | B | Off my heel, sunshine. | Keep shoving. I'll plant you right here. | Garden shears. See? Dropping them. | On backing off | Go on. Shoes off the grass. |
| band | E | Hey! That's my good jacket. | Hands off the merchandise, asshole. | Easy, easy! Gig money's in the lining. | After escape | Fuck the gig. We're going home. |
| battery | A | Careful. Got acid on this sleeve. | You want a busted lip to match that attitude? | I carry too. Walk away while you can. | On release | Good enough. I'm going back to work. |
| boots | A | There's room on this whole goddamn pier. | Shoulder me again and we'll have a problem. | Son, you see my pistol? Let this end here. | On release | All right. Keep on walking. |
| bingo | B | Oof! Right in the damn hip. | Try me again. I got one good fist. | Jesus, kid. Over a shove? | When recognized | Oh look. It's the human shopping cart. |
| ticket | E | Hell, I just found a pen that works. | What, you want the ticket too? Take it! | Officer! Oh, shit. You're not a cop. | After escape | Where's a cop when you WANT one? |
| will | E | Pardon me. My sister's on the line. | I'm putting you on speaker. Say that again. | Bev, call somebody. Right now. | As witness | Bev, listen. There's a person with a gun. |
| wallet | E | Hey! Check your pockets for my glasses? | Okay, I got it! I'll cross the street! | All I've got left is this stupid condom. | On release | Could really use those glasses now. |
| carpet | B | Hey! Elbow off the ribs, hotshot. | One more. See how far your ass bounces. | Yeah. A gun changes the conversation. | On backing off | Attaboy. Plenty of sidewalk. |
| sandwich | E | Now there's mustard on both of us. | You can KEEP the fucking sandwich! | Take it. Take whatever. | As witness | Hey! Behind the ice machine, quick! |
| laundry | A | Careful! I ironed that shirt. | Next shove's gonna cost you a tooth. | Lower that thing. I've got one too. | On release | Fine. I'll get my laundry. |
| fax | E | My pages! Oh, for Christ's sake. | Will you please let me pick these up? | All right! Flat on the ground, yes? | When recognized | Don't you go near my papers again. |
| cake | E | Oh! I got frosting on you. | That's twice. Are you the groom's cousin? | I came here for a wedding. Please. | After escape | Call my ride. I don't care whose reception it is. |
| toilet | E | Christ. There's a whole sidewalk. | I'm serious. Leave me the fuck alone. | Okay, okay. Looking at the ground. | As witness | Get out of the doorway! Let her through! |
| muffler | E | Ow, watch the ribs. | Back off! I'll yell the whole shop down. | I'm putting it down. It's just a socket. | After escape | Boss? Can you come outside? |
| ferry | E | Nearly knocked me in the drink! | Keep away from me on these damn boards. | There's kids on that boat, asshole! | As witness | Captain! Hold the gate for this guy! |
| eggs | E | Shit. Hear that crack? | Again? You can buy me the whole damn dozen. | Please. Let me set this down. | On release | Hands won't stop. Can somebody take these? |
| mayor | E | Hey! You're wrinkling the sash. | I'll holler. I don't care who's watching. | This sash doesn't mean I have money! | As witness | Inside city hall! Move! |
| affair | E | Watch the coffee. | Touch me again and the whole block hears it. | Fine. I'm backing up. Look at my feet. | When recognized | You. Stay on that curb. |
| earring | B | That's attached, asshole! | Pull me again and I'll swing. Swear to God. | I got nothing worth shooting over. | As witness | Everybody away from the glass! |
| magnet | E | Oi! Mind my fingers. | Go round! You got eyes, don't you? | Okay, boss. Open hands. | On release | Holy shit. I can breathe again. |
| knuckles | B | Ha! That's one way to say hello. | Third time's a fight, kid. Your call. | Easy there. Old man knows when to fold. | On backing off | Good. I like my nose this shape. |
| melons | B | Hey! Watch the stand. | One more shove and I'll bloody your lip. | Okay. Cash tin's right there. | As witness | Down behind the stand, sweetheart! |
| elevator | E | Ow! These stairs are narrow enough. | Stop following me up here! | Please let me get off the stairs. | On release | I'm taking the long way home. |
| poodle | E | Careful! There's paws down here! | Come near my dog again and I'll scream. | Muffin, stay. Please, baby, stay. | After escape | Pick him up! Somebody pick him up! |
| cab | E | Hey! Half this suit is pins. | Give me some fucking room, darling. | Please. I have a kid asleep at home. | As witness | Kill the music! Somebody needs help! |
| sock | B | Hey! My lunch! | Step on that again and I'll put you down. | All right. My hands smell funny, but they're empty. | When recognized | Oh, it's you. My foot remembers. |

## Production and acceptance

1. Prototype one complete encounter of each temperament. Aim detection must use an equipped firearm, deliberate direction, a visible target and time on target. The existing general arsenal aiming flag also covers attacks and is insufficient on its own.
2. Record a twelve-clip pilot in ElevenLabs through Google Chrome using three existing voices and their stable IDs. One input and delivered file per line. Check that the first-contact read sounds surprised, the second sounds personal, and the gun response fits the action. Test with traffic at default volume before recording the other 180 clips.
3. Reaction audio interrupts that pedestrian's ambient quip. Keep the focal pedestrian intelligible over a witness. Let immediate fear play during crowd panic. Give mission speech priority and discard stale lines when their moment passes. Caption the actual spoken line under the player's subtitle setting.
4. Test accidental contact, held overlap, renewed contact, two people in line with the aim, an obscured target, aim released during a warning, switching targets, an interrupted draw, a retreating player and a witness arriving late. Check armor, recovery, pause and checkpoint reload. Exercise gestures, combat cues and dialogue in all six districts.
5. Verify clip-to-character mapping, play the encounters under normal game settings, then follow the Pages deployment and check the live build.
