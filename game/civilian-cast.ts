import type { CityDistrictId } from './city-content';

type Headwear = 'hair' | 'knit' | 'helmet' | 'cap' | 'brim' | 'toque' | 'phones';
type Garment = 'jacket' | 'vest' | 'overall' | 'apron' | 'suit' | 'coat' | 'dress' | 'hood' | 'jersey';
type Carry = 'none' | 'pail' | 'toolbox' | 'parcel' | 'satchel' | 'folio' | 'tote' | 'paper' | 'camera' | 'record' | 'guitar' | 'cane' | 'radio' | 'cup';

function costume(head: Headwear, garment: Garment, carry: Carry, colors: readonly number[], trim: number) {
  return { head, garment, carry, colors, trim };
}

/** Large shapes and carried objects are the primary identifiers at street camera scale. */
export const CIVILIAN_CAST = {
  stevedore: costume('knit', 'overall', 'pail', [0x79908c, 0xb47955, 0x8598aa], 0x364d5b),
  rigger: costume('helmet', 'vest', 'none', [0xc37d38, 0xe0a248, 0x9ca14f], 0xf2d991),
  mechanic: costume('cap', 'overall', 'toolbox', [0x526d82, 0x687e73, 0x978066], 0x34484b),
  welder: costume('knit', 'apron', 'none', [0x84938a, 0xa28f75, 0x606e86], 0x995e3a),
  courier: costume('cap', 'jacket', 'parcel', [0xb76b4e, 0x577c89, 0x73916d], 0xe5c090),
  ferryman: costume('cap', 'coat', 'radio', [0x424e64, 0x536b77, 0x687d89], 0xddc394),
  fishmonger: costume('brim', 'apron', 'none', [0x5b808c, 0x739087, 0x966e56], 0xe4d6b8),
  cook: costume('toque', 'jacket', 'none', [0xe4dbc2, 0xd1d6c4, 0xc4bdac], 0xa66148),
  server: costume('hair', 'apron', 'cup', [0xba8580, 0x7b9e96, 0x728a9e], 0xf1d9a5),
  nurse: costume('hair', 'jacket', 'satchel', [0x78aba2, 0x98a9c4, 0x86abb4], 0xe7e4d3),
  shopper: costume('hair', 'coat', 'tote', [0x9b5b68, 0x6c8e88, 0xc99761], 0xcdb183),
  pensioner: costume('brim', 'coat', 'cane', [0x91755d, 0x847d93, 0x669087], 0xd3c2ac),
  student: costume('phones', 'hood', 'satchel', [0x9986a4, 0x729899, 0xc28764], 0x5b667e),
  runner: costume('hair', 'jersey', 'none', [0xaf6860, 0x72a6a0, 0x8876ae], 0xebe4cd),
  postie: costume('cap', 'jacket', 'satchel', [0x758fa7, 0x829caa, 0x657a92], 0x384c61),
  clerk: costume('hair', 'suit', 'folio', [0x667b80, 0x887f86, 0x767889], 0xc5bc9e),
  reporter: costume('brim', 'coat', 'camera', [0xbda785, 0xa58f7c, 0x959775], 0x514a46),
  attorney: costume('hair', 'suit', 'folio', [0x565b6e, 0x736378, 0x576964], 0xb77e73),
  gardener: costume('brim', 'overall', 'pail', [0x899565, 0xa2895a, 0x829286], 0x5d745c),
  regular: costume('hair', 'jacket', 'paper', [0xba9b73, 0x778b9e, 0xa88087], 0xe6dcbe),
  musician: costume('knit', 'coat', 'guitar', [0x9b6866, 0x788674, 0x706681], 0xc89055),
  dancer: costume('hair', 'dress', 'none', [0xb77594, 0x7e8db1, 0x94906c], 0xd5b6b1),
  collector: costume('phones', 'jacket', 'record', [0x9684aa, 0x657d94, 0xac8367], 0xe4b376),
  stagehand: costume('cap', 'vest', 'radio', [0x696b79, 0x657478, 0x667d80], 0xc1a584),
} as const;

export type CivilianRole = keyof typeof CIVILIAN_CAST;
const neighborhoods: Record<CityDistrictId, readonly CivilianRole[]> = {
  breakwater: ['stevedore', 'rigger', 'fishmonger', 'ferryman', 'courier', 'cook', 'server'],
  'low-ward': ['shopper', 'nurse', 'pensioner', 'server', 'student', 'fishmonger', 'regular'],
  switchyard: ['mechanic', 'rigger', 'welder', 'courier', 'stevedore', 'postie'],
  'municipal-core': ['clerk', 'attorney', 'reporter', 'postie', 'courier', 'nurse'],
  'crown-hill': ['attorney', 'gardener', 'runner', 'clerk', 'pensioner', 'shopper'],
  blackglass: ['dancer', 'musician', 'collector', 'stagehand', 'server', 'student'],
};
const commuters: readonly CivilianRole[] = ['shopper', 'student', 'regular', 'courier', 'runner', 'postie', 'pensioner'];
const skin = [0x684638, 0x835443, 0xa06b50, 0xb97d5d, 0xc89676, 0xd4aa88, 0xe2b99a, 0xe6c6a9];
const hair = [0x292524, 0x40302b, 0x684c38, 0x945e43, 0xb18d5d, 0x807c72, 0xc0b6a2];
const pants = [0x354958, 0x5d6358, 0x594846, 0x484252, 0x354c4b, 0x786951];

export function dressCivilian(random: () => number, district?: CityDistrictId, casting?: CivilianRole) {
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const role = casting ?? pick(district && random() < .76 ? neighborhoods[district] : commuters);
  return { role, cloth: pick(CIVILIAN_CAST[role].colors), skin: pick(skin), hair: pick(hair), pants: pick(pants),
    haircut: Math.floor(random() * 4), stature: .88 + random() * .22, build: .85 + random() * .36,
    features: Math.floor(random() * 8) };
}
