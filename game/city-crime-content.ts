import type { CityDistrictId } from './city-content';

/** Repeatable street stories. These never replace campaign evidence or named contacts. */
export type CrimeFamily = 'pickpocket' | 'snatch' | 'mugging' | 'extortion' | 'vehicle' | 'escort'
  | 'evidence' | 'deal' | 'gang-clash' | 'vandalism' | 'scam' | 'aftermath';

export interface CrimeGang {
  id: string;
  /** Parent faction. The crew, not everyone affiliated with the faction, commits these crimes. */
  name: string;
  crew: string;
  description: string;
  color: number;
  districts: readonly CityDistrictId[];
  methods: readonly CrimeFamily[];
}

export interface CrimeDefinition {
  id: string;
  title: string;
  family: CrimeFamily;
  gangs: readonly string[];
  districts: readonly CityDistrictId[];
  /** Optional public landmarks: venue-specific stories must stay within their neighborhood. */
  sites?: readonly string[];
  weight: number;
  danger: 1 | 2 | 3;
  playerTargetChance: number;
  amount: readonly [number, number];
  telegraph: string;
  description: string;
  demand: string;
  success: string;
  failure: string;
  barks: readonly string[];
}

const BW: CityDistrictId = 'breakwater', LW: CityDistrictId = 'low-ward', SY: CityDistrictId = 'switchyard';
const MC: CityDistrictId = 'municipal-core', CH: CityDistrictId = 'crown-hill', BG: CityDistrictId = 'blackglass';

export const CRIME_GANGS: readonly CrimeGang[] = [
  {
    id: 'hookline', name: 'Breakwater', crew: 'Hookline Collectors', color: 0x687650,
    description: 'Dock debt collectors in cream bands and green work coats. They remember who paid a funeral bill, then keep charging for the favor. Ordinary dockers and Inez’s story crew are separate people.',
    districts: [BW, LW, SY], methods: ['snatch', 'mugging', 'extortion', 'vehicle', 'escort', 'deal', 'gang-clash'],
  },
  {
    id: 'velvet-ledger', name: 'Glass Saints', crew: 'Velvet Ledger', color: 0xa875b7,
    description: 'Venue collectors who turn access, discretion and unpaid favors into a ledger. A violet coat comes with a polite opening and a personal threat. The performers and bar staff do not work for this crew.',
    districts: [BG, CH, MC], methods: ['snatch', 'extortion', 'escort', 'evidence', 'deal', 'gang-clash', 'vandalism', 'scam'],
  },
  {
    id: 'spur-dogs', name: 'Switchyard fringe', crew: 'Spur Dogs', color: 0xb97a4c,
    description: 'A breakaway theft crew in patched canvas. They call missing tools survival; the mechanic who needed them calls it a lost shift. Reva’s volunteers, repair workers and mutual-aid network are not this gang.',
    districts: [SY, LW, BW], methods: ['snatch', 'mugging', 'extortion', 'vehicle', 'deal', 'gang-clash', 'vandalism'],
  },
  {
    id: 'gilt-security', name: 'Crown Company', crew: 'Gilt Security', color: 0xc8b783,
    description: 'Private subcontractors who make a threat sound like an administrative charge. Pale coats and gold trim keep the company respectable from a distance. Crown’s clerks and other civilian employees remain civilians.',
    districts: [CH, LW, MC, BW, SY], methods: ['snatch', 'extortion', 'vehicle', 'escort', 'evidence', 'gang-clash'],
  },
  {
    id: 'after-hours', name: 'Blue Room', crew: 'After-Hours Detail', color: 0x708baf,
    description: 'A corrupt plainclothes collection network that borrows municipal authority for private debts. It is distinct from ordinary patrol officers and honest dispatch. Its favors never erase the wanted system.',
    districts: [MC, BG, CH], methods: ['mugging', 'extortion', 'escort', 'evidence', 'gang-clash', 'scam'],
  },
  {
    id: 'cutwater', name: 'Unaffiliated', crew: 'Cutwater', color: 0x9a8d78,
    description: 'Small partnerships of pocket thieves, runners and confidence artists. They share a reputation, not a mastermind. Most prefer a distraction and an exit to finding out how a fight ends.',
    districts: [BW, LW, SY, MC, CH, BG],
    methods: ['pickpocket', 'snatch', 'mugging', 'extortion', 'vehicle', 'deal', 'gang-clash', 'vandalism', 'scam', 'aftermath'],
  },
];

