import type { CityDistrictId } from './city-content';
import type { IncidentCastRole, ResponderService, WorldIncidentDeed, WorldIncidentFamily, WorldIncidentOutcome } from './core/world-incident-types';

/** Doc 53. Tuning values chosen for this implementation; none of them is a requirement from the brief. */
export const WORLD_INCIDENT_TUNING = Object.freeze({
  firstGrace: 75, seenCooldown: [100, 160] as const, unseenCooldown: [40, 70] as const, retry: 4,
  lifetime: 360, closeDistance: 230, siteNear: 70, siteFar: 170, discoverDistance: 60, sirenHearing: 45,
  history: 24, recent: 4, witnessRange: 18, witnessClose: 4, witnessCone: 110 * Math.PI / 180,
  unitSpawnNear: 110, unitSpawnFar: 220, unitPlayerClearance: 80, unitBudget: 70, unitLeaveTimeout: 80,
  laneOffset: 3, curbOffset: 5.4, sidewalkOffset: 8.4,
});

export interface WorldIncidentFamilyDefinition {
  id: WorldIncidentFamily;
  label: string;
  weight: number;
  /** First line when the player notices the scene. */
  telegraph: readonly string[];
  description: string;
}
export const WORLD_INCIDENT_FAMILIES: readonly WorldIncidentFamilyDefinition[] = [
  { id: 'collision', label: 'COLLISION', weight: 1,
    telegraph: ['Two cars locked together at the curb. Traffic is backing up behind them.',
      'A fender bender has closed a lane. The drivers are out and shouting.',
      'Glass on the road and hazards blinking. Somebody is sitting on the curb.'],
    description: 'Two cars collided. A passenger is hurt, a lane is blocked and the drivers are arguing.' },
  { id: 'breakdown', label: 'BREAKDOWN', weight: .9,
    telegraph: ['A car has died at the curb with its hazards on. The driver is staring at the hood.',
      'Steam from under a hood. Somebody is stranded and flagging down traffic.',
      'A stalled car sits on hazards. Its driver is on the phone, getting nowhere.'],
    description: 'A car has broken down at the curb. Its driver is stranded.' },
  { id: 'shop-fire', label: 'SHOP FIRE', weight: .7,
    telegraph: ['Smoke is pouring from a storefront. People are spilling onto the sidewalk.',
      'A shop is on fire. Somebody is still in the doorway.',
      'Flames behind a shop window. The owner is shouting for help.'],
    description: 'A fire has started in a shop. Someone is overcome by smoke at the door.' },
];
export const worldIncidentFamily = (id: WorldIncidentFamily) => WORLD_INCIDENT_FAMILIES.find(family => family.id === id)!;

export const RESPONDER_NAMES: Record<ResponderService, { service: string; vehicle: string; model: string; crew: IncidentCastRole; crewName: string; count: number }> = {
  medical: { service: 'Beacon Medical', vehicle: 'ambulance', model: 'vesper-ambulance', crew: 'medic', crewName: 'Beacon paramedic', count: 2 },
  recovery: { service: 'Rook & Venn Recovery', vehicle: 'recovery truck', model: 'rook-recovery', crew: 'operator', crewName: 'Recovery operator', count: 1 },
  roadside: { service: 'Patchwork Roadside', vehicle: 'service pickup', model: 'grid-service', crew: 'mechanic', crewName: 'Patchwork mechanic', count: 1 },
  fire: { service: 'Vesper Fire', vehicle: 'pumper', model: 'vesper-pumper', crew: 'firefighter', crewName: 'Firefighter', count: 2 },
};

export const CAST_NAMES: Record<IncidentCastRole, string> = {
  owner: 'Driver', 'other-driver': 'Other driver', patient: 'Injured passenger', stranded: 'Stranded driver',
  shopkeeper: 'Shopkeeper', customer: 'Customer', overcome: 'Customer overcome by smoke', medic: 'Beacon paramedic',
  operator: 'Recovery operator', mechanic: 'Patchwork mechanic', firefighter: 'Firefighter',
};

export const INCIDENT_BARKS = {
  argument: ['You came out of nowhere!', 'You were on your phone, I saw you.', 'Look at my bumper. Look at it!',
    'I want your insurance. Now.', 'Don’t walk away from me.', 'You stopped dead in the road!'],
  calmed: ['Fine. Fine. Let’s just get out of the road.', 'All right. I’ll move it. Happy?'],
  patient: ['My neck. I can’t turn my head.', 'I’m fine. I think I’m fine.', 'Is somebody coming?'],
  stranded: ['Come on, come on…', 'Anybody know anything about engines?', 'They said forty minutes. Forty!',
    'It just died. Right here.', 'Please, somebody stop.'],
  shopkeeper: ['Everything I own is in there!', 'Is everyone out? Is everyone out?', 'Somebody call the fire department!',
    'The register, the stock… oh, God.', 'Get back! Get back from the door!'],
  thanks: ['Thank you. Really.', 'You didn’t have to stop. Thank you.', 'I owe you one.'],
  witnessed: ['Hey! What are you doing?', 'Put that back!', 'I saw that. I’m calling it in.'],
  lift: ['Really? Thank you. Lead the way.'],
} as const;

/** One recorded take per bark, in the voice of the person it is written for. Keys name the files in public/audio/incidents.
 * Shared lines (thanks, witness) were each recorded once; anyone else who says one is captioned only. */
