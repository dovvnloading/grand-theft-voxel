import type { CrimeActorView } from '../core/crime-types';
import type { StreetWardrobe } from './models';

type Appearance = {
  variant: 'civilian' | 'guard' | 'officer' | 'patrol';
  wardrobe?: StreetWardrobe;
  skin: number;
};
const skinTones = [0x9f6e52, 0xc59a7d, 0x895d48, 0xd6a984, 0xb68868, 0x76513e];

/** Faces vary independently of affiliation; the crew reads through clothing. */
export function crimeAppearance(actor: CrimeActorView, id: string): Appearance {
  const seed = Array.from(actor.rivalId ?? id).reduce((hash, letter) => Math.imul(hash, 31) + letter.charCodeAt(0) >>> 0, 17);
  const skin = skinTones[seed % skinTones.length];
  if (actor.role === 'responder') return { variant: 'patrol', skin };
  if (actor.role === 'victim') {
    const clothes: StreetWardrobe[] = ['coat', 'apron', 'overalls', 'headphones', 'suit'];
    return { variant: 'civilian', wardrobe: clothes[(seed >>> 5) % clothes.length], skin };
  }
  switch (actor.gangId) {
    case 'hookline': return { variant: 'civilian', wardrobe: seed % 2 ? 'slicker' : 'overalls', skin };
    case 'velvet-ledger': return { variant: 'civilian', wardrobe: 'suit', skin };
    case 'spur-dogs': return { variant: 'civilian', wardrobe: 'bomber', skin };
    case 'gilt-security': return { variant: 'civilian', wardrobe: 'coat', skin };
    case 'after-hours': return { variant: 'officer', skin };
    default: return { variant: 'civilian', wardrobe: seed % 2 ? 'hood' : 'coat', skin };
  }
}
