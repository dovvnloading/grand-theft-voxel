import type { SlackLedger } from './slack-types';
import type { StreetJobTurn } from './street-job-takes';
import { SLACK_TAKE_DATA } from './slack-takes';

/* Slack Water's spoken scenes (docs/54 §7), keyed by the scene the job runner asks for. This is
 * the subtitle text and the recording script. A line with `when` is only spoken if the crew's
 * ledger says so: that is how a later job knows what an earlier one cost. A scene without a
 * master plays as timed captions; slackTakes carries each recorded turn on its master's clock. */

export interface SlackLine { speaker: string; text: string; when?: (L: SlackLedger) => boolean }
const N = 'NETTIE', NP = 'NETTIE · PAYPHONE', NR = 'NETTIE · RADIO', NH = 'NETTIE · PHONE';
const M = 'MARA', K = 'KIAN', KB = 'KIAN · BACK SEAT', KR = 'KIAN · RADIO', I = 'IGGY', MI = 'MILO', D = 'DALE';
const blamed = (L: SlackLedger) => L.dale === 'blamed', talked = (L: SlackLedger) => L.dale === 'talked';
const miloAlive = (L: SlackLedger) => L.miloFate === 'alive', miloDead = (L: SlackLedger) => L.miloFate === 'drowned' || L.miloFate === 'shot';
const maimed = (L: SlackLedger) => L.iggy === 'maimed';
const freed = (L: SlackLedger) => L.box === 'freed';

