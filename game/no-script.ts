import { CLOTHING_STORES, type ClothingStoreId } from './clothing-stores';
import type { GameState, Vec2 } from './core/types';
import type { PoliceIdentificationState } from './police-identification';
/** An ordinary street incident. Every authored coordinate is world space. */
export type NoScriptOutcome = 'escaped' | 'abandoned' | 'surrendered' | 'arrested' | 'defeated' | 'interrupted';
export type NoScriptItemPhase = 'available' | 'exposed' | 'taken' | 'destroyed';
export type NoScriptBehavior = 'ambient' | 'freeze' | 'surrender' | 'flee' | 'resist' | 'held' | 'released' | 'recover' | 'downed';
export interface NoScriptOccupant {
  id: string; venueId: string; name: string; adult: true; hostageEligible: boolean;
  role: 'staff' | 'customer' | 'security'; position: Vec2; heading: number; courage: number;
  look: { skin: number; shirt: number; pants: number; hair: number; female: boolean };
}
export interface NoScriptLoot {
  id: string; name: string; value: number; kind: 'till' | 'bundle' | 'case';
  position: Vec2; height: number;
  /** Customer footing, separate from the solid fixture beneath the item. */
  interaction: Vec2; material: 'wood' | 'glass' | 'cloth';
}
export interface NoScriptVenue {
  id: ClothingStoreId; name: string; district: string;
  center: Vec2; halfWidth: number; halfDepth: number;
  entrance: Vec2; reportPosition: Vec2; escape: Vec2;
  occupants: readonly NoScriptOccupant[]; loot: readonly NoScriptLoot[];
  recoverySeconds: number; reportDelay: number;
}
export interface NoScriptActorRecord extends Vec2 {
  id: string; heading: number; health: number; behavior: NoScriptBehavior; since: number;
}
export interface NoScriptVenueRecord {
  attempts: number; cooldownUntil: number; lastIncidentId: string; outcome: NoScriptOutcome | null;
  items: Record<string, NoScriptItemPhase>; actors: NoScriptActorRecord[];
}
export interface NoScriptHostage {
  actorId: string; phase: 'grabbing' | 'held' | 'releasing'; since: number;
  playerHealth: number; actorHealth: number;
}
export interface NoScriptIncident {
  id: string; venueId: string; phase: 'robbery' | 'standoff' | 'escape'; startedAt: number;
  report: 'unreported' | 'calling' | 'reported'; reportAt: number;
  lastThreatAt: number; lastViolenceAt: number;
  /** Cash is credited only after departure and the ordinary pursuit clears. */
  carried: number; carriers: { mara: number; kian: number }; hostage: NoScriptHostage | null;
  releasedAt: number; policeObservedAt: number; nextDialogueAt: number;
  surrenderSeconds: number; outsideSince: number; participants: ('mara' | 'kian')[];
  /** Only observed knowledge survives; live observers and search assignments are rebuilt. */
  evidence?: { tier: number; lastKnown: Vec2; observedAt: number; firedOnPeople: boolean;
    identity?: Pick<PoliceIdentificationState, 'vehicles' | 'knownVehicleIds' | 'recognitionSaturated' | 'lastConfirmed' | 'source'> };
  witnessCall?: { actorId: string; phone: Vec2; arrivedAt: number } | null;
}
export interface NoScriptReceipt {
  id: string; venueId: string; outcome: NoScriptOutcome; value: number; at: number;
}
export interface NoScriptProgress {
  version: 1; serial: number; revision: number; records: Record<string, NoScriptVenueRecord>;
  active: NoScriptIncident | null; history: NoScriptReceipt[];
}
export interface NoScriptState extends NoScriptProgress {
  commandHeld: boolean; lastEvent: number; nextCastAt: number; lastCaptureAt: number; lastPersistAt?: number;
  threatActorId: string | null; threatSeconds: number;
  playerAction: { kind: 'collect' | 'break' | 'grab' | 'release' | 'surrender'; since: number } | null;
  previousPlayer: (Vec2 & { heading: number }) | null;
  initiationTick: number;
}
export interface NoScriptStatus {
  venueId: string; title: string; phase: 'ready' | 'robbery' | 'standoff' | 'escape' | 'recovering';
  detail: string; carried: number; interaction: string | null; command: string | null;
  canSurrender: boolean; surrenderProgress: number; hostageName: string | null;
}
export const NO_SCRIPT = Object.freeze({
  grabReach: 1.6, lootReach: 1.7, threatRange: 12, threatSeconds: .55,
  grabSeconds: .32, releaseSeconds: .35, surrenderSeconds: 1.25,
  heldForward: .72, heldSide: .16, heldSpeed: 2.1, heldTurnRate: 4.5,
  departureDistance: 42, unreportedDepartureSeconds: 3,
  castDistance: 125, unloadDistance: 185, policeMemorySeconds: 2,
  dialogueGap: 8, maxHistory: 24, persistSeconds: 15,
});
/** Existing accessible interiors with distinct merchandise, casts and reporting pace. */
export const NO_SCRIPT_VENUES: readonly NoScriptVenue[] = CLOTHING_STORES.map(shop => {
  const f = shop.footprint, luxury = shop.style === 'tailoring', night = shop.style === 'streetwear';
  const at = (x: number, z: number): Vec2 => ({ x: f.x + x, z: f.z + z });
  const person = (slot: string, name: string, role: NoScriptOccupant['role'], x: number, z: number,
    courage: number, female: boolean, shirt: number): NoScriptOccupant => ({
    id: `incident-no-script-${shop.id}-${slot}`, venueId: shop.id, name, adult: true,
    hostageEligible: role !== 'security', role, position: at(x, z), heading: Math.PI, courage,
    look: { skin: slot === 'staff' ? 0xb7866a : 0x98715b, shirt, pants: 0x343139, hair: 0x302825, female },
  });
  const occupants = [
    person('staff', shop.clerk, 'staff', 5.8, -6.8, luxury ? .55 : .25, true, luxury ? 0x8e8290 : 0x818a9d),
    person('customer-a', luxury ? 'Dress customer' : night ? 'Record collector' : 'Shift worker', 'customer', -5.9, 2.4, .15, false, 0x8b6e6b),
    person('customer-b', luxury ? 'Fitting customer' : night ? 'Late shopper' : 'Alterations customer', 'customer', 3.7, 4.6, .4, true, 0x817993),
    ...(luxury ? [person('security', 'Store attendant', 'security', 3.1, -1.7, .85, false, 0x50545e)] : []),
  ];
  return {
    id: shop.id, name: shop.name, district: shop.district,
    center: { x: f.x, z: f.z }, halfWidth: 11.5, halfDepth: 8.6,
    entrance: at(0, 10.5), reportPosition: { ...shop.approach }, escape: at(0, 35),
    recoverySeconds: luxury ? 720 : night ? 540 : 420, reportDelay: luxury ? 3.5 : night ? 5 : 6,
    occupants,
    loot: [
      { id: 'till', name: 'Register cash', value: luxury ? 225 : night ? 165 : 120, kind: 'till',
        position: at(5.7, -4.8), height: 1.22, interaction: at(5.7, -3.25), material: 'wood' },
      { id: 'stock', name: luxury ? 'Tailoring cases' : night ? 'Limited-run jackets' : 'Finished alterations',
        value: luxury ? 380 : night ? 210 : 90, kind: 'bundle',
        position: at(-.4, .2), height: 1.02, interaction: at(-.4, 2.05), material: 'cloth' },
      { id: 'display', name: luxury ? 'Display watches' : night ? 'Listening-corner collection' : 'Leather goods',
        value: luxury ? 520 : night ? 260 : 150, kind: 'case',
        position: at(10.1, 2.5), height: 1.2, interaction: at(8.55, 2.5), material: 'glass' },
    ],
  } satisfies NoScriptVenue;
});
const venues = new Map(NO_SCRIPT_VENUES.map(venue => [venue.id as string, venue]));
const cast = new Map(NO_SCRIPT_VENUES.flatMap(venue => venue.occupants.map(actor => [actor.id, actor] as const)));
export const noScriptVenue = (id?: string | null) => id ? venues.get(id) : undefined;
export const noScriptActorDefinition = (id: string) => cast.get(id);
export const isNoScriptActor = (id: string) => cast.has(id);
export const noScriptActorRecord = (s: GameState, id: string): NoScriptActorRecord | undefined => {
  const definition = cast.get(id);
  return definition ? s.noScript?.records[definition.venueId]?.actors.find(actor => actor.id === id) : undefined;
};
export function insideNoScriptVenue(venue: NoScriptVenue, at: Vec2, margin = 0): boolean {
  return Math.abs(at.x - venue.center.x) < venue.halfWidth + margin && Math.abs(at.z - venue.center.z) < venue.halfDepth + margin;
}
export function freshNoScript(progress?: NoScriptProgress): NoScriptState {
  const saved = progress ? structuredClone(progress) : { version: 1 as const, serial: 0, revision: 0, records: {}, active: null, history: [] };
  return { ...saved, commandHeld: false, lastEvent: 0, nextCastAt: 0, lastCaptureAt: 0, lastPersistAt: 0,
    threatActorId: null, threatSeconds: 0, playerAction: null, previousPlayer: null, initiationTick: -1 };
}
export function snapshotNoScript(state: NoScriptState): NoScriptProgress {
  const { version, serial, revision, records, active, history } = state;
  return structuredClone({ version, serial, revision, records, active, history });
}
