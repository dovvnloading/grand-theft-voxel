import type { RareMemory } from '../../rare-types';
import type { GameState, Vec2 } from '../types';

/**
 * LE10's one event vehicle and the sculpture it carries. Kept apart from the story module, with type-only imports, so the
 * renderer can read the load without loading the long-event registry, and the story, the renderer and the checks agree on
 * one fixed envelope per configuration.
 */
export const LE10_FLAT = 'rare-le10-flat';

/** full: every component clamped in. open: Tavian's gauge and Ines's level out, Veda's own frame showing. */
export type LoadForm = 'full' | 'open';
/** reach: the arm out over the right flank. trail: turned on its cradle, arm over the tail. fold: arm pinned back along the bed. */
export type LoadPose = 'reach' | 'trail' | 'fold';

/** The bed centre, in the flatbed's own frame (+x right, +z towards the tail), and the bed's surface height. */
export const BED_Z = .986, BED_Y = 1.23;
/** The arm's fixed band above the street: it clears people and cars, and meets lamp posts, walls, vans and trucks. */
export const ARM_LOW = 1.95, ARM_HIGH = 2.55;
/** Conservative speeds for the load: above RING the clamped tools ring; above SLIP for long the straps creep. */
export const RING_SPEED = 7.5, SLIP_SPEED = 10;

export interface ArmBox { x0: number; x1: number; z0: number; z1: number }
/**
 * The overhanging arm as a fixed rectangle in the flatbed's frame. The body itself (2.45 m by 6.8 m) is physics' business;
 * nothing else of the piece leaves the bed. A folded arm lies inside the bed.
 */
export function armBox(form: LoadForm, pose: LoadPose): ArmBox | null {
  if (pose === 'fold') return null;
  // The full arm ends in Ines Corr's level, clamped crosswise (0.9 m); the open frame ends in Veda's own forked hand.
  if (form === 'full') return pose === 'reach' ? { x0: .95, x1: 2.375, z0: .5, z1: 1.47 } : { x0: -.47, x1: .47, z0: 3.25, z1: 5.0 };
  return pose === 'reach' ? { x0: .95, x1: 1.66, z0: .74, z1: 1.24 } : { x0: -.25, x1: .25, z0: 3.25, z1: 4.3 };
}
/** Overall footprint of the loaded vehicle in its own frame, for the outline painted on the ground. */
export function footprint(form: LoadForm, pose: LoadPose): ArmBox {
  const body = { x0: -1.225, x1: 1.225, z0: -3.4, z1: 3.4 }, arm = armBox(form, pose);
  return arm ? { x0: Math.min(body.x0, arm.x0), x1: Math.max(body.x1, arm.x1), z0: Math.min(body.z0, arm.z0), z1: Math.max(body.z1, arm.z1) } : body;
}
/** A rectangle given in a vehicle's own frame, placed in the world as an oriented box. */
export function placeBox(car: Vec2 & { heading: number }, box: ArmBox, grow = 0): { x: number; z: number; heading: number; width: number; length: number } {
  const cx = (box.x0 + box.x1) / 2, cz = (box.z0 + box.z1) / 2, h = car.heading;
  // Local +x is the right flank (cos h, sin h); local +z runs to the tail (-sin h, cos h).
  return { x: car.x + cx * Math.cos(h) - cz * Math.sin(h), z: car.z + cx * Math.sin(h) + cz * Math.cos(h), heading: h,
    width: box.x1 - box.x0 + grow * 2, length: box.z1 - box.z0 + grow * 2 };
}

/**
 * What rides on the bed, from the story's own facts: form|pose|marks, or '' for an empty bed. Marks are scrape (bright
 * metal along the outer arm), nick (the same on Veda's forked hand), slack (a strap that crept), tags (custody tags on the
 * named pieces), bent (the joint brace wrenched) and case (Veda's tool case strapped behind the cab, holding the tools).
 * Before anyone has agreed to anything the whole piece stands on the bed as Veda brought it; once the story is settled
 * nothing rides on any flatbed.
 */
export function le10Look(s: GameState): string {
  const record = s.rare.records.LE10;
  const active = s.rare.active?.id === 'LE10' ? s.rare.active : null, paused = record?.long?.suspended ?? null;
  const m: RareMemory | undefined = active ?? paused ?? record;
  if (!m) return 'full|reach|';
  if (!active && !paused && record?.completed || m.flags.unloaded) return '';
  const cased = m.text['case.at'] === 'bed';
  if (m.flags.onPlinth) return cased ? '||case' : '';
  const form = loadForm(m), pose = loadPose(m);
  const marks = [form === 'full' ? (m.values['scrape.arm'] ?? 0) > 0 ? 'scrape' : '' : (m.values['scrape.hand'] ?? 0) > 0 ? 'nick' : '',
    m.flags.slack ? 'slack' : '', m.flags.tagged ? 'tags' : '', m.text['cond.gauge'] === 'broken' && m.text['cust.gauge'] === 'armature' ? 'bent' : '',
    cased ? 'case' : ''].filter(Boolean);
  return `${form}|${pose}|${marks.join(',')}`;
}
export const loadForm = (m: RareMemory): LoadForm => m.text.form === 'open' ? 'open' : 'full';
export const loadPose = (m: RareMemory): LoadPose => m.flags.folded ? 'fold' : m.text.orient === 'trail' ? 'trail' : 'reach';