export const SLACK_SCRIPT: Readonly<Record<string, readonly SlackLine[]>> = {
  // 1 · The Count
  sw1_call: [
    { speaker: NP, text: 'Mara Venn. You used to run dispatch slips for the city. I used to test the lines you ran them down.' },
    { speaker: M, text: 'Who is this?' },
    { speaker: NP, text: 'Annette Rowe. Nettie. Thirty years up Vesper Telecom’s poles, then a letter. I still listen.' },
    { speaker: NP, text: 'Every Friday a man called Dale Finch walks Canal Street with a bag. He takes money off people for flats Crown already means to knock down.' },
    { speaker: M, text: 'And you want it stopped.' },
    { speaker: NP, text: 'I want it stolen. Stopping it is your other hobby. Go and watch him. Touch nothing till you know his feet.' },
  ],
  sw1_stake: [
    { speaker: NR, text: 'Grey coat, brown bag. That’s him. Three doors, then the long one at the end.' },
    { speaker: NR, text: 'Count it. Two years he’s done this. He doesn’t know he has a rhythm.' },
  ],
  sw1_trunk: [
    { speaker: NR, text: 'Fourth door’s the widow Okafor. She makes him tea. The bag’s in the trunk because he’s ashamed to carry it in.' },
    { speaker: NR, text: 'You’ve got about half a minute of tea.' },
  ],
  sw1_made: [
    { speaker: D, text: 'Hey. Hey! Get away from my car!' },
    { speaker: M, text: 'Walk away, Dale.' },
    { speaker: D, text: 'They’ll kill me for that bag, you stupid bitch!' },
  ],
  sw1_bag: [
    { speaker: D, text: 'You don’t know… what you’ve done to me.' },
    { speaker: M, text: 'Tell them a woman hit you. They’ll believe that.' },
  ],
  sw1_clean: [
    { speaker: NH, text: 'Nine thousand, in fives and tens. People’s Fridays.' },
    { speaker: M, text: 'He drove off with a bag of newspaper. He didn’t even look.' },
    { speaker: NH, text: 'No. He’ll look on Monday, in front of Dunn.' },
    { speaker: M, text: 'What happens to him?' },
    { speaker: NH, text: 'What do you think happens to him.' },
  ],
  sw1_loud: [
    { speaker: NH, text: 'That was not what I’d call quiet.' },
    { speaker: M, text: 'He saw me. He’s alive. He’ll talk.' },
    { speaker: NH, text: 'Then Crown has a description and Dale has a pulse. I’ve had worse Fridays. So has he.' },
  ],

  // 2 · Party Line
  sw2_call: [
    { speaker: NP, text: 'They found Dale Finch in his own trunk on Tuesday. Hands done first. I thought you should hear it from somebody who’s sorry.', when: blamed },
    { speaker: M, text: 'I heard.', when: blamed },
    { speaker: NP, text: 'Dale Finch gave them a woman in a dark coat, thirties, hits like a docker. Wear a different coat.', when: talked },
    { speaker: NP, text: 'His bag went to a count room behind Cold Storage on East Quay. All the bags do.' },
    { speaker: NP, text: 'Two men on it. I can tell you when one leaves, if somebody clips my set on. My knees don’t do poles.' },
    { speaker: M, text: 'I’ll bring a driver.' },
    { speaker: NP, text: 'Bring one who can keep his mouth shut. I’ve heard yours on the phone.' },
  ],
  sw2_pole: [
    { speaker: N, text: 'Forty pairs. Thirty-nine of them are people ruining their own lives. One’s the count room.' },
    { speaker: K, text: 'You just… listen to all of them?' },
    { speaker: N, text: 'It’s that or television, love.' },
  ],
  sw2_wire: [
    { speaker: 'CROWN COUNTER · LINE', text: '…six-two, six-three. That’s Canal and Sutter. Railspur’s light again.' },
    { speaker: 'CROWN COUNTER · LINE', text: 'Yeah, go. Get me the pork. Not from Mercer, he spits in it.' },
    { speaker: N, text: 'There. He’s going for his dinner. One man, one door.' },
  ],
  sw2_wire_dale: [
    { speaker: 'DUNN · LINE', text: '…Finch is done. Brine slip, the usual. Tell the new man what a short bag costs.' },
    { speaker: 'CROWN COUNTER · LINE', text: 'Cry, did he?' },
    { speaker: 'DUNN · LINE', text: 'They all cry. Go and get your dinner.' },
    { speaker: K, text: 'Who’s Finch?' },
    { speaker: M, text: 'Nobody. Go when he goes.' },
  ],
  sw2_made: [{ speaker: 'CROWN GUARD', text: 'Oi! Who the fuck are you?' }],
  sw2_book: [
    { speaker: M, text: 'Count book. Names, times, a phone number.' },
    { speaker: NR, text: 'Take it. Money’s only money. That’s a map.' },
  ],
  sw2_ask: [
    { speaker: MI, text: 'So… I held the alley. Like you said. Nobody came.' },
    { speaker: K, text: 'He did good, Mara.' },
    { speaker: MI, text: 'I don’t want paying. I want in. Proper.' },
  ],
  sw2_crew: [
    { speaker: M, text: 'A share. A small one. You do what Nettie says before I’ve finished saying it.' },
    { speaker: MI, text: 'Yes. Yeah. Fuck. Thank you.' },
    { speaker: N, text: 'Don’t thank her. Nobody ever thanked anyone for this.' },
  ],
  sw2_hired: [
    { speaker: M, text: 'Two hundred. You were never here and you don’t know my name.' },
    { speaker: MI, text: '…Right. Yeah. Okay.' },
    { speaker: K, text: 'That was cold.' },
    { speaker: M, text: 'That was me keeping him alive.' },
  ],
  sw2_clean: [
    { speaker: K, text: 'Twenty-four grand. I’ve never seen… it smells of fish.' },
    { speaker: M, text: 'It all smells of something.' },
    { speaker: NH, text: 'Nobody saw you. They’ll think it’s one of their own, and they’ll hurt one of their own for it.' },
    { speaker: K, text: 'Is that good?' },
    { speaker: NH, text: 'It’s quiet.' },
  ],
  sw2_loud: [
    { speaker: K, text: 'You put that guy in hospital.' },
    { speaker: M, text: 'He’d have put me in the harbor.' },
    { speaker: NH, text: 'They know it’s outsiders now. Next time they’ll be waiting for exactly you.' },
  ],

  // 3 · Night Batch
  sw3_call: [
    { speaker: NP, text: 'That count book. Inside cover: a phone number and three letters. That’s an operator’s login for the Title Desk.' },
    { speaker: M, text: 'The what?' },
    { speaker: NP, text: 'A computer that answers the phone at night. It tells couriers where to take money, and it tells the city which flats are empty.' },
    { speaker: NP, text: 'I can get you on the line. I can’t type like I work there. You were dispatch. You can.' },
    { speaker: NP, text: 'First go and read the van. I want the courier’s number off his dash.' },
  ],
  sw3_bay: [
    { speaker: M, text: 'C-fourteen. Night safe, ten past two.' },
    { speaker: NR, text: 'Good. Now come and use my phone.' },
  ],
  sw3_dial: [
    { speaker: N, text: 'Dial, wait for the scream, then be Marsh. He’s forty, he’s bored, he mistypes nothing.' },
    { speaker: N, text: 'Once you’re in, the far end starts to wonder. You’ve a minute and a half.' },
  ],
  sw3_eli: [
    { speaker: M, text: 'Venn, E. J. Tenancy closed, fourteenth of October. Deceased.' },
    { speaker: N, text: 'Mara.' },
    { speaker: M, text: 'Released to Crown Title on the sixteenth. He wasn’t in the ground yet.' },
    { speaker: N, text: 'Not tonight, love. Come away from it.' },
  ],
  sw3_eli_taken: [
    { speaker: M, text: 'Venn, E. J. Tenancy closed. Deceased. Released to Crown Title two days later.' },
    { speaker: N, text: 'You printed that. They’ll see you printed that.' },
    { speaker: M, text: 'Good. I want them to know which page.' },
  ],
  sw3_traced: [{ speaker: 'CROWN GUARD', text: 'That’s her. Desk said a woman. Take her!' }],
  sw3_signed: [
    { speaker: 'COURIER', text: 'You’re not Colin.' },
    { speaker: M, text: 'Colin’s got flu. Sign here and here, and tell your dispatcher bay seven’s freezing.' },
    { speaker: 'COURIER', text: 'Every bloody week it’s somebody new.' },
  ],
  sw3_blown: [{ speaker: 'COURIER', text: 'That’s not Marsh’s hand. Who are you? Hey!' }],
  sw3_taken: [{ speaker: M, text: 'Forty thousand, in a case with a handle. They made it easy to carry.' }],
  sw3_page: [{ speaker: 'NETTIE · PAGER', text: 'Batch is closed. Nobody’s shouting. Come home.' }],
  sw3_clean: [
    { speaker: K, text: 'So a computer just told a guy to hand you forty grand.' },
    { speaker: M, text: 'I told the computer. It’s different.' },
    { speaker: K, text: 'You okay? You’ve got a look.' },
    { speaker: M, text: 'I found my brother in there. On a list.', when: L => L.block === 'taken' },
    { speaker: M, text: 'I’m fine. Count it.', when: L => L.block !== 'taken' },
  ],
  sw3_loud: [
    { speaker: NH, text: 'That was loud, and it was loud on my line. I’ve burned the coupler and I’m not happy.' },
    { speaker: M, text: 'We got the float.' },
    { speaker: NH, text: 'We did. Slower next time, or you can climb your own poles.' },
  ],

  // 4 · The Outfall
  sw4_call: [
    { speaker: NP, text: 'Crown keeps a float. Coin and small notes, for making change on the doorstep. It isn’t in a bank.' },
    { speaker: NP, text: 'It’s in a strongbox bolted inside the old storm main under South Ferry. You can only reach it at low water.' },
    { speaker: M, text: 'Who keeps money in a sewer?' },
    { speaker: NP, text: 'A man who doesn’t want it counted. I’ve a drain camera on a tether. You drive, I’ll watch the tide.' },
    { speaker: NP, text: 'Bring Milo. He’s the only one of us who fits the pipe.', when: L => L.milo === 'crew' },
    { speaker: NP, text: 'Bring that boy you paid off. He fits the pipe, and he’ll come. They always come back.', when: L => L.milo === 'hired' },
  ],
  sw4_quay: [
    { speaker: N, text: 'Tide’s out for forty minutes. The lamp’s good for three lengths. If it’s wet and it moves, it’s a rat. Leave it.' },
    { speaker: MI, text: 'And then I go in after it?' },
    { speaker: N, text: 'Then you go in after it.' },
  ],
  sw4_found: [
    { speaker: M, text: 'There. Box. Bolted to the wall.' },
    { speaker: MI, text: 'I see it. Rope me up.' },
    { speaker: K, text: 'Milo. You pull twice, I pull you out. Twice.' },
    { speaker: MI, text: 'Yeah, yeah. Twice.' },
  ],
  sw4_reach: [{ speaker: 'MILO · PIPE', text: 'I’m on it! It’s… fuck, it’s four bolts. Give me a minute!' }],
  sw4_warn: [
    { speaker: N, text: 'Water’s coming up the main. That’s early. That’s the tide turned. Pull him.' },
    { speaker: 'MILO · PIPE', text: 'Ten seconds! I’ve nearly got it!' },
  ],
  sw4_got: [{ speaker: 'MILO · PIPE', text: 'Got it! Got it! Pull! Pull me!' }],
  sw4_saved: [
    { speaker: MI, text: 'Told you. Twice.' },
    { speaker: K, text: 'You stupid little… come here.' },
    { speaker: N, text: 'Sixty-five thousand in wet coin. Nobody ever hauled that out of anything for me before.' },
  ],
  sw4_empty: [
    { speaker: MI, text: 'I had it! I had two bolts off!' },
    { speaker: M, text: 'And now you’ve got lungs. Shut up and breathe.' },
    { speaker: N, text: 'He grabbed what was loose. It’ll do. It’ll have to.' },
  ],
  sw4_drowned: [
    { speaker: K, text: 'It’s stuck. It’s snagged, it’s not… Milo!' },
    { speaker: N, text: 'Keep pulling.' },
    { speaker: K, text: 'Milo!' },
    { speaker: N, text: 'The camera’s still on him. Don’t look at the tube, love. Don’t.' },
  ],
  sw4_body: [
    { speaker: K, text: 'He pulled. He pulled twice. I felt it.' },
    { speaker: M, text: 'I know.' },
    { speaker: K, text: 'He’s nineteen. He’s got a mum off Rook Street. What do I say to her?' },
    { speaker: M, text: 'Nothing. We say nothing, to anyone. That’s what this costs.' },
  ],
  sw4_done: [
    { speaker: NH, text: 'The float’s gone and nobody’s dead. Don’t get used to that.' },
    { speaker: K, text: 'You going to pay him off again?', when: L => L.milo === 'hired' },
    { speaker: M, text: 'No. He’s crew. He’s earned being in danger properly.', when: L => L.milo === 'hired' },
  ],
  sw4_done_dead: [
    { speaker: NH, text: 'The box came up on the rope after. It’s all there.' },
    { speaker: M, text: 'Keep it.' },
    { speaker: NH, text: 'It’s his share and yours.' },
    { speaker: M, text: 'I said keep it.' },
  ],

  // 5 · Test Pattern
  sw5_call: [
    { speaker: NP, text: 'Kian isn’t picking up. I don’t blame him. You do it anyway.', when: miloDead },
    { speaker: NP, text: 'The cards. Every subscription Crown ever sold is on an index card in a fire safe under Civic Hall. No card, no debt.' },
    { speaker: NP, text: 'A fire safe wants a powderman. I know one. Iggy Voss, quarry man. He’ll want money. He always wants money.' },
    { speaker: M, text: 'Can he be trusted?' },
    { speaker: NP, text: 'He can be paid. They test the flood siren at noon. That’s your cover.' },
    { speaker: M, text: 'The siren.' },
    { speaker: NP, text: 'I know what it is to you. It’s a minute and a half. Then it stops.' },
  ],
  sw5_meet: [
    { speaker: I, text: 'You’re the dispatch girl. Iggy. I do doors, walls and the occasional regrettable ceiling.' },
    { speaker: M, text: 'Nettie says you’re good.' },
    { speaker: I, text: 'Nettie says I’m cheap. Three charges, your hands, because mine don’t fit that hatch. Seat them like you love them.' },
  ],
  sw5_wait: [
    { speaker: I, text: 'When she wails, you fire. One a blast. In between you hold still and breathe, or you’ll paint the basement.' },
    { speaker: M, text: 'I know how to breathe.' },
    { speaker: I, text: 'Everybody says that.' },
  ],
  sw5_quiet: [
    { speaker: I, text: 'Three for three and I never heard a thing. Marry me.' },
    { speaker: M, text: 'Open the safe.' },
  ],
  sw5_heard: [{ speaker: I, text: 'That one was naked. Half the square heard that. Move!' }],
  sw5_maimed: [
    { speaker: I, text: 'You’ve fluffed it, it’s live. Don’t… give it here…' },
    { speaker: I, text: 'Ah! Fuck! My hand. Where’s my… oh Christ, where are my fingers?' },
    { speaker: N, text: 'Wrap it! His belt, Mara, now!' },
    { speaker: M, text: 'I’ve got you. Look at me. Not at it. At me.' },
  ],
  sw5_cards: [
    { speaker: N, text: 'That’s them. Four hundred families. Every card’s a debt somebody’s kid inherits.' },
    { speaker: I, text: 'They’re worth sixty grand to Crown’s competition. I’m down three fingers. Do the fucking sum.', when: maimed },
    { speaker: I, text: 'They’re worth sixty grand to the right buyer. I’ve a man who wants paying by Friday.', when: L => !maimed(L) },
    { speaker: N, text: 'Or they burn, and nobody owes anybody.' },
  ],
  sw5_burn: [
    { speaker: M, text: 'Burn them.' },
    { speaker: I, text: 'You’re setting fire to my money.' },
    { speaker: N, text: 'She’s setting fire to four hundred Fridays. Stand back. They go up quick.' },
  ],
  sw5_sell: [
    { speaker: M, text: 'We sell.' },
    { speaker: N, text: 'Then somebody else owns those people now. I hope he’s kinder. He won’t be.' },
    { speaker: I, text: 'He’ll be richer. That’s all anyone is.' },
  ],
  sw5_done: [
    { speaker: NH, text: 'Iggy’s paid. He counted it twice with all ten fingers and complained anyway.' },
    { speaker: M, text: 'I heard it. The siren.' },
    { speaker: NH, text: 'And you fired three charges under it. That’s not nothing, love.' },
  ],
  sw5_done_hand: [
    { speaker: NH, text: 'Luis saved the thumb and the one next to it. Iggy’s asking who pays a powderman with half a hand.' },
    { speaker: M, text: 'We do.' },
    { speaker: NH, text: 'For how long? He isn’t asking me. He’s asking the ceiling. That kind of asking goes somewhere.' },
  ],

  // 6 · Sealed Freight
  sw6_call: [
    { speaker: NP, text: 'The cash doesn’t stay in Vesper. Once a month it leaves as sealed freight. One box, Crown seal, Freight Exchange.' },
    { speaker: NP, text: 'Kian’s worked cranes. There’s a twin box in the yard. He swaps them. You keep the foreman’s eyes on you.' },
    { speaker: M, text: 'And if the foreman looks up?' },
    { speaker: NP, text: 'Then be more interesting than a crane.' },
    { speaker: NP, text: 'Kian said yes. That’s all he said. Go easy on him.', when: miloDead },
  ],
  sw6_start: [
    { speaker: M, text: 'Evening. Manifest has you overweight on rail four. I need eyes on the paperwork.' },
    { speaker: 'FOREMAN', text: 'At this hour? Who sent you, the Authority?' },
    { speaker: KR, text: 'I’m in the cab. Keep him pointed away from me.' },
  ],
  sw6_swapped: [
    { speaker: KR, text: 'It’s on the truck. Twin’s on the rail. Say goodnight to your friend.' },
    { speaker: M, text: 'You’re all in order. Have a quiet shift.' },
    { speaker: 'FOREMAN', text: 'They’re all quiet. That’s what’s wrong with them.' },
  ],
  sw6_caught: [
    { speaker: 'FOREMAN', text: 'Hang on. Who’s in my crane? Who’s in my fucking crane?' },
    { speaker: KR, text: 'It’s on the truck! Go, Mara, go!' },
  ],
  sw6_stranger: [
    { speaker: K, text: 'Mara. Mara, there’s a man in here.' },
    { speaker: 'MAN IN THE BOX', text: 'Water. Please. Three days. Please.' },
    { speaker: M, text: 'Who put you in there?' },
    { speaker: 'MAN IN THE BOX', text: 'Dunn. I was short. Forty dollars. He said I could go with the money, since I loved it so much.' },
    { speaker: K, text: 'He’s seen us. Both of us.' },
  ],
  sw6_dale: [
    { speaker: K, text: 'Mara. There’s a man in here.' },
    { speaker: D, text: 'You. It’s you. Oh God. Oh, thank God.' },
    { speaker: M, text: 'Dale.' },
    { speaker: D, text: 'I told them what you looked like. They said that wasn’t worth a bag. Three days. I’ve been drinking my own piss.' },
    { speaker: K, text: 'He knows you. He knows your face.' },
  ],
  sw6_freed: [
    { speaker: M, text: 'Get his arm. We’re taking him to Luis.' },
    { speaker: K, text: 'Yes. Come on, mate. Up. I’ve got you.' },
  ],
  sw6_shut: [
    { speaker: K, text: 'Mara. What are you doing?' },
    { speaker: M, text: 'He’s seen us.' },
    { speaker: K, text: 'He’s a person!' },
  ],
  sw6_left: [
    { speaker: M, text: 'Somebody opens it at the other end.' },
    { speaker: K, text: 'In a week. He won’t last a week.' },
    { speaker: M, text: 'Get in the truck, Kian.' },
  ],
  sw6_silenced: [
    { speaker: K, text: 'I’m going to be sick.' },
    { speaker: M, text: 'Be sick. Then drive.' },
  ],
  sw6_luis: [
    { speaker: 'LUIS', text: 'Dehydrated, kidneys are angry, two cracked ribs. He’ll live. Who is he?' },
    { speaker: M, text: 'Nobody. He was never here.' },
    { speaker: 'LUIS', text: 'They never are. Go. I’ll say he walked in.' },
  ],
  sw6_done_freed: [
    { speaker: K, text: 'A hundred and sixty thousand dollars. And a guy.' },
    { speaker: M, text: 'The guy cost us. He knows the truck, the yard and our faces.' },
    { speaker: K, text: 'And he’s alive. I can carry that. I couldn’t carry the other thing.' },
  ],
  sw6_done_left: [
    { speaker: K, text: 'I keep hearing him knocking.' },
    { speaker: M, text: 'He wasn’t knocking.' },
    { speaker: K, text: 'No. I know. That’s what I keep hearing.' },
  ],
  sw6_done_shot: [
    { speaker: NH, text: 'A hundred and sixty. Kian isn’t talking to me. What happened in that yard?' },
    { speaker: M, text: 'The box wasn’t empty.' },
    { speaker: NH, text: 'And now it is.' },
    { speaker: M, text: 'Now it is.' },
  ],

  // 7 · Red Ball
  sw7_call: [
    { speaker: NP, text: 'Courier car, Lantern Court, tonight. A whole week of Highwater in the boot, because the Title Desk is under review. That’s us. We did that.' },
    { speaker: NP, text: 'Iggy walked it this afternoon. One driver, no escort. He says it’s clean.' },
    { speaker: NP, text: 'One more thing. A man rang my line an hour ago. No name. He said, “Tell the woman it’s a room with no doors.”', when: freed },
    { speaker: M, text: 'Then we go in ready.', when: freed },
    { speaker: M, text: 'Then we take it.', when: L => !freed(L) },
  ],
  sw7_ambush: [
    { speaker: 'DUNN · LOUDSPEAKER', text: 'Miss Venn. Mr. Cress sends his regards, and his apologies for the venue.' },
    { speaker: K, text: 'Both ends! They’re at both ends!' },
    { speaker: N, text: 'It’s a box. It’s a fucking box. Get down!' },
  ],
  sw7_ambush_warned: [
    { speaker: 'DUNN · LOUDSPEAKER', text: 'Miss Venn. Mr. Cress sends his…' },
    { speaker: M, text: 'Now!' },
    { speaker: N, text: 'Room with no doors. Make one!' },
  ],
  sw7_hit_milo: [
    { speaker: K, text: 'Milo’s down! It’s his stomach, there’s so much…' },
    { speaker: MI, text: 'It doesn’t hurt. Is that bad? Kian, is that bad?' },
    { speaker: M, text: 'Get his legs. Car. Now.' },
  ],
  sw7_hit_nettie: [
    { speaker: K, text: 'Nettie! She’s hit!' },
    { speaker: N, text: 'I’m all right, it’s… oh. No. That’s a lot, isn’t it.' },
    { speaker: M, text: 'Kian, her legs. Car. Now.' },
  ],
  sw7_drive_1: [{ speaker: KB, text: 'Easy on the brakes! Every time you stop it comes through my fingers!' }],
  sw7_drive_milo: [
    { speaker: 'MILO · BACK SEAT', text: 'I’m cold. Kian. Tell my mum I was working. Don’t say what at.' },
    { speaker: KB, text: 'Tell her yourself. Shut up. Tell her yourself.' },
  ],
  sw7_drive_nettie: [{ speaker: 'NETTIE · BACK SEAT', text: 'Iggy walked that route. Think about that. I can’t. I’m busy.' }],
  sw7_dies: [
    { speaker: KB, text: 'Milo. Milo. Mara, stop the car.' },
    { speaker: M, text: 'We’re two minutes out.' },
    { speaker: KB, text: 'Stop the car. There’s no point. Stop the fucking car.' },
  ],
  sw7_luis: [
    { speaker: 'LUIS', text: 'On the table. Pressure there. Don’t tell me how it happened. Tell me how long ago.' },
    { speaker: M, text: 'Twelve minutes.' },
    { speaker: 'LUIS', text: 'Then get out of my light.' },
  ],
  sw7_burn: [
    { speaker: M, text: 'There was no money. There was never a car.' },
    { speaker: K, text: 'Who knew? Who knew where we’d be?' },
    { speaker: M, text: 'Five of us. One of us walked the route.' },
  ],
  sw7_done: [
    { speaker: NH, text: 'I’ve a hole in me the size of a coin and Luis says I’m lucky. I don’t feel lucky. I feel told.', when: L => L.nettieHit },
    { speaker: NH, text: 'Luis says Milo keeps the spleen and loses the summer. Somebody sold us, Mara.', when: L => !L.nettieHit },
    { speaker: M, text: 'I know who walked the route.' },
    { speaker: NH, text: 'Knowing isn’t reading it. There’s a place that’ll have it written down. You used to work there.' },
  ],
  sw7_done_dead: [
    { speaker: K, text: 'I took his mum the jacket. She asked what he was working at.' },
    { speaker: M, text: 'What did you say?' },
    { speaker: K, text: 'Nights. I said he was working nights.' },
    { speaker: NH, text: 'Somebody sold us. There’s a place that’ll have it written down. Mara used to work there.' },
  ],

  // 8 · The File
  sw8_call: [
    { speaker: NP, text: 'The police and Crown’s security share an index. Cress pays for the lines, so he reads what he likes.' },
    { speaker: NP, text: 'There’s a public terminal in the Dispatch Archive that still reaches it, if you’ve a staff login from before they changed the system.' },
    { speaker: M, text: 'I had one. In eighty-nine.' },
    { speaker: NP, text: 'I know. I tested that line the night of the flood. Somebody was still logged in at midnight. That was you.' },
    { speaker: M, text: 'I’ll go and see what they wrote.' },
  ],
  sw8_sit: [{ speaker: M, text: 'Runner seven. Christ. It still knows me.' }],
  sw8_source_hand: [
    { speaker: M, text: 'Source four-four-seven-one. Blasting. Lost three fingers on their work.' },
    { speaker: M, text: 'Iggy.' },
    { speaker: M, text: '“Not to be protected in the field.” He sold us, and they shot at him anyway.' },
  ],
  sw8_source_cards: [
    { speaker: M, text: 'Source four-four-seven-one. Blasting. “Says they burned his share for strangers.”' },
    { speaker: M, text: 'Iggy. Over the cards.' },
  ],
  sw8_source_debt: [
    { speaker: M, text: 'Source four-four-seven-one. Blasting. Owes the quarry lenders. “We bought the paper.”' },
    { speaker: M, text: 'Iggy. They didn’t even pay him. They just bought his debt.' },
  ],
  sw8_raid: [
    { speaker: K, text: 'Mara, don’t go up. The door’s off. They’ve been through everything.' },
    { speaker: M, text: 'Who?' },
    { speaker: K, text: 'Suits and a crowbar. They took the photos off the wall. Just the photos.' },
    { speaker: M, text: 'It was Iggy.' },
    { speaker: K, text: 'He stood next to me at Lantern Court. He lit my cigarette.' },
  ],
  sw8_page: [{ speaker: 'NETTIE · PAGER', text: 'Not Flat 4. My door. Bring nothing you can’t run with.' }],
  sw8_done: [
    { speaker: N, text: 'Thirty thousand. My go-bag. It’s been in the washhouse ceiling since the letter came.' },
    { speaker: N, text: 'You wiped a line off that file. Which?', when: L => L.erased > 0 },
    { speaker: M, text: 'The one I couldn’t read twice.', when: L => L.erased > 0 },
    { speaker: N, text: 'Cress is done with Iggy now. A source they’ve burned is just a man who knows things.' },
    { speaker: M, text: 'Where?' },
    { speaker: N, text: 'The file said. The Brine slip. The usual.' },
  ],

  // 9 · Gaff
  sw9_call: [
    { speaker: NP, text: 'Dunn has him at the old ship-repair shed on the Brine slip. Four men. I heard them order chain.' },
    { speaker: K, text: 'Good. Let them.' },
    { speaker: NP, text: 'He knows the vault, Kian. And nobody gets left on a hook. Not even him.' },
    { speaker: M, text: 'We’re not going for him. We’re going for what he knows.' },
    { speaker: NP, text: 'Tell yourself whatever gets you through the door. There’s a fuel dock. Give them a fire to look at.' },
  ],
  sw9_blow: [
    { speaker: 'DUNN’S MAN', text: 'The fucking dock’s gone up! You two, with me!' },
    { speaker: NR, text: 'Two went. Two stayed. Go.' },
  ],
  sw9_room_hand: [
    { speaker: I, text: 'Dispatch girl. Don’t look at the shoulder. Look at the hand. You did the hand.' },
    { speaker: M, text: 'You sold us for it.' },
    { speaker: I, text: 'Five hundred a week, for a man who can’t hold a detonator. What was I going to do, Mara? Teach?' },
  ],
  sw9_room_cards: [
    { speaker: I, text: 'Dispatch girl. Come to burn something else of mine?' },
    { speaker: M, text: 'You sold us over index cards.' },
    { speaker: I, text: 'I sold you over sixty grand. I had a man who breaks legs waiting on it. You gave it to strangers.' },
  ],
  sw9_room_debt: [
    { speaker: I, text: 'Dispatch girl. You read the file, then.' },
    { speaker: M, text: 'They bought your debt, and you gave them a kid’s stomach for it.' },
    { speaker: I, text: 'They said nobody would be hurt. I know. Everybody says that.' },
  ],
  sw9_cut: [
    { speaker: M, text: 'Kian. Get under him. I’m cutting the chain.' },
    { speaker: K, text: 'After what he…' },
    { speaker: M, text: 'Get under him!' },
    { speaker: I, text: 'Oh God. Don’t lift, don’t… aah!' },
  ],
  sw9_ask: [
    { speaker: I, text: 'Not like this. Mara. Not hanging. Don’t leave me up for them to come back to.' },
    { speaker: K, text: 'Mara…' },
  ],
  sw9_hung: [
    { speaker: M, text: 'You chose who you worked for.' },
    { speaker: I, text: 'Mara. Mara! Mara!' },
    { speaker: K, text: 'He’s still shouting.' },
    { speaker: M, text: 'He’ll stop.' },
  ],
  sw9_finished: [
    { speaker: K, text: 'Jesus. Jesus Christ.' },
    { speaker: M, text: 'That was the kind thing. Don’t ever ask me to be kind again.' },
  ],
  sw9_dies: [
    { speaker: K, text: 'He’s gone slack. Mara, he’s stopped.' },
    { speaker: M, text: 'Put him down.' },
    { speaker: K, text: 'We carried him all this way.' },
    { speaker: M, text: 'Put him down, Kian.' },
  ],
  sw9_loaded: [
    { speaker: I, text: 'The vault floods. Lower gallery. High tide’s the last lock. Nobody told you that.' },
    { speaker: M, text: 'Keep talking. That’s what’s keeping you in this car.' },
  ],
  sw9_done_carried: [
    { speaker: N, text: 'Luis has him. Shoulder’s wrecked. He’ll never lift that arm.' },
    { speaker: K, text: 'Why did we do that? Honestly. Why?' },
    { speaker: M, text: 'Because he can still fire a board with one hand. And because of the hook.' },
    { speaker: N, text: 'Mostly the hook.' },
  ],
  sw9_done_hung: [
    { speaker: N, text: 'You left him.' },
    { speaker: M, text: 'Yes.' },
    { speaker: N, text: 'I don’t know what I’d have done. Don’t tell me how he sounded.' },
  ],
  sw9_done_finished: [
    { speaker: N, text: 'Is he…?' },
    { speaker: M, text: 'It’s finished.' },
    { speaker: N, text: 'Then there’s no powderman for the vault. It’ll be your hands, love. And fireworks instead of a siren. Small mercy.' },
  ],

  // 10 · Slack Water
  sw10_call: [
    { speaker: NP, text: 'Founders’ eve. The whole city’s on the terrace watching Crown set fire to the sky. Skeleton staff at the Title Office.' },
    { speaker: NP, text: 'Everything we took went through that vault, and so did everything we didn’t. Bearer certificates. The real subscription ledgers.' },
    { speaker: NP, text: 'The lower gallery floods at high water. That’s their last lock. So we go at slack water, when the tide’s doing nothing at all.' },
    { speaker: M, text: 'Who’s left?' },
    { speaker: NP, text: 'Me, you, Kian and the boy.', when: miloAlive },
    { speaker: NP, text: 'Me, you, Kian, and a one-armed traitor on a radio.', when: L => !miloAlive(L) && L.iggyFate === 'carried' },
    { speaker: NP, text: 'Me, you and Kian. That’s who’s left.', when: L => !miloAlive(L) && L.iggyFate !== 'carried' },
    { speaker: M, text: 'Then that’s who goes.' },
  ],
  sw10_start: [{ speaker: N, text: 'Pole, then the phone, then the pipe, then the bang, then the lift. Everything you’ve learned, once more, in order.' }],
  sw10_wire: [{ speaker: N, text: 'That hum is the gallery alarm. I’ve bridged it. As far as the desk knows, that door’s still shut.' }],
  sw10_post: [
    { speaker: M, text: 'The guard’s walking to the parade stand. Dunn just sent him.' },
    { speaker: K, text: 'Dunn’s going to love that.' },
    { speaker: M, text: 'Dunn’s going to read about it.' },
  ],
  sw10_found: [
    { speaker: M, text: 'Gallery lock. Old iron. That’ll go.' },
    { speaker: N, text: 'Then make it go. Tide’s at the mark.' },
  ],
  sw10_iggy_fires: [{ speaker: 'IGGY · RADIO', text: 'Dispatch girl. Stand clear of my door. Wait for the big one… now.' }],
  sw10_mara_fires: [{ speaker: N, text: 'No powderman. Your hands. Fire under the bursts and nobody on that terrace hears a thing.' }],
  sw10_heard: [{ speaker: K, text: 'That was between bursts! Somebody heard that!' }],
  sw10_choice: [
    { speaker: N, text: 'Water’s in the gallery. One case fits the conduit before it shuts. One.' },
    { speaker: K, text: 'The certificates. That’s nine hundred thousand. That’s all of us, forever.' },
    { speaker: N, text: 'Or the ledgers. Every name they robbed, in Crown’s own hand. Four hundred families keep their front doors.' },
  ],
  sw10_sluice_milo: [
    { speaker: MI, text: 'I’ve got the wheel! Me and Nettie, we’ve got it. Go!' },
    { speaker: N, text: 'It takes two. I said it’d take two. Go on, we’re right behind you!' },
  ],
  sw10_sluice_iggy: [
    { speaker: 'IGGY · RADIO', text: 'Outer door’s off its hinges. That’s your minute. It’s all I’ve got left to sell.' },
    { speaker: N, text: 'That’s enough. I can leave the wheel. Go, I’m coming!' },
  ],
  sw10_sluice_alone: [
    { speaker: N, text: 'The wheel wants two. There’s one of me.' },
    { speaker: M, text: 'Nettie. Leave it. Come on!' },
    { speaker: N, text: 'If I leave it you both drown in a pipe. Thirty years I kept other people’s lines open, love. Go.' },
    { speaker: K, text: 'Nettie!' },
    { speaker: N, text: 'Slack water, Mara. It never lasts.' },
  ],
  sw10_door_milo: [
    { speaker: M, text: 'Mrs. Reyes. This is from the people he worked nights with.' },
    { speaker: 'MILO’S MOTHER', text: 'What nights? What work? Who are you?' },
    { speaker: M, text: 'Nobody. He was good at it.' },
  ],
  sw10_door_nettie: [
    { speaker: M, text: 'It’s still warm in here. She left the radio on.' },
    { speaker: K, text: 'Forty pairs. She said thirty-nine of them were people ruining their lives.' },
    { speaker: M, text: 'Leave it on.' },
  ],
  sw10_door_dale: [
    { speaker: 'MRS. FINCH', text: 'Dale’s not here. Dale’s dead. If you’re from Crown, I’ve nothing left.' },
    { speaker: M, text: 'I’m not from Crown. This was his. From the Friday route.' },
    { speaker: 'MRS. FINCH', text: 'He hated that route.' },
    { speaker: M, text: 'I know.' },
  ],
  sw10_end_bearer: [
    { speaker: K, text: 'Nine hundred thousand dollars.' },
    { speaker: M, text: 'Count the people instead.' },
    { speaker: K, text: 'I don’t want to.' },
    { speaker: M, text: 'No. Me neither. That’s the price. We paid it, and we’re rich.' },
  ],
  sw10_end_ledgers: [
    { speaker: K, text: 'We could have had nine hundred grand.' },
    { speaker: M, text: 'We’ve got four hundred names in Crown’s own handwriting. Ada reads the first page on air Monday.' },
    { speaker: K, text: 'And us?' },
    { speaker: M, text: 'We’re broke, we’re alive, and nobody on that list owes anybody. I’ll take it.' },
  ],
};

/** The lines of a scene as this crew's history speaks them. */
export function slackScene(scene: string, ledger: SlackLedger): { speaker: string; text: string }[] {
  return (SLACK_SCRIPT[scene] ?? []).filter(line => !line.when || line.when(ledger)).map(({ speaker, text }) => ({ speaker, text }));
}

/** The recorded takes of a scene that this crew's history speaks, in order (scripts/master-slack-water.py). */
export function slackTakes(scene: string, ledger: SlackLedger): { name: string; file: string; turns: StreetJobTurn[] }[] {
  const lines = SLACK_SCRIPT[scene] ?? [];
  return (SLACK_TAKE_DATA[scene] ?? []).filter(([, first]) => { const when = lines[first]?.when; return !!lines[first] && (!when || when(ledger)); })
    .map(([name, first, ...times]) => ({ name, file: 'audio/slack-water/' + name + '.ogg',
      turns: Array.from({ length: times.length / 2 }, (_, i) => ({ speaker: lines[first + i].speaker, text: lines[first + i].text, start: times[2 * i], end: times[2 * i + 1] })) }));
}
