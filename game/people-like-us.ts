import { DENNY_DESK } from './content';
import type { GameState, Vec2 } from './core/types';
import type { NightPropKind } from './night-work';
import script from './people-dialogue.json';

export const PEOPLE_JOBS = {
  m06: { title: 'A Bad Investment', contact: 'Kofi Mercer', act: 'ACT I · BAD DEBT' },
  m07: { title: 'Cover Charge', contact: 'Sel Danton', act: 'ACT II · PEOPLE LIKE US' },
  m08: { title: 'No Forwarding Address', contact: 'Edwin Lark', act: 'ACT II · PEOPLE LIKE US' },
  m09: { title: 'Private Room', contact: 'Nia Vale', act: 'ACT II · PEOPLE LIKE US' },
  m10: { title: 'Double Entry', contact: 'Ada Kline', act: 'ACT II · PEOPLE LIKE US' },
} as const;
export type JobId = keyof typeof PEOPLE_JOBS;
export type PeopleScene = keyof typeof script;
export const PEOPLE_DIALOGUE = Object.fromEntries(Object.entries(script).map(([key, lines]) =>
  [key, lines.map(([speaker, text]) => ({ speaker: speaker === 'ADA' && key === 'm08_started' ? 'WOMAN / TELEPHONE' : speaker, text: text.replace(/^\[[^\]]+\]\s*/, '') }))]));

