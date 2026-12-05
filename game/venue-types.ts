import type { CityDistrictId } from './city-content';
import type { Vec2 } from './core/types';
import type { PoolMatch } from './pool-types';

/** Shared room plan: collision, dressing, interactions and the directory use one source. */
export type VenueStyle = 'diner' | 'pub' | 'cocktail' | 'club' | 'disco' | 'arcade' | 'records'
  | 'grocer' | 'bakery' | 'laundrette' | 'barber' | 'pawn' | 'clinic' | 'archive' | 'radio'
  | 'theater' | 'hotel' | 'garage' | 'freight' | 'ferry' | 'civic' | 'union' | 'office';
export type VenuePropKind = 'counter' | 'shelf' | 'table' | 'booth' | 'chair' | 'sofa' | 'fridge'
  | 'stove' | 'arcade' | 'pinball' | 'record-bin' | 'turntable' | 'washer' | 'barber-chair'
  | 'mirror' | 'workbench' | 'tool-rack' | 'reception' | 'desk' | 'filing' | 'examination'
  | 'stage' | 'speaker' | 'dj-booth' | 'planter' | 'luggage' | 'ticket-gate' | 'display'
  | 'partition' | 'rug' | 'pool-table' | 'lamp' | 'bench' | 'rack' | 'screen' | 'noticeboard'
  | 'vault' | 'cash-cart';
export interface VenueProp extends Vec2 {
  kind: VenuePropKind;
  w: number; d: number; h: number;
  rotation?: number;
  color?: number;
  /** Optional short, authored label on the fixture. */
  label?: string;
  /** Rugs, signage and other wall/ceiling details do not obstruct movement. */
  solid?: boolean;
}
export type VenueActivity = 'inspect' | 'food' | 'coffee' | 'dance' | 'listen' | 'arcade' | 'care' | 'pool';
export interface VenueInteraction extends Vec2 {
  id: string;
  label: string;
  kind: VenueActivity;
  text: string;
  cost?: number;
  heal?: number;
}
export interface VenueResident extends Vec2 {
  name: string;
  role: 'staff' | 'patron' | 'dancer' | 'musician';
  heading: number;
  color: number;
  skin?: number;
  nightOnly?: boolean;
  pose?: 'standing' | 'seated' | 'working';
}
export interface VenueDefinition {
  id: string;
  name: string;
  districtId: CityDistrictId;
  buildingId: string;
  /** Offset along the existing south facade, matching the real street door. */
  doorOffset?: number;
  address: string;
  subtitle: string;
  description: string;
  style: VenueStyle;
  width: number;
  depth: number;
  floor: 'wood' | 'tile' | 'concrete' | 'carpet' | 'marble';
  palette: { wall: number; floor: number; trim: number; accent: number; light: number };
  /** Public rooms stay accessible; only the live program follows these hours. */
  liveHours?: readonly [number, number];
  entry: Vec2;
  props: readonly VenueProp[];
  interactions: readonly VenueInteraction[];
  residents: readonly VenueResident[];
}
export interface VenueVisit extends Vec2 {
  venueId: string;
  activity: 'dance' | 'listen' | null;
  activityTime: number;
  feedback: string;
  feedbackUntil: number;
  cooldownUntil: number;
  /** A local, free timing round. Its clock advances only with the simulation. */
  arcade?: { interactionId: string; startedAt: number };
  /** A rack at the Union Taproom table. Room movement and interactions wait while it is open. */
  pool?: PoolMatch;
}
