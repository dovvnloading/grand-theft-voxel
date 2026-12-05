import { CITY_LANDMARKS } from './city-content';
import type { Vec2 } from './core/types';

/* Crown Armored cash-in-transit runs. Every number below is a tuning choice for this
 * feature, not a figure the owner set; adjust them here and the simulation follows. */
export const ARMORED = {
  modelId: 'crown-armored-cash',
  /** City hours when Crown runs collections: 07:00 to 20:00. */
  serviceHours: [7, 20] as const,
  /** Seconds between a finished or abandoned run and the next truck. */
  cooldown: 150,
  spawnMin: 140, spawnMax: 260, despawn: 470,
  cruise: 9.5, flee: 16.5,
  dwell: 16,
  /** Rear doors: about a minute of hammer work, three minutes of fists, a dozen hard rams. */
  door: 1400,
  doorFactor: { melee: 1, firearm: .22, vehicle: 2, explosion: 1.5, fire: 0, electric: 0 } as Record<string, number>,
  /** Share of raw weapon or ram damage the plated chassis takes while the truck is still moving. */
  chassisShare: .3,
  /** The chassis never wrecks or burns while the crew are sealed inside. */
  chassisFloor: 22,
  /** Each explosive blast at the doors burns a share of the cash. */
  blastBurn: .04,
  responseDelay: 42,
  portRange: 14, portInterval: 2, portDamage: 9,
  responderDamage: 8, responderRange: 21,
  bags: [4, 6] as const,
  bagValue: [34_000, 58_000] as const,
  dyeChance: .35, trackerChance: .4,
  dyeLoss: .7,
  /** Seconds between tracker pings while the transponder is still in the bag. */
  ping: 8, strip: 3,
  /** Augie's cut, the share paid on the night and the remaining installments. */
  fenceCut: .3, firstShare: .35, installments: 4, installmentGap: 300,
} as const;

/** A truck reaches the same curb a local driver would: the landmark's street front. */
const stop = (id: string): Vec2 => {
  const landmark = CITY_LANDMARKS.find(item => item.id === id);
  if (!landmark) throw new Error(`Missing Crown Armored stop ${id}`);
  return { ...landmark.position };
};
export const ARMORED_STOPS: readonly { id: string; name: string; at: Vec2 }[] = [
  { id: 'crown-headquarters', name: 'Crown Development', at: stop('crown-headquarters') },
  { id: 'title-office', name: 'Vesper Mutual · Crown Hill', at: stop('title-office') },
  { id: 'civic-hall', name: 'Civic Hall', at: stop('civic-hall') },
  { id: 'blackglass-palace', name: 'The Grand Palace', at: stop('blackglass-palace') },
  { id: 'blue-hour-arcade', name: 'Blue Hour Arcade', at: stop('blue-hour-arcade') },
  { id: 'lantern-court', name: 'Lantern Court', at: stop('lantern-court') },
  { id: 'freight-exchange', name: 'Freight Exchange', at: stop('freight-exchange') },
  { id: 'union-garage', name: 'Union Garage', at: stop('union-garage') },
  { id: 'canal-market', name: 'Canal Street Market', at: stop('canal-market') },
  { id: 'mercer-diner', name: 'Mercer Diner', at: stop('mercer-diner') },
  { id: 'ferry-terminal', name: 'South Ferry', at: stop('ferry-terminal') },
];
export const ARMORED_ROUTES = ['ROUTE 3', 'ROUTE 5', 'ROUTE 7', 'ROUTE 9', 'ROUTE 11'] as const;

/** Augie Moret takes the bags at a dry-dock drum and phones the yard booth himself. */
export const FENCE = {
  name: 'Augie Moret',
  place: 'Brine Ship Repair · drum six',
  drop: { x: stop('ship-repair').x - 6, z: stop('ship-repair').z } as Vec2,
  phone: { x: stop('ship-repair').x - 9, z: stop('ship-repair').z + 1.5 } as Vec2,
} as const;

/** Some weeks Augie cannot move all of it and pays in kind instead. */
export const FENCE_ITEMS: readonly { id: string; quantity: number; note: string }[] = [
  { id: 'armor-kit', quantity: 2, note: 'Two armor kits, still in the police-auction wrap.' },
  { id: 'medkit', quantity: 3, note: 'Three field medkits from a clinic that closed in a hurry.' },
  { id: 'slug-shotgun', quantity: 15, note: 'A slug shotgun and a box of shells. Augie says it was a gift.' },
  { id: 'grenade', quantity: 2, note: 'Two grenades in a tackle box. Augie did not ask and neither should you.' },
  { id: 'heavy-pistol', quantity: 24, note: 'A heavy pistol with the serial filed clean.' },
];

export const ARMORED_BADGE = 'Benny Ruiz · Crown Armored · Route Nine';
