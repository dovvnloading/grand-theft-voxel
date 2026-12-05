import type { VehicleDefinition } from './vehicle-types';

/** Street trim is shared by the renderer and the Evening Register, so an ad describes the car the street draws.
 * Changing a table or the draw order changes every parked car in the city: append, never reorder. */

// Vehicle chrome, smoked glass and interiors stay neutral: no teal cast (AGENTS.md).
export const VEHICLE_GLASS = 0x1b2a3a;
export interface StreetFinish { roughness: number; metalness: number; weathered?: boolean }
export const STREET_FINISHES: readonly StreetFinish[] = [
  { roughness: .48, metalness: .29 }, { roughness: .34, metalness: .5 }, { roughness: .4, metalness: .36 },
  { roughness: .7, metalness: .1, weathered: true },
];
export const ROOF_TONES = [0xe4e2da, 0x1f2124, 0xc9ccce, 0x6e4a35] as const;
export const GLASS_TINTS = [VEHICLE_GLASS, VEHICLE_GLASS, 0x12161b, 0x1c2d4a] as const;
export const PRIMERS = [0x8b8d89, 0x6f6f6c, 0x8e4234] as const;
export const TWO_TONE_BODIES = new Set(['hatchback', 'sedan', 'wagon', 'coupe', 'suv', 'limousine', 'pickup', 'van']);
export type StreetExtra = 'rack' | 'roof-box' | 'roof-lamps' | 'roof-ladder' | 'roof-spoiler' | 'trunk-spoiler' | 'stripes' | 'pinstripe'
  | 'band' | 'antenna' | 'primer' | 'visor' | 'mud-flaps' | 'bull-bar' | 'side-steps' | 'tonneau' | 'bed-box';
export const STREET_EXTRAS: Partial<Record<string, readonly StreetExtra[]>> = {
  hatchback: ['rack', 'roof-box', 'roof-spoiler', 'stripes', 'pinstripe', 'antenna', 'primer'],
  sedan: ['rack', 'trunk-spoiler', 'stripes', 'pinstripe', 'antenna', 'primer'],
  wagon: ['rack', 'roof-box', 'pinstripe', 'antenna', 'primer', 'mud-flaps'],
  limousine: ['pinstripe', 'antenna'],
  coupe: ['stripes', 'pinstripe', 'primer'],
  fastback: ['stripes', 'pinstripe', 'primer'],
  convertible: ['stripes', 'pinstripe'],
  suv: ['rack', 'roof-box', 'roof-lamps', 'bull-bar', 'side-steps', 'mud-flaps', 'pinstripe'],
  pickup: ['bull-bar', 'side-steps', 'mud-flaps', 'tonneau', 'bed-box', 'visor'],
  van: ['rack', 'roof-ladder', 'band', 'mud-flaps', 'visor'],
  minibus: ['band', 'mud-flaps'],
  bus: ['band', 'mud-flaps'],
  'box-truck': ['band', 'mud-flaps', 'visor'],
  'garbage-truck': ['mud-flaps', 'visor'],
  flatbed: ['mud-flaps', 'visor'],
  'tow-truck': ['mud-flaps', 'visor'],
  tanker: ['mud-flaps', 'visor'],
};
export const ROOF_EXTRAS = new Set<StreetExtra>(['rack', 'roof-box', 'roof-lamps', 'roof-ladder']);
export const BED_EXTRAS = new Set<StreetExtra>(['tonneau', 'bed-box']);
/** Regional models carry fixed factory equipment; random accessories must not cover it. */
export const REGIONAL_DETAIL_MODELS: ReadonlySet<string> = new Set([
  'ironwood-millrunner', 'meridian-avenue', 'sterling-regency', 'kestrel-gts',
  'radian-turbo', 'mariner-club', 'bramble-farmstead',
]);

/** Small deterministic generator, so a parked car looks the same every time it is rebuilt. */
export function streetRoller(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type RimStyle = 'steel' | 'chrome' | 'black' | 'body';
export interface StreetTrim {
  /** The roller after the shared draws. The renderer continues from it for stripes and primer patches. */
  roll: () => number;
  finishIndex: number;
  finish: StreetFinish;
  saturation: number;
  lightness: number;
  rimStyle: RimStyle;
  roofTone: number | null;
  glassTint: number;
  extras: Set<StreetExtra>;
}

/** The seeded street trim, in the renderer's exact draw order. */
export function streetTrim(seed: number, model: Pick<VehicleDefinition, 'id' | 'visual'>, bedLoad = false): StreetTrim {
  const roll = streetRoller(seed);
  const index = (length: number) => Math.floor(roll() * length);
  const pick = <T>(items: readonly T[]): T => items[index(items.length)];
  const style = model.visual.body;
  const finishIndex = index(STREET_FINISHES.length), finish = STREET_FINISHES[finishIndex];
  // Both draws are consumed even after a respray, so every later trim choice stays identical.
  const saturation = (roll() - .5) * .06 - (finish.weathered ? .08 : 0), lightness = (roll() - .5) * .07;
  const rimStyle = pick(['steel', 'steel', 'chrome', 'black', 'body'] as const);
  const roofTone = TWO_TONE_BODIES.has(style) && roll() < .22 ? pick(ROOF_TONES) : null;
  const glassTint = pick(GLASS_TINTS);
  const extras = new Set<StreetExtra>();
  const options = [...(REGIONAL_DETAIL_MODELS.has(model.id) ? [] : STREET_EXTRAS[style] ?? [])].filter(extra =>
    !(ROOF_EXTRAS.has(extra) && model.visual.roof !== 'plain') && !(BED_EXTRAS.has(extra) && bedLoad));
  for (let count = pick([0, 1, 1, 2, 2, 3]); count > 0 && options.length; count--) {
    const extra = options.splice(index(options.length), 1)[0];
    const clash = [ROOF_EXTRAS, BED_EXTRAS].some(group => group.has(extra) && [...extras].some(chosen => group.has(chosen)));
    if (!clash) extras.add(extra);
  }
  return { roll, finishIndex, finish, saturation, lightness, rimStyle, roofTone, glassTint, extras };
}

/** Named factory packages. Each is a combination the street trim can actually produce. */
export type FactoryPackage = 'coachman' | 'nightline' | 'grand-touring' | 'colour-keyed';
export const FACTORY_PACKAGES: Readonly<Record<FactoryPackage, { name: string; trim: string; premium: number }>> = Object.freeze({
  coachman: { name: 'Coachman', trim: 'ivory two-tone roof and chrome wheels', premium: .4 },
  nightline: { name: 'Nightline', trim: 'black wheels and smoked glass', premium: .18 },
  'grand-touring': { name: 'Grand Touring', trim: 'chrome wheels and blue-tinted glass', premium: .15 },
  'colour-keyed': { name: 'Colour-keyed', trim: 'body-colour wheels on a metallic finish', premium: .12 },
});
export const FACTORY_PACKAGE_IDS = Object.keys(FACTORY_PACKAGES) as FactoryPackage[];

export function factoryPackage(trim: Pick<StreetTrim, 'rimStyle' | 'roofTone' | 'glassTint' | 'finishIndex'>): FactoryPackage | null {
  if (trim.rimStyle === 'chrome' && trim.roofTone === ROOF_TONES[0]) return 'coachman';
  if (trim.rimStyle === 'black' && trim.glassTint === GLASS_TINTS[2]) return 'nightline';
  if (trim.rimStyle === 'chrome' && trim.glassTint === GLASS_TINTS[3]) return 'grand-touring';
  if (trim.rimStyle === 'body' && trim.finishIndex === 1) return 'colour-keyed';
  return null;
}