const place = (x: number, z: number, label: string, kind: NightPropKind = 'contact') => ({x,z,label,kind});
export const PLACES = {
  apron: place(37.5, 42, 'Vince’s chair', 'chair'),
  order: place(35, 48, 'Mercer’s order · $340', 'invoice'),
  lease: place(42.5, 48, 'Velvet lease · $720', 'invoice'),
  dock: place(61, 71, 'Lou · Cold Storage', 'shutter'),
  truck: place(67, 74, 'Lou’s refrigerated truck', 'lamp'),
  stock: place(52, 48, 'Mercer receiving door', 'gate'),
  car: place(282, -563, 'Meridian GT', 'lamp'),
  cashDesk: place(-51, 38, 'Rook & Venn return bay', 'gate'),
  diner: place(37, 42, 'Kofi Mercer'),
  counter: place(110, 92, 'Mercer’s night counter', 'griddle'),
  counterSign: place(113.5, 92, 'Night counter sign', 'countersign'),
  saint: place(31, -9, 'Sel · Saint Electric'),
  singerSlip: place(28, -7, 'Nia · Palace stage door', 'bellcard'),
  workerSlip: place(36, -8, 'Kit · Freight Exchange', 'invoice'),
  nia: place(277, -573, 'Nia · stage door'),
  stageDoor: place(34, -7, 'Saint Electric · stage entrance', 'lamp'),
  kit: place(359, -331, 'Kit · Freight Exchange'),
  garage: place(204, -251, 'Reva · Union Garage'),
  rack: place(16, -9, 'Wet coat · claim six', 'coatrack'),
  motel: place(49, -53, 'Room six · night desk', 'cups'),
  slip: place(55, -52, 'Pink admission slip', 'invoice'),
  receiving: place(-202, -491, 'Ada · municipal receiving'),
  guest: place(287, -572, 'Vera · Palace guest'),
  side: place(12, -39, 'Saint Electric · service door', 'lamp'),
  attendant: place(17, -43, 'Coat check', 'coatrack'),
  ticket: place(30, -43, 'Numbered coat ticket', 'invoice'),
  key: place(20, -44, 'Key with blue thread', 'keytray'),
  niaDoor: place(14, -11, 'Return to Nia · $280'),
  selDoor: place(37, -42, 'Tell Sel · $480'),
  booth: place(39, -492, 'Ada · Dead Air booth', 'console'),
  bell: place(32, -488, 'Bell · North Quay', 'bellcard'),
  wheel: place(40, -487, 'Wheel · Canal Street', 'wheelcard'),
  anchor: place(48, -488, 'Anchor · Low Street', 'anchorcard'),
  denny: place(DENNY_DESK.x, DENNY_DESK.z, 'Denny · dispatch desk', 'phone'),
};
export type PlaceId = keyof typeof PLACES;
export const REPO_CAR = 'm06-velvet';
export const SUPPLIER_TRUCK = 'm06-supplier';
export const STAGES = {
  m06_offer: ['Vince’s empty chair','Meet Kofi on foot at Mercer Diner. Someone has folded an apron on Vince’s chair.',0],
  m06_choice: ['Choose tonight’s work','Read both slips on the pavement. Mercer pays $340 to keep his deliveries running. The Palace repo pays $720.',.16],
  m06_supplier: ['Stand with the supplier','Join Lou by the Cold Storage shutter. Crown’s men have followed his truck.',.35],
  m06_hold: ['Keep the loading lane open','Stay beside Lou while he raises the shutter. The truck carries Vince’s picket armband. Hold for the shutter, drive off the guards or get the truck clear of the lane.',.56],
  m06_freight: ['Take Lou’s truck','The shutter is up. Get in the refrigerated truck. The stock still has to reach Mercer.',.66],
  m06_stock: ['Bring the stock to Mercer','Take the refrigerated truck around Cold Storage to the receiving door behind the diner. Pull up and unload.',.77],
  m06_repo: ['Collect the Velvet lease','Approach the garage lamp outside the Grand Palace. The Meridian GT has company.',.35],
  m06_keys: ['Get past the bodyguard','The guard has the keys to the Meridian. A clean hit can make him yield. Take the car when he backs off.',.52],
  m06_drive: ['Deliver the Meridian GT','Drive the marked car to the Rook & Venn return bay. Stop and hand over the keys.',.70],
  m06_sign: ['Hang Mercer’s counter sign','Kian has the board at East Quay. Hang it beside the griddle so the dinner crew can find Kofi.',.84],
  m06_meal: ['Take your seat','Return to Mercer. Find Kofi at the table and settle with Inez.',.91],
  m07_offer: ['Meet the man on the door','Sel Danton has two fares and one protected pickup. Meet him outside Saint Electric.',0],
  m07_priority: ['Give one rider the door escort','Mara decides at Sel’s desk. The stage-door slip protects Nia and pays an extra $70. The freight slip gives Kit the escort. Mara drives Nia. Kian drives Kit.',.13],
  m07_pick: ['Choose the protected passenger','Pick up Nia at the Palace or Kit at the Freight Exchange. Sel pays an extra $70 for putting Nia first. Only the first passenger gets an escort. Stop in a car with a spare seat.',.22],
  m07_ride: ['Take your passenger home','Bring the same car to the marked door and stop. Keep the passenger seat and the car in one piece.',.47],
  m07_coat: ['Find Nia at coat check','Both passengers made it. Nia remembers the name on the satchel. Meet her beside the wet coat.',.92],
  m08_offer: ['Find Lark’s room','The motel behind Saint Electric is closed. Check the night desk at room six on foot.',0],
  m08_slip: ['Read the pink admission slip','A coffee ring has stuck the slip to the desk. Take it before you leave.',.30],
  m08_escape: ['Shake the Blue Room tail','The unmarked cars have your description. Break contact and let the search clear before you visit the source.',.52],
  m08_record: ['Read the morgue receipt','Bring the slip to the receiving desk at Civic Hall. The witness is waiting beside the night entrance.',.84],
  m09_offer: ['Return to Saint Electric','Sel has a guest who wants to arrive unseen. Nia has a smaller request.',0],
  m09_pick: ['Collect the invited guest','Vera is at the Palace stage door. Stop near her in a working car with a passenger seat.',.23],
  m09_ride: ['Take Vera to the service door','Drive Vera to the side entrance at Saint Electric. Let her out before you go looking for Nia’s key.',.43],
  m09_claim: ['Check the collapsed coat rack','Meet the attendant at the service entrance. Look for the brass key on a blue thread.',.57],
  m09_rack: ['Get the key off the rack','Bring the numbered claim ticket from the far end of the awning, or challenge the man guarding the key.',.67],
  m09_fight: ['Break the coat-check hold','The attendant has called his muscle. Make them give ground, then collect Nia’s key.',.74],
  m09_key: ['Lift the key with the blue thread','Take the brass key from the tray under the rack.',.80],
  m09_choice: ['Who gets Nia’s address?','Return the key to Nia for $280, or show the address to Sel for $480. Both are waiting outside.',.90],
  m10_offer: ['Open the lining of Lark’s coat','At the wet coat, find the schedule slips Ada asked about. The book stays with you.',0],
  m10_booth: ['Bring the slips to Dead Air','Drive to the red mast at Vesper Community Radio and meet Ada at her outside broadcast desk.',.24],
  m10_bell: ['Match the bell stamp','The first payment bears a bell. Walk up to the property card with the matching raised symbol.',.45],
  m10_anchor: ['Match the anchor stamp','The second payment bears an anchor. Match it to a property card to read the street name.',.65],
  m10_denny: ['Ask Denny about the new yard','The book points to your old block. Return to Rook & Venn. Denny has something to show you.',.87],
  done: ['The books are open','Ada has read the schedule. The original Red Book stays with Mara.',1],
} as const;
export type StoryStage = keyof typeof STAGES;
export type Passenger = 'nia' | 'kit';
export interface StoryProgress {
  stage: StoryStage;
  mercer: 'protected' | 'moved' | null;
  palletTravel?: number;
  first: Passenger | null;
  fares: number;
  privacy: 'kept' | 'sold' | null;
  ride: string | null;
}
export const freshStory = (): StoryProgress => ({stage:'m06_offer', mercer:null, palletTravel:0, first:null, fares:0, privacy:null, ride:null});
export const storyJob = (stage: StoryStage) => stage === 'done' ? null : stage.slice(0,3) as JobId;
export const storyBusy = (s: Pick<GameState,'story'|'retaliation'>) =>
  s.story.stage !== 'done' ? !s.story.stage.endsWith('_offer') :
    !!s.retaliation && !['meeting','terms','done'].includes(s.retaliation.stage);