/** Four authored situations per family; variation never substitutes for distinct writing. */
export const CRIME_DEFINITIONS: readonly CrimeDefinition[] = [
  // Pocket thieves need a readable approach before a cash transfer is possible.
  {
    id: 'ferry-crush', title: 'Ferry Crush', family: 'pickpocket', gangs: ['cutwater'], districts: [BW], sites: ['ferry-terminal'],
    weight: 1.3, danger: 1, playerTargetChance: .6, amount: [18, 65],
    telegraph: 'A stranger keeps finding a reason to brush past a coat pocket.',
    description: 'The ferry crowd is moving. One person is watching wallets instead of the boarding gate.',
    demand: 'Easy. Everybody’s trying to get through.',
    success: 'The commuter checks their pockets and starts breathing again.',
    failure: 'The thief disappears with someone’s crossing money.',
    barks: ['Sorry. Tight squeeze.', 'That one. Green bag. They’re not getting on the ferry.', 'I need that money to get home, you prick.'],
  },
  {
    id: 'market-elbow', title: 'Market Elbow', family: 'pickpocket', gangs: ['cutwater'], districts: [LW], sites: ['canal-market'],
    weight: 1.2, danger: 1, playerTargetChance: .55, amount: [14, 58],
    telegraph: 'An apology comes before the collision. A hand follows it.',
    description: 'A practiced shoulder bump gives a pocket thief an excuse to stay close to the market shoppers.',
    demand: 'Didn’t see you there. No harm done.',
    success: 'The market regular pulls their coat closed and points the thief out.',
    failure: 'The missing cash leaves a customer counting what they can put back.',
    barks: ['Watch the eggs. Watch the eggs.', 'Your hand wasn’t anywhere near the eggs.', 'All right, all right. Let go of my sleeve.'],
  },
  {
    id: 'last-bus', title: 'Last Bus', family: 'pickpocket', gangs: ['cutwater'], districts: [MC], sites: ['civic-hall'],
    weight: 1.1, danger: 1, playerTargetChance: .45, amount: [12, 48],
    telegraph: 'Someone offers to pick up loose change while watching another pocket.',
    description: 'A helpful stranger has picked the bus stop because everyone is looking toward the road.',
    demand: 'You dropped something. Here, let me.',
    success: 'The passenger counts their fare twice. The bus can be somebody else’s problem.',
    failure: 'A passenger has a handful of change and no notes left.',
    barks: ['Is that your quarter?', 'My wallet was here a second ago.', 'Don’t tell me to calm down. I’m two transfers from home.'],
  },
  {
    id: 'velvet-rope', title: 'Velvet Rope', family: 'pickpocket', gangs: ['cutwater'], districts: [BG], sites: ['blackglass-palace', 'lantern-court'],
    weight: 1.15, danger: 1, playerTargetChance: .5, amount: [22, 82],
    telegraph: 'A friendly queue-mate keeps getting closer than the conversation needs.',
    description: 'A pocket thief is working the people waiting outside the clubs. The door staff are watching the entrance.',
    demand: 'First time here? Stick with me.',
    success: 'The false friend runs out of conversation.',
    failure: 'The queue closes around the space where the thief was standing.',
    barks: ['I know the guy on the door.', 'Funny. The guy on the door doesn’t know you.', 'Check your coat, sweetheart. Now.'],
  },

  // Snatch theft has a visible runner and a recoverable street stake, never mission evidence.
  {
    id: 'pay-envelope', title: 'Pay Envelope', family: 'snatch', gangs: ['hookline'], districts: [BW], sites: ['ship-repair', 'rook-venn'],
    weight: 1.1, danger: 2, playerTargetChance: .15, amount: [35, 120],
    telegraph: 'A collector takes an envelope. The worker reaches for it and gets pushed away.',
    description: 'The collector calls it a debt. The loader says that envelope has already been counted against the same debt twice.',
    demand: 'Dock business. Keep walking.',
    success: 'For once, the envelope stops changing hands.',
    failure: 'Another shift ends with somebody else carrying the wages.',
    barks: ['I paid you Friday.', 'And it’s not Friday anymore.', 'That’s the rent. You know damn well it is.'],
  },
  {
    id: 'record-bag', title: 'Record Bag', family: 'snatch', gangs: ['cutwater'], districts: [BG], sites: ['blue-hour-arcade'],
    weight: 1.2, danger: 1, playerTargetChance: .25, amount: [24, 88],
    telegraph: 'A bag changes hands without permission. Its owner shouts after the runner.',
    description: 'A thief has grabbed a record-shop worker’s small takings. The empty sleeves are less valuable than the night’s pay.',
    demand: 'They were just lying there.',
    success: 'The shop worker can stop apologizing for the noise.',
    failure: 'The worker stares at an empty hand and an unpaid shift.',
    barks: ['Hey! That bag is mine!', 'Keep the records. Give me the envelope.', 'I just worked nine hours for that.'],
  },
  {
    id: 'courier-satchel', title: 'Courier Satchel', family: 'snatch', gangs: ['gilt-security'], districts: [MC, CH], sites: ['dispatch-archive', 'title-office'],
    weight: .95, danger: 2, playerTargetChance: .15, amount: [30, 100],
    telegraph: 'A suited runner walks off with an envelope while a courier protests.',
    description: 'A temporary courier’s expenses are being taken with a stack of routine copies. Nobody is interested in the paperwork.',
    demand: 'Company property. Take it up with the office.',
    success: 'The courier gets a chance to finish the shift on their own terms.',
    failure: 'The company’s representative keeps walking. The courier keeps the bill.',
    barks: ['The copies are theirs. The money’s mine.', 'You can fill in a claim.', 'With what bus fare, asshole?'],
  },
  {
    id: 'pawn-ticket', title: 'Pawn Ticket', family: 'snatch', gangs: ['cutwater'], districts: [CH, LW],
    weight: 1, danger: 1, playerTargetChance: .2, amount: [28, 95],
    telegraph: 'A resident clutches a paper pawn ticket and points at a departing thief.',
    description: 'The cash for a pawn redemption has gone. The ticket is still in its owner’s hand, which makes it worse.',
    demand: 'Never seen you before in my life.',
    success: 'The resident folds the ticket carefully, as though it can still mean something.',
    failure: 'The ticket goes back into an empty wallet.',
    barks: ['The money. I don’t care about the wallet.', 'It was my mother’s. I was getting it back today.', 'Somebody stop them!'],
  },

  // Direct robbery remains optional to approach and has a full warning window.
  {
    id: 'pier-toll', title: 'Pier Toll', family: 'mugging', gangs: ['hookline'], districts: [BW], sites: ['ferry-terminal', 'ship-repair'],
    weight: .9, danger: 2, playerTargetChance: 1, amount: [35, 100],
    telegraph: 'A collector steps forward with an open palm and no interest in introductions.',
    description: 'A public pier has acquired a private toll, according to the person standing in the way.',
    demand: 'Pier maintenance. Cash. Then we both get on with our day.',
    success: 'The pier is public again, at least for the moment.',
    failure: 'The collector pockets another invented maintenance fee.',
    barks: ['You see a sign saying free?', 'I see a public street.', 'Don’t make this expensive.'],
  },
  {
    id: 'wrong-turn', title: 'Wrong Turn', family: 'mugging', gangs: ['cutwater', 'spur-dogs'], districts: [LW, SY],
    weight: .85, danger: 3, playerTargetChance: 1, amount: [40, 125],
    telegraph: 'A stranger turns across a passerby’s path and asks them to stop.',
    description: 'An ordinary side street has become a private conversation that nobody agreed to have.',
    demand: 'Wallet money. Keep the pictures. We’re being reasonable.',
    success: 'The robber finds somewhere else to stand.',
    failure: 'The stranger leaves somebody with a lighter pocket and a familiar route they no longer like.',
    barks: ['Hold up. Just a second.', 'There’s a whole street behind you.', 'Nobody needs to get hurt over this.'],
  },
  {
    id: 'last-fare', title: 'Last Fare', family: 'mugging', gangs: ['cutwater'], districts: [MC, BG],
    weight: .85, danger: 2, playerTargetChance: 1, amount: [25, 85],
    telegraph: 'A request for bus fare becomes a demand as soon as someone stops.',
    description: 'The stranded-rider story stops halfway through. The stranger no longer seems interested in catching a bus.',
    demand: 'Let’s make it simple. You’ve got cash. I need it.',
    success: 'The supposed passenger stops asking for a ride.',
    failure: 'The fare story buys another small, ugly payment.',
    barks: ['My sister’s waiting. I only need—', 'Actually, give me the lot.', 'You could’ve just said no and kept walking.'],
  },
  {
    id: 'pocket-tax', title: 'Pocket Tax', family: 'mugging', gangs: ['after-hours'], districts: [MC, BG],
    weight: .65, danger: 3, playerTargetChance: 1, amount: [45, 140],
    telegraph: 'A plainclothes collector describes a cash demand as municipal business.',
    description: 'There is no receipt, no posted fee and no reason this charge should be settled on the sidewalk.',
    demand: 'Street assessment. Pay it now and you won’t have to hear about it again.',
    success: 'The private assessment ends without becoming public policy.',
    failure: 'The money disappears into an ordinary coat pocket.',
    barks: ['You want a badge number or a quiet afternoon?', 'I want a receipt.', 'Then you should’ve gone to the office.'],
  },

  // Collection scenes can target a local or, within victim protection, Mara.
  {
    id: 'shutter-money', title: 'Shutter Money', family: 'extortion', gangs: ['hookline'], districts: [LW, BW],
    weight: 1.1, danger: 2, playerTargetChance: .1, amount: [30, 90],
    telegraph: 'A shopkeeper tries to close. The collector puts a foot in the conversation.',
    description: 'Today’s payment has become tomorrow’s payment, and the shopkeeper is out of polite ways to say it.',
    demand: 'One envelope and that shutter stays in one piece.',
    success: 'The shopkeeper can finish closing without an audience.',
    failure: 'The collector leaves the next due date hanging in the air.',
    barks: ['You were here yesterday.', 'Yesterday had its own problems.', 'I sell bread. Where do you think it comes from?'],
  },
  {
    id: 'stall-rental', title: 'Stall Rental', family: 'extortion', gangs: ['cutwater'], districts: [LW], sites: ['canal-market'],
    weight: 1.2, danger: 1, playerTargetChance: .05, amount: [15, 60],
    telegraph: 'A stranger with an empty clipboard asks a vendor for pavement rent.',
    description: 'Nobody at the market recognizes the new landlord. The landlord does not want to answer questions.',
    demand: 'Trading fee. Cash saves us both the paperwork.',
    success: 'The market’s imaginary landlord loses a tenant.',
    failure: 'Another stall pays rent to somebody who owns nothing.',
    barks: ['Who sent you?', 'Management.', 'Management’s my aunt. She’s standing behind you.'],
  },
  {
    id: 'loading-fee', title: 'Loading Fee', family: 'extortion', gangs: ['spur-dogs'], districts: [SY], sites: ['freight-exchange', 'scrapworks'],
    weight: 1, danger: 2, playerTargetChance: .1, amount: [30, 105],
    telegraph: 'A worker is being asked to pay for the right to cross the loading court.',
    description: 'The crew calls it keeping the yard safe. The worker asks why the yard only feels dangerous when they arrive.',
    demand: 'Use our court, pay our rate.',
    success: 'The worker gets a clear stretch of pavement back.',
    failure: 'The day’s wages acquire another deduction.',
    barks: ['I’ve worked here twelve years.', 'Then you know how it goes.', 'Yeah. I keep working and you keep showing up.'],
  },
  {
    id: 'broken-window', title: 'Broken Window', family: 'extortion', gangs: ['velvet-ledger'], districts: [BG], sites: ['blackglass-palace', 'lantern-court'],
    weight: .95, danger: 2, playerTargetChance: .1, amount: [35, 115],
    telegraph: 'A neatly dressed collector gestures at old damage as if it were an invoice.',
    description: 'The cleaner is being billed for preventing the sort of trouble the collector keeps describing.',
    demand: 'A small contribution. Glass is expensive.',
    success: 'The cleaner returns to the work they were actually paid to do.',
    failure: 'The protection pitch survives another broken promise.',
    barks: ['That window broke last winter.', 'Then you know what these things cost.', 'I know who was standing here last winter, too.'],
  },

  // Vehicle actors use an eligible ordinary parked vehicle, never an occupied or mission car.
  {
    id: 'alarm-in-the-rain', title: 'The Car Alarm', family: 'vehicle', gangs: ['cutwater'], districts: [CH, BG],
    weight: 1, danger: 2, playerTargetChance: 0, amount: [35, 95],
    telegraph: 'An owner shouts as a stranger moves toward a parked car.',
    description: 'The thief wants the car. The owner is close enough to see it happen and too frightened to get closer.',
    demand: 'Mind your own ride.',
    success: 'The owner is left with a car and a shaking set of hands.',
    failure: 'The owner watches their ride leave without them.',
    barks: ['That’s my car!', 'Then stop leaving it out here.', 'Somebody help. Please.'],
  },
  {
    id: 'borrowed-plates', title: 'Borrowed Plates', family: 'vehicle', gangs: ['spur-dogs'], districts: [SY], sites: ['union-garage', 'scrapworks'],
    weight: .95, danger: 2, playerTargetChance: 0, amount: [30, 90],
    telegraph: 'A mechanic recognizes a stranger reaching for a car that is not theirs.',
    description: 'The thief says a friend sent them. The mechanic has heard the same friend’s name three times this month.',
    demand: 'Owner asked me to move it. Don’t complicate things.',
    success: 'The mechanic can stop arguing with an imaginary owner.',
    failure: 'Another car leaves on a story that sounded wrong from the start.',
    barks: ['Who gave you the keys?', 'A friend.', 'Your friend owes half the fucking street.'],
  },
  {
    id: 'tool-van', title: 'Working Wheels', family: 'vehicle', gangs: ['hookline', 'spur-dogs'], districts: [BW, SY], sites: ['ship-repair', 'rook-venn', 'union-garage', 'freight-exchange'],
    weight: .9, danger: 3, playerTargetChance: 0, amount: [45, 125],
    telegraph: 'A collector circles a work vehicle while its owner insists the debt is somebody else’s.',
    description: 'The crew calls the parked vehicle security. Its owner calls it the only way to earn a living.',
    demand: 'We’re holding this until the account’s settled.',
    success: 'The worker keeps the means to turn up tomorrow.',
    failure: 'A private debt takes somebody else’s working day with it.',
    barks: ['That’s my livelihood.', 'Then you’ll want it back.', 'I don’t owe you a damn thing.'],
  },
  {
    id: 'lot-attendant', title: 'Lot Attendant', family: 'vehicle', gangs: ['gilt-security'], districts: [CH, MC],
    weight: .8, danger: 2, playerTargetChance: 0, amount: [35, 110],
    telegraph: 'A supposed attendant waves an owner away from their own parked car.',
    description: 'A private collection crew has arrived before any legitimate explanation of the supposed release fee.',
    demand: 'The vehicle stays with us until the balance is paid.',
    success: 'The attendant’s authority ends at the curb.',
    failure: 'The paperwork story leaves a real person without a ride.',
    barks: ['Show me the notice.', 'You’re receiving notice now.', 'You’re just stealing it in a nicer jacket.'],
  },

  // Locals need a short, physical route out of pressure, not another cross-city job.
  {
    id: 'worker-walkout', title: 'Worker Walkout', family: 'escort', gangs: ['velvet-ledger'], districts: [BG], sites: ['blackglass-palace', 'lantern-court'],
    weight: 1, danger: 2, playerTargetChance: 0, amount: [20, 65],
    telegraph: 'A venue worker says the shift is over. A collector says they decide that.',
    description: 'The worker has already chosen to leave. What they need is enough space to do it.',
    demand: 'You walk now, you owe for the whole night.',
    success: 'The worker gets to leave a shift without owing another one.',
    failure: 'The collector makes leaving work sound like breaking a promise.',
    barks: ['My bus is here.', 'Your bus can wait.', 'I’m not asking your permission.'],
  },
  {
    id: 'witness-at-phone', title: 'Witness at the Phone', family: 'escort', gangs: ['after-hours'], districts: [MC], sites: ['dispatch-archive', 'vesper-radio'],
    weight: .85, danger: 3, playerTargetChance: 0, amount: [20, 70],
    telegraph: 'Someone trying to reach a friend is told to put the receiver down.',
    description: 'A local witness wants to leave a bad street encounter behind. A plainclothes collector is making that difficult.',
    demand: 'Conversation’s over. Put it down.',
    success: 'The witness gets away with their own version of what happened.',
    failure: 'The caller goes quiet before the conversation is finished.',
    barks: ['I’m just calling my sister.', 'Then tell her you’re fine.', 'Let me tell her myself.'],
  },
  {
    id: 'debt-runner', title: 'Debt Runner', family: 'escort', gangs: ['hookline'], districts: [LW, BW],
    weight: 1, danger: 2, playerTargetChance: 0, amount: [25, 80],
    telegraph: 'A debtor keeps backing away. The collector keeps matching the distance.',
    description: 'The debtor says they paid once. The collector says being difficult costs extra.',
    demand: 'We’re not finished talking about the interest.',
    success: 'The debtor gets a street corner’s worth of breathing room.',
    failure: 'The collector finds another reason the account is never closed.',
    barks: ['You counted it in front of me.', 'I counted what you brought.', 'That was everything. You know it was everything.'],
  },
  {
    id: 'locked-gate', title: 'The Gate Argument', family: 'escort', gangs: ['gilt-security'], districts: [SY, BW], sites: ['freight-exchange', 'ship-repair'],
    weight: .9, danger: 2, playerTargetChance: 0, amount: [20, 70],
    telegraph: 'A contractor corners a shift worker at the service entrance.',
    description: 'The entrance is open. The guard is trying to make a person feel that it is not.',
    demand: 'You wait until somebody clears you.',
    success: 'The worker gets beyond the argument and back to their day.',
    failure: 'The contractor wins a few more minutes of someone else’s life.',
    barks: ['I’ve got my card right here.', 'That’s yesterday’s card.', 'It’s a photograph of me, you miserable bastard.'],
  },

  // These are local records. None are campaign-critical evidence or revelations.
  {
    id: 'carbon-in-gutter', title: 'Carbon in the Gutter', family: 'evidence', gangs: ['gilt-security'], districts: [MC], sites: ['dispatch-archive', 'civic-hall'],
    weight: 1, danger: 2, playerTargetChance: 0, amount: [15, 55],
    telegraph: 'Duplicate receipts scatter while a fixer tells a clerk to leave them.',
    description: 'The clerk kept copies of a disputed local charge. A contractor would prefer there were fewer copies.',
    demand: 'Those pages belong to the company.',
    success: 'The local record survives the person who wanted it gone.',
    failure: 'Another small dispute loses its paper trail.',
    barks: ['Pink copy’s mine.', 'All copies are ours.', 'Then you shouldn’t have made me sign for one.'],
  },
  {
    id: 'envelope-drop', title: 'Envelope Drop', family: 'evidence', gangs: ['after-hours'], districts: [CH, MC], sites: ['crown-headquarters', 'title-office', 'civic-hall'],
    weight: .8, danger: 2, playerTargetChance: 0, amount: [25, 75],
    telegraph: 'A discreet handoff turns into a loud argument over a receipt.',
    description: 'The office courier wants proof of delivery. The intermediary seems to think payment is proof enough.',
    demand: 'Leave the slip. You didn’t see anything worth remembering.',
    success: 'A routine delivery keeps a record somebody wanted missing.',
    failure: 'The courier is left with a verbal assurance and no receipt.',
    barks: ['My boss needs a signature.', 'Your boss knows who I am.', 'Then signing should be easy.'],
  },
  {
    id: 'paid-silence', title: 'Paid Silence', family: 'evidence', gangs: ['velvet-ledger'], districts: [BG], sites: ['blackglass-palace', 'blue-hour-arcade'],
    weight: .85, danger: 2, playerTargetChance: 0, amount: [25, 85],
    telegraph: 'A worker refuses an envelope. The collector reaches for their complaint instead.',
    description: 'Someone has priced the inconvenience of a complaint. The worker has not agreed to the price.',
    demand: 'Take the money. Tear up the paper. Get some sleep.',
    success: 'The complaint remains the worker’s decision.',
    failure: 'The collector makes a small problem disappear from the record.',
    barks: ['That’s not what I asked for.', 'It’s what’s being offered.', 'Funny how you only pay on time when you want me quiet.'],
  },
  {
    id: 'private-bailiff', title: 'Private Bailiff', family: 'evidence', gangs: ['gilt-security'], districts: [LW, CH],
    weight: .9, danger: 2, playerTargetChance: 0, amount: [25, 85],
    telegraph: 'An agent waves a notice at a resident and refuses to let them read it.',
    description: 'The agent wants an immediate payment. The resident wants a copy of whatever supposedly authorizes it.',
    demand: 'The quicker you cooperate, the cheaper this gets.',
    success: 'The resident keeps the paper and a chance to question it.',
    failure: 'The agent takes the only copy back into their folder.',
    barks: ['Let me read it.', 'It’s standard language.', 'Then hold it still.'],
  },

  // Criminal exchanges establish a street argument, never instructions for real crimes.
  {
    id: 'short-weight', title: 'Short Weight', family: 'deal', gangs: ['spur-dogs', 'cutwater'], districts: [SY, BG],
    weight: .95, danger: 2, playerTargetChance: 0, amount: [25, 80],
    telegraph: 'Two people count the same small package and reach different conclusions.',
    description: 'An illicit exchange has become an argument over a short count. Both parties would rather the street stopped watching.',
    demand: 'Private conversation. Find another sidewalk.',
    success: 'The argument ends before it recruits the rest of the street.',
    failure: 'The deal collapses into threats and a hurried departure.',
    barks: ['We agreed a number.', 'And I brought it.', 'Then one of us can’t fucking count.'],
  },
  {
    id: 'counterfeit-pass', title: 'Counterfeit Pass', family: 'deal', gangs: ['velvet-ledger', 'cutwater'], districts: [BG], sites: ['blackglass-palace', 'lantern-court'],
    weight: 1.1, danger: 1, playerTargetChance: 0, amount: [18, 65],
    telegraph: 'Two customers compare identical passes. The seller tries to end the conversation.',
    description: 'The seller promised a private entrance. There are now too many people holding the same promise.',
    demand: 'A pass gets you a chance. Nobody said a guarantee.',
    success: 'The seller’s exclusive offer gets a public explanation.',
    failure: 'The customers keep the paper. The seller keeps their evening.',
    barks: ['Mine says twelve too.', 'Popular number.', 'You sold us the same damn seat.'],
  },
  {
    id: 'bad-collection', title: 'Bad Collection', family: 'deal', gangs: ['hookline'], districts: [BW],
    weight: .9, danger: 2, playerTargetChance: 0, amount: [30, 100],
    telegraph: 'Two collectors accuse each other of taking the same payment.',
    description: 'An unofficial account has acquired two official-looking owners. Neither wants to ask the worker what really happened.',
    demand: 'This is between us. Keep it that way.',
    success: 'The collectors’ argument stops being everybody else’s problem.',
    failure: 'Two versions of the debt leave in different directions.',
    barks: ['You said you’d collected.', 'I said I’d called.', 'You spent it already, didn’t you?'],
  },
  {
    id: 'broken-deal', title: 'Broken Deal', family: 'deal', gangs: ['spur-dogs'], districts: [SY],
    weight: .9, danger: 3, playerTargetChance: 0, amount: [35, 110],
    telegraph: 'A partner holds out a share. The other one asks for all of it.',
    description: 'A short-lived partnership is discovering that a handshake is not much use when somebody changes their mind.',
    demand: 'New arrangement. Hand it over.',
    success: 'The partnership ends before it costs anyone more.',
    failure: 'The bigger demand wins the smaller argument.',
    barks: ['Half. That was the deal.', 'Things changed.', 'Yeah. You found your nerve after I did the work.'],
  },

  // Sparse opposing crews. Their hostility belongs to their explicit actors.
  {
    id: 'dock-line', title: 'Dock Line', family: 'gang-clash', gangs: ['hookline', 'gilt-security'], districts: [BW], sites: ['ship-repair', 'rook-venn'],
    weight: .65, danger: 3, playerTargetChance: 0, amount: [30, 90],
    telegraph: 'Work coats and pale jackets face each other across a public entrance.',
    description: 'A contractor has arrived to claim a dock entrance that another crew already charges people to use.',
    demand: 'You want a side, pick one. Otherwise get clear.',
    success: 'The entrance stops being a boundary between two private claims.',
    failure: 'The crews settle the argument where everyone has to walk.',
    barks: ['Your contract doesn’t own the pavement.', 'Neither does your coat.', 'Move the workers back. Now.'],
  },
  {
    id: 'scrap-boundary', title: 'Scrap Boundary', family: 'gang-clash', gangs: ['spur-dogs', 'hookline'], districts: [SY], sites: ['scrapworks', 'freight-exchange'],
    weight: .65, danger: 3, playerTargetChance: 0, amount: [30, 95],
    telegraph: 'Two crews argue over a marked pile and a payment nobody can produce.',
    description: 'A small disputed claim to yard work has attracted more muscle than the work is worth.',
    demand: 'Back out of the court. This isn’t your shift.',
    success: 'The yard gets a quiet minute between competing owners.',
    failure: 'The crews leave the workers to clean up another argument.',
    barks: ['We marked it first.', 'You painted over our mark.', 'It’s scrap, you idiots. Look at yourselves.'],
  },
  {
    id: 'saints-back-door', title: 'Saint’s Back Door', family: 'gang-clash', gangs: ['velvet-ledger', 'after-hours'], districts: [BG], sites: ['blackglass-palace', 'lantern-court'],
    weight: .6, danger: 3, playerTargetChance: 0, amount: [35, 110],
    telegraph: 'Two collection crews have turned up at the same door, both expecting payment.',
    description: 'The venue employee has no answer for two protection fees. The collectors are less polite with each other.',
    demand: 'Door staff inside. This is above your pay.',
    success: 'The staff get their service entrance back.',
    failure: 'The two protection crews produce the trouble they were selling protection from.',
    barks: ['This door’s covered.', 'Then why am I standing here?', 'You both took the same envelope last week.'],
  },
  {
    id: 'crown-survey', title: 'Crown Survey', family: 'gang-clash', gangs: ['gilt-security', 'cutwater'], districts: [LW, CH], sites: ['sutter-court', 'title-office', 'crown-headquarters'],
    weight: .6, danger: 3, playerTargetChance: 0, amount: [25, 85],
    telegraph: 'A property crew and local opportunists both tell the other to leave the forecourt.',
    description: 'A private survey has become a test of who can intimidate whom in public.',
    demand: 'Clear the survey area. Last warning.',
    success: 'The forecourt is a public space again for a while.',
    failure: 'Another patch of pavement gets claimed by whoever stays standing.',
    barks: ['You don’t live here.', 'We hold the contract.', 'Then go stand on the bloody contract.'],
  },

  // Vandalism uses actual nearby vehicle damage when available; otherwise it is local disturbance.
  {
    id: 'cut-sign', title: 'Cut Sign', family: 'vandalism', gangs: ['velvet-ledger'], districts: [BG], sites: ['blackglass-palace', 'blue-hour-arcade'],
    weight: .95, danger: 2, playerTargetChance: 0, amount: [20, 65],
    telegraph: 'A cleaner asks a collector to stop taking their argument out on the street.',
    description: 'A refused payment has turned into a threat against anything the business has outside.',
    demand: 'Tell your boss this gets dearer every minute.',
    success: 'The cleaner can deal with the night’s work without another threat beside it.',
    failure: 'The crew leaves somebody else to pay for the message.',
    barks: ['I don’t set the prices.', 'Then tell whoever does.', 'Tell them yourself. I’m sick of being your fucking message board.'],
  },
  {
    id: 'ruined-stall', title: 'Ruined Stall', family: 'vandalism', gangs: ['cutwater'], districts: [LW], sites: ['canal-market'],
    weight: 1, danger: 1, playerTargetChance: 0, amount: [15, 55],
    telegraph: 'A vendor stands between their stock and somebody looking for an easy target.',
    description: 'The offender is making a spectacle out of a small refusal. The vendor is counting the cost.',
    demand: 'You can afford to lose a little. Look at all this.',
    success: 'The vendor gets a chance to put the day back in order.',
    failure: 'A cheap bit of cruelty becomes an expensive afternoon for someone else.',
    barks: ['That’s food, you asshole.', 'Then stop making a scene.', 'You started the scene.'],
  },
  {
    id: 'shop-shutter', title: 'Shop Shutter', family: 'vandalism', gangs: ['spur-dogs'], districts: [SY], sites: ['union-garage', 'scrapworks'],
    weight: .9, danger: 2, playerTargetChance: 0, amount: [25, 75],
    telegraph: 'A gang member circles a workshop’s parked property while describing tomorrow’s trouble.',
    description: 'The crew says it can protect the shop. The mechanic asks what it needs protecting from.',
    demand: 'This is the cheap warning. Think about the next one.',
    success: 'The workshop keeps its ordinary problems for the rest of the shift.',
    failure: 'The warning leaves another repair the mechanic cannot charge anyone for.',
    barks: ['You’ll be back asking me to fix your car.', 'Then don’t make this personal.', 'It’s my shop. It was personal when you arrived.'],
  },
  {
    id: 'memorial-paint', title: 'Memorial Paint', family: 'vandalism', gangs: ['cutwater'], districts: [LW], sites: ['long-night-memorial'],
    weight: .7, danger: 1, playerTargetChance: 0, amount: [10, 45],
    telegraph: 'A resident confronts a vandal near the memorial. Their voice is steady until the last word.',
    description: 'A stranger is treating a remembered neighborhood as an empty place to leave a mark. The resident knows the names.',
    demand: 'It’s only paint. Find another tragedy.',
    success: 'The resident stays. The person looking for a reaction does not.',
    failure: 'The resident is left facing the work of putting something right.',
    barks: ['People come here to remember.', 'Then remember somebody else today.', 'You don’t get to tell me that.'],
  },

  // A confidence trick only moves Mara's cash after explicit acceptance.
  {
    id: 'fake-charity', title: 'The Collection Tin', family: 'scam', gangs: ['cutwater'], districts: [MC, LW],
    weight: 1.15, danger: 1, playerTargetChance: .75, amount: [10, 35],
    telegraph: 'A fundraiser invokes the flood, then changes the subject when asked for a receipt.',
    description: 'The story is familiar. The collection tin is new. Nobody seems able to name the organization receiving it.',
    demand: 'A little contribution. For the people who lost everything.',
    success: 'The fundraiser decides this corner has become too curious.',
    failure: 'The collection leaves before anyone can ask where it is going.',
    barks: ['Which relief fund?', 'Local people. You know how it is.', 'I do. That’s why I’m asking.'],
  },
  {
    id: 'rigged-table', title: 'Rigged Table', family: 'scam', gangs: ['cutwater', 'velvet-ledger'], districts: [BG],
    weight: 1.1, danger: 1, playerTargetChance: .8, amount: [15, 50],
    telegraph: 'The same smiling winner keeps encouraging strangers to put money down.',
    description: 'A street wager has an enthusiastic customer who seems unusually invested in everybody else’s stake.',
    demand: 'Small stake. Look how easy our friend made it.',
    success: 'The enthusiastic winner loses interest when the setup gets noticed.',
    failure: 'The table’s luck stays exactly where its owners want it.',
    barks: ['I just won twice.', 'Funny. You said that before the last hand.', 'You playing or writing a fucking book?'],
  },
  {
    id: 'bogus-ticket', title: 'Bogus Ticket', family: 'scam', gangs: ['after-hours', 'cutwater'], districts: [CH, MC],
    weight: 1, danger: 1, playerTargetChance: .75, amount: [18, 55],
    telegraph: 'A paper ticket is followed by an unusually urgent offer to settle in cash.',
    description: 'The collector says there is a discount for paying immediately. They do not want the paper taken to an office.',
    demand: 'Cash settlement. Save yourself the late charge.',
    success: 'The immediate payment offer expires under a simple question.',
    failure: 'A worthless ticket becomes somebody’s real spending money.',
    barks: ['Where do I appeal?', 'No need. I can reduce it now.', 'That wasn’t the question.'],
  },
  {
    id: 'false-valet', title: 'False Valet', family: 'scam', gangs: ['cutwater'], districts: [BG, CH], sites: ['blackglass-palace', 'crown-headquarters', 'highwater-gardens'],
    weight: 1.05, danger: 1, playerTargetChance: .8, amount: [12, 45],
    telegraph: 'An attendant asks for an advance fee without a desk, a ticket or a place to park.',
    description: 'The valet’s confidence is better maintained than the rest of the service.',
    demand: 'Pay first. We’ll find you a lovely spot.',
    success: 'The valet service closes before it acquires a customer.',
    failure: 'The attendant’s shift ends as soon as a fee changes hands.',
    barks: ['Where’s your claim desk?', 'We’re moving it.', 'Looks like you moved the whole fucking business.'],
  },

  // Quiet aftermath balances the director. Helping does not require killing an offender.
  {
    id: 'empty-till', title: 'Empty Till', family: 'aftermath', gangs: ['cutwater'], districts: [LW, BW],
    weight: 1.45, danger: 1, playerTargetChance: 0, amount: [10, 40],
    telegraph: 'A shop worker sits outside with an empty cash tray and nowhere to put their hands.',
    description: 'The offender has gone. The worker is trying to decide whether finishing the shift makes any sense.',
    demand: 'I’m not asking you to fix my life. Just give me a second.',
    success: 'Somebody stayed long enough to help with the next minute.',
    failure: 'The worker eventually stands up and carries the empty tray inside.',
    barks: ['I kept the receipt roll. Stupid thing to save.', 'You saved what was in your hand.', 'Yeah. I suppose I did.'],
  },
  {
    id: 'abandoned-bag', title: 'Abandoned Bag', family: 'aftermath', gangs: ['cutwater'], districts: [MC, SY],
    weight: 1.3, danger: 1, playerTargetChance: 0, amount: [15, 45],
    telegraph: 'A shaken claimant points toward a bag left after an argument.',
    description: 'The street has moved on. Somebody is still waiting for enough help to gather what was dropped.',
    demand: 'That one. I can’t get my hands to stop shaking.',
    success: 'The claimant can carry their own things again.',
    failure: 'The abandoned bag becomes another object everyone steps around.',
    barks: ['It’s only my work things.', 'Work things count.', 'Thanks. I needed somebody to say that.'],
  },
  {
    id: 'shaken-driver', title: 'Shaken Driver', family: 'aftermath', gangs: ['cutwater'], districts: [CH, BW],
    weight: 1.35, danger: 1, playerTargetChance: 0, amount: [10, 35],
    telegraph: 'A driver stands beside the curb, turning a key over and over in one hand.',
    description: 'The confrontation is over. The driver is not ready for the road yet.',
    demand: 'I’m fine. I just don’t think I should drive this second.',
    success: 'The driver gets a little time without somebody demanding it back.',
    failure: 'The driver waits for their breathing to settle on its own.',
    barks: ['The key won’t stop rattling.', 'You don’t have to go yet.', 'Everybody keeps honking like I can help it.'],
  },
  {
    id: 'late-witness', title: 'Late Witness', family: 'aftermath', gangs: ['cutwater'], districts: [BG, MC],
    weight: 1.4, danger: 1, playerTargetChance: 0, amount: [10, 30],
    telegraph: 'A bystander keeps starting a sentence after everyone else has walked away.',
    description: 'Someone saw what happened. They do not need a detective; they need a person willing to listen.',
    demand: 'Can I tell somebody? Just once, before I go home.',
    success: 'The witness finishes the sentence they had been carrying alone.',
    failure: 'The witness takes an unfinished account home.',
    barks: ['I should’ve said something sooner.', 'You’re saying it now.', 'Yeah. Okay. It started over by the door.'],
  },
];

const definitions = new Map(CRIME_DEFINITIONS.map(definition => [definition.id, definition]));
const gangs = new Map(CRIME_GANGS.map(gang => [gang.id, gang]));
export const crimeDefinition = (id: string): CrimeDefinition | undefined => definitions.get(id);
export const crimeGang = (id: string): CrimeGang | undefined => gangs.get(id);
