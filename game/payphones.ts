import { districtAt } from './city-content';
import { HARBOR_PHONE } from './content';
import { COUNTY_WORK } from './county-businesses';
import { fridayPhone } from './friday-list';
import { sidewalkFixtures } from './sidewalk-fixtures';
import { WORLD } from './world';
import type { GameState, Vec2 } from './core/types';
import type { Payphone } from './pager-types';

/** Standing distance from a payphone hood, as the witnesses who report crimes use it. */
export const PAYPHONE_REACH = 1.7;

let fixed: readonly Payphone[] | null = null;

/** Every public phone in the street fixtures, plus the harbor master’s and the county exchange. */
export function streetPayphones(): readonly Payphone[] {
  if (fixed) return fixed;
  const street = sidewalkFixtures(WORLD.roads).bases.filter(box => box.id.startsWith('foot-phone-')).map(box => ({
    id: box.id.slice('foot-'.length), x: box.x, z: box.z + box.depth / 2 + .72, heading: Math.PI,
    label: `${districtAt(box.x, box.z)?.name ?? 'Vesper Bay'} payphone`,
  }));
  fixed = Object.freeze([
    ...street,
    { id: 'phone-harbor-master', x: HARBOR_PHONE.x, z: HARBOR_PHONE.z + 1.3, heading: Math.PI, label: 'Harbor Master payphone' },
    { id: 'phone-county-exchange', x: COUNTY_WORK.phone.x, z: COUNTY_WORK.phone.z, heading: 0, label: 'Bellwether exchange' },
  ].map(phone => Object.freeze(phone)));
  return fixed;
}

/** Mercer’s counter phone follows the diner when it moves. */
export function payphones(s: GameState): Payphone[] {
  const mercer = fridayPhone(s);
  return [...streetPayphones(), { id: 'phone-mercer', x: mercer.x, z: mercer.z, heading: 0, label: 'Mercer Diner phone' }];
}

const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

export function payphoneAt(s: GameState, at: Vec2 = s.player, reach = PAYPHONE_REACH): Payphone | undefined {
  let best: Payphone | undefined, distance = reach;
  for (const phone of payphones(s)) {
    const d = gap(phone, at);
    if (d <= distance) { best = phone; distance = d; }
  }
  return best;
}

export function nearestPayphone(s: GameState, at: Vec2 = s.player): { phone: Payphone; distance: number } | null {
  let best: Payphone | undefined, distance = Infinity;
  for (const phone of payphones(s)) {
    const d = gap(phone, at);
    if (d < distance) { best = phone; distance = d; }
  }
  return best ? { phone: best, distance } : null;
}

/** A compass word for the device: "240 M NE". */
export function payphoneBearing(from: Vec2, to: Vec2): string {
  const dx = to.x - from.x, dz = to.z - from.z;
  // North is −z on the city plan.
  const angle = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(angle / 45) % 8];
}