/** Mark the road beside the waiting rider so following the route leaves room for the passenger door. */
export function relayCurb(key:'nia'|'kit'|'garage'|'stageDoor'):Vec2{
  const p=PLACES[key];return {x:p.x,z:p.z+5};
}
export const passenger = (p: StoryProgress): Passenger => p.fares === 0 ? p.first! : p.first === 'kit' ? 'nia' : 'kit';
export function relayOwner(q:StoryProgress):'mara'|'kian'|null{
  if(q.stage==='m06_sign')return 'kian';
  if(q.stage==='m06_meal')return 'mara';
  if(q.stage==='m07_priority'||q.stage==='m07_coat')return 'mara';
  if(q.stage!=='m07_pick'&&q.stage!=='m07_ride')return null;
  return q.first&&passenger(q)==='kit'?'kian':'mara';
}
export const yardRepairRate = (s: Pick<GameState,'story'|'rewardLedger'|'campaign'>) =>
  s.story.mercer === 'protected' && s.rewardLedger.includes('m06_pay') ? 15 : s.campaign.yardProtected ? 25 : 60;
export const dist = (a:Vec2,b:Vec2) => Math.hypot(a.x-b.x,a.z-b.z);
export function storyStops(s: StoryProgress): PlaceId[] {
  switch (s.stage) {
    case 'm06_offer': return ['apron']; case 'm06_choice': return ['order','lease'];
    case 'm06_supplier': case 'm06_hold': return ['dock'];
    case 'm06_freight': return ['truck']; case 'm06_stock': return ['stock'];
    case 'm06_repo': case 'm06_keys': return ['car']; case 'm06_drive': return ['cashDesk'];
    case 'm06_sign': return ['counterSign'];
    case 'm06_meal': return [s.mercer === 'moved' ? 'counter' : 'diner'];
    case 'm07_offer': case 'm09_offer': return ['saint'];
    case 'm07_priority': return ['singerSlip','workerSlip'];
    case 'm07_pick': return s.first ? [passenger(s)] : ['nia','kit'];
    case 'm07_ride': return [passenger(s) === 'kit' ? 'garage' : 'stageDoor'];
    case 'm07_coat': case 'm10_offer': return ['rack'];
    case 'm08_offer': return ['motel']; case 'm08_slip': return ['slip']; case 'm08_record': return ['receiving'];
    case 'm09_pick': return ['guest']; case 'm09_ride': return ['side']; case 'm09_claim': return ['attendant'];
    case 'm09_rack': return ['ticket','key']; case 'm09_fight': case 'm09_key': return ['key'];
    case 'm09_choice': return ['niaDoor','selDoor']; case 'm10_booth': return ['booth'];
    case 'm10_bell': case 'm10_anchor': return ['bell','wheel','anchor']; case 'm10_denny': return ['denny'];
    default: return [];
  }
}
export function storyEntries(p:StoryProgress) {
  const active = storyJob(p.stage);
  const summaries = [
    p.mercer === 'moved' ? 'Kofi cooks at the East Quay counter' : 'Mercer Diner is serving again',
    p.first === 'kit' ? 'Kit got the protected ride' : 'Nia got the protected ride',
    'Lark died before the repo. Ada made the callback cassette',
    p.privacy === 'kept' ? 'Nia kept her rehearsal room private' : 'Sel learned the address of Nia’s room',
    'E1 · Recovery Authority payments match the deed to Low Street',
  ];
  return Object.entries(PEOPLE_JOBS).flatMap(([id,job],i)=>active && id >= active ? [] : [{text:job.title+' · '+summaries[i],status:'COMPLETE'}]);
}