export const INCIDENT_TAKES: readonly { key: string; role: IncidentCastRole; text: string }[] = [
  { key: 'driver-phone', role: 'owner', text: 'You were on your phone, I saw you.' },
  { key: 'driver-bumper', role: 'owner', text: 'Look at my bumper. Look at it!' },
  { key: 'driver-insurance', role: 'owner', text: 'I want your insurance. Now.' },
  { key: 'driver-walk-away', role: 'owner', text: 'Don’t walk away from me.' },
  { key: 'driver-witness', role: 'owner', text: 'Hey! What are you doing?' },
  { key: 'other-nowhere', role: 'other-driver', text: 'You came out of nowhere!' },
  { key: 'other-stopped', role: 'other-driver', text: 'You stopped dead in the road!' },
  { key: 'other-calmed-road', role: 'other-driver', text: 'Fine. Fine. Let’s just get out of the road.' },
  { key: 'other-calmed-move', role: 'other-driver', text: 'All right. I’ll move it. Happy?' },
  { key: 'passenger-neck', role: 'patient', text: 'My neck. I can’t turn my head.' },
  { key: 'passenger-fine', role: 'patient', text: 'I’m fine. I think I’m fine.' },
  { key: 'passenger-coming', role: 'patient', text: 'Is somebody coming?' },
  { key: 'passenger-thanks', role: 'patient', text: 'Thank you. Really.' },
  { key: 'stranded-come-on', role: 'stranded', text: 'Come on, come on…' },
  { key: 'stranded-engines', role: 'stranded', text: 'Anybody know anything about engines?' },
  { key: 'stranded-forty', role: 'stranded', text: 'They said forty minutes. Forty!' },
  { key: 'stranded-died', role: 'stranded', text: 'It just died. Right here.' },
  { key: 'stranded-please', role: 'stranded', text: 'Please, somebody stop.' },
  { key: 'stranded-lift', role: 'stranded', text: 'Really? Thank you. Lead the way.' },
  { key: 'stranded-thanks', role: 'stranded', text: 'You didn’t have to stop. Thank you.' },
  { key: 'stranded-witness', role: 'stranded', text: 'I saw that. I’m calling it in.' },
  { key: 'shopkeeper-everything', role: 'shopkeeper', text: 'Everything I own is in there!' },
  { key: 'shopkeeper-everyone-out', role: 'shopkeeper', text: 'Is everyone out? Is everyone out?' },
  { key: 'shopkeeper-call', role: 'shopkeeper', text: 'Somebody call the fire department!' },
  { key: 'shopkeeper-register', role: 'shopkeeper', text: 'The register, the stock… oh, God.' },
  { key: 'shopkeeper-get-back', role: 'shopkeeper', text: 'Get back! Get back from the door!' },
  { key: 'shopkeeper-thanks', role: 'shopkeeper', text: 'I owe you one.' },
  { key: 'shopkeeper-witness', role: 'shopkeeper', text: 'Put that back!' },
];

export const DEED_LABELS: Record<WorldIncidentDeed, string> = {
  'first-aid': 'First aid', comfort: 'Stayed with the injured', lane: 'Cleared the lane', recovery: 'Recovered the car',
  glovebox: 'Went through the glovebox', repair: 'Fixed the engine', patch: 'Patched the engine', lift: 'Gave a lift',
  'tool-roll': 'Took the tool roll', evacuation: 'Helped the evacuation', extinguished: 'Put the fire out',
  'helped-fire': 'Fought the fire', till: 'Emptied the cash drawer', 'vehicle-theft': 'Took a vehicle', harm: 'Hurt someone',
};
export const EXPLOIT_DEEDS: readonly WorldIncidentDeed[] = ['glovebox', 'tool-roll', 'till', 'vehicle-theft', 'harm'];
export const ASSIST_DEEDS: readonly WorldIncidentDeed[] = ['first-aid', 'comfort', 'lane', 'recovery', 'repair', 'patch', 'lift',
  'evacuation', 'extinguished', 'helped-fire'];
export const OUTCOME_LABELS: Record<WorldIncidentOutcome, string> = {
  assisted: 'You helped', exploited: 'You took advantage', cleared: 'Services cleared it', passed: 'You drove on',
};

/** Ground-floor businesses without an authored sign take an original name from their district. */
export const INCIDENT_SHOP_NAMES: Record<CityDistrictId, readonly string[]> = {
  breakwater: ['Dock Chandlery', 'Netters’ Café', 'Salt Street Tackle', 'Harbor Pawn', 'Pier Nine Laundry'],
  'low-ward': ['Hollis Hardware', 'Canal Fry', 'Okafor Electrics', 'Second Chance Furniture', 'Ward Corner Grocery', 'Mendes Bakery'],
  switchyard: ['Railside Auto Parts', 'Signal Diner', 'Quinn’s Paint & Hardware', 'Spur Line Welding'],
  'municipal-core': ['Courthouse Copy Center', 'Civic Newsagent', 'Ledger Stationers', 'Bench Street Shoes'],
  'crown-hill': ['Hill Florist', 'Terrace Wine Merchant', 'Prospect Bookshop'],
  blackglass: ['Night Owl Records', 'Velvet Dry Cleaners', 'Neon Noodle Bar', 'Marquee Costume Hire'],
};
