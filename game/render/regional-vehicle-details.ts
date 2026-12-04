import * as THREE from 'three';
import type { VehicleDefinition } from '../vehicle-types';

type Part = (material: THREE.Material, x: number, y: number, z: number,
  width: number, height: number, depth: number, name?: string) => THREE.Mesh;
export interface RegionalVehicleDetailKit {
  definition: VehicleDefinition;
  /** Uses the production construction cube so details join the same baked body. */
  part: Part;
  paint: THREE.Material; darker: THREE.Material; accent: THREE.Material; trim: THREE.Material;
  rubber: THREE.Material; cabin: THREE.Material; glass: THREE.Material; brakeLamp: THREE.Material;
  deck: number; roofY: number; roofZ: number;
  /** Authored work cargo takes precedence over the reference bed load. */
  bedLoad?: string;
}

const regionalDetails = new Set([
  'ironwood-millrunner', 'meridian-avenue', 'sterling-regency', 'kestrel-gts',
  'radian-turbo', 'mariner-club', 'bramble-farmstead',
]);
export const hasRegionalVehicleDetails = (modelId: string): boolean => regionalDetails.has(modelId);

/** Factory equipment is fixed per model. Finish and wheel variation remain in
 * the production renderer, while random accessories must not cover this kit.
 * Front is negative Z; all hard equipment fits the catalogue footprint. */
export function addRegionalVehicleDetails(k: RegionalVehicleDetailKit): void {
  if (!hasRegionalVehicleDetails(k.definition.id)) return;
  const { definition, part: p, paint, darker, accent, trim, rubber, cabin, glass, brakeLamp, deck } = k;
  const w = definition.spec.width, l = definition.spec.length, h = definition.visual.height;
  const materials = new Map<number, THREE.Material>();
  const solid = (color: number) => {
    let material = materials.get(color);
    if (!material) { material = new THREE.MeshStandardMaterial({ color, roughness: .8 }); materials.set(color, material); }
    return material;
  };
  // Allocate only colors actually attached; the production bake owns disposal.
  const lens = () => solid(0xe0dbbf), marker = () => solid(0xc9903e);
  const sides = [-1, 1];
  // The shared mirror housings sit above the waist. Short stems join them to
  // the body, especially visible against the low bonnets of the two coupes.
  for (const side of sides) p(rubber, side * w * .46, deck + .09, -l * .21, .04, .18, .06);
  const rearWiper = (z: number, y: number) => {
    p(rubber, 0, y, z, .1, .08, .035);
    const arm = p(rubber, -.16, y + .045, z + .008, .39, .025, .025); arm.rotation.z = -.18;
  };
  const insetGrille = (width: number, y: number, bars: number, vertical = false) => {
    p(trim, 0, y, -l / 2 + .005, width + .09, .27, .07);
    p(rubber, 0, y, -l / 2 - .034, width, .21, .025);
    for (let i = 0; i < bars; i++) p(trim, vertical ? (i - (bars - 1) / 2) * width / bars : 0,
      y + (vertical ? 0 : (i - (bars - 1) / 2) * .16 / bars), -l / 2 - .05,
      vertical ? .022 : width * .95, vertical ? .18 : .016, .018);
  };
  const sill = (material: THREE.Material, y: number, thickness: number, span: number) => {
    for (const side of sides) p(material, side * w * .475, y, 0, .055, thickness, span);
  };
  const hoodBadge = () => {
    p(trim, 0, deck + .088, -l * .405, .10, .028, .14);
    p(accent, 0, deck + .107, -l * .405, .048, .015, .08);
  };
  switch (definition.id) {
    case 'ironwood-millrunner': {
      // Cab protector, visible timber ends, three pairs of stakes and ratchets.
      // The bed's forward bulkhead sits clear of the standard exhaust stack.
      const floor = deck + .175, loadZ = l * .17;
      for (const side of sides) {
        p(darker, side * w * .435, floor + .66, -l * .12, .09, 1.32, .09);
        for (const z of [-.07, .20, .40]) {
          p(accent, side * w * .445, floor + .5, l * z, .10, 1.0, .11);
          p(trim, side * w * .45, floor + .06, l * z, .13, .17, .18);
        }
        p(rubber, side * w * .426, .30, l * .35 + .51, .32, .49, .045);
        p(darker, side * w * .39, .64, -l * .045, .40, .35, l * .18);
        p(trim, side * w * .475, .64, -l * .045, .025, .23, l * .145);
        p(rubber, side * w * .48, .66, -l * .04, .025, .04, .16);
        for (const z of [-.17, .06, .31]) p(marker(), side * w * .48, floor - .08, l * z, .035, .08, .12);
      }
      for (const y of [.16, .73, 1.25]) p(darker, 0, floor + y, -l * .12, w * .9, .07, .09);
      for (let bar = -3; bar <= 3; bar++) p(trim, bar * w * .11, floor + .72, -l * .12, .035, 1.05, .04);
      if (!k.bedLoad) {
        const bark = solid(0x745139), cut = solid(0xb99a69), strap = solid(0xa97835);
        for (let row = 0; row < 2; row++) for (let column = 0; column < 3 - row; column++) {
          const x = (column - (2 - row) / 2) * .59, y = floor + .24 + row * .43;
          const length = l * (.45 - column * .012 + row * .012), z = loadZ + (column % 2 ? .06 : 0);
          p(bark, x, y, z, .52, .34, length);
          p(bark, x, y, z, .36, .48, length);
          for (const end of sides) {
            p(cut, x, y, z + end * (length / 2 + .012), .40, .32, .025);
            p(bark, x, y, z + end * (length / 2 + .029), .16, .13, .012);
          }
          p(darker, x - .16, y + .19, z, .035, .025, length * .93);
        }
        for (const z of [-.01, .34]) {
          p(strap, 0, floor + .94, l * z, w * .61, .045, .075);
          for (const side of sides) {
            const tie = p(strap, side * w * .375, floor + .51, l * z, .05, .93, .075); tie.rotation.z = side * .38;
            p(trim, side * w * .445, floor + .08, l * z, .07, .16, .14);
          }
        }
      }
      p(trim, 0, .29, l * .478, w * .87, .12, .13);
      for (const side of sides) {
        p(trim, side * w * .31, .47, l * .46, .08, .38, .10);
        p(marker(), side * w * .3, floor - .035, l * .455, w * .22, .08, .028);
      }
      // Two climb treads and a sun visor identify the cab from normal driving zoom.
      for (const side of sides) for (let step = 0; step < 2; step++) p(trim, side * w * .455,
        .35 + step * .23, -l * .22, .18, .055, .51 - step * .06);
      p(darker, 0, h + .025, -l * .455, w * .84, .055, .16);
      break;
    }
    case 'meridian-avenue': {
      // Long luggage rails, rear screen wiper and split-height lamp clusters.
      insetGrille(w * .35, deck - .15, 4); hoodBadge();
      sill(rubber, deck - .36, .13, l * .49);
      for (const side of sides) {
        p(accent, side * w * .475, deck - .13, l * .02, .023, .045, l * .79);
        p(rubber, side * w * .4, h * .68, l * .44, .16, h * .40, .055);
        p(brakeLamp, side * w * .4, h * .72, l * .447, .115, h * .26, .025, 'brake-light');
        p(lens(), side * w * .4, h * .56, l * .447, .115, .11, .028);
        p(rubber, side * w * .43, .26, l * .32 + .43, .25, .32, .035);
      }
      p(darker, 0, h + .075, l * .421, w * .78, .07, .18);
      p(brakeLamp, 0, h - .035, l * .441, w * .30, .045, .028, 'brake-light');
      rearWiper(l * .44 + .017, h * .68);
      p(trim, 0, deck + .16, l * .472, w * .32, .055, .035);
      // Keep the aperture between the rack's transverse bars.
      p(glass, 0, h + .069, k.roofZ, w * .47, .021, l * .15, 'vehicle-glass');
      break;
    }
    case 'sterling-regency': {
      // A deep vertical grille, restrained coach line and smoked roof aperture.
      insetGrille(w * .41, deck - .13, 11, true); hoodBadge();
      for (const side of sides) {
        p(accent, side * w * .477, deck - .10, 0, .018, .025, l * .82);
        p(trim, side * w * .473, deck - .37, 0, .035, .055, l * .49);
        p(darker, side * w * .29, deck - .43, -l * .48, w * .17, .14, .08);
        p(lens(), side * w * .29, deck - .43, -l * .491, w * .115, .07, .035);
        // A small crest stands on the rear roof pillar, clear of the glass pane.
        p(accent, side * w * .425, h * .82, l * .274, .035, .10, .085);
        p(trim, side * w * .335, deck - .07, l * .501, w * .23, .205, .025);
        p(brakeLamp, side * w * .335, deck - .07, l * .508, w * .19, .13, .025, 'brake-light');
      }
      p(trim, 0, h + .067, l * .025, w * .53, .019, l * .19);
      p(glass, 0, h + .081, l * .025, w * .47, .021, l * .16, 'vehicle-glass');
      p(trim, 0, deck + .079, l * .405, w * .31, .021, .06);
      p(accent, 0, deck + .096, l * .405, .10, .017, .06);
      break;
    }
    case 'kestrel-gts': {
      // Grand tourer: wide lower intake, paired heat extractors and rear diffuser.
      p(darker, 0, deck - .26, -l / 2 + .01, w * .87, .20, .14);
      p(rubber, 0, deck - .25, -l / 2 - .065, w * .56, .13, .02);
      p(trim, 0, deck - .25, -l / 2 - .079, w * .48, .025, .012);
      p(rubber, 0, .29, -l / 2 + .01, w * .93, .055, .14);
      for (const side of sides) {
        p(rubber, side * w * .235, deck + .079, -l * .322, w * .19, .025, l * .13);
        for (let rib = 0; rib < 5; rib++) p(darker, side * w * .235, deck + .101,
          -l * .37 + rib * l * .024, w * .175, .018, .025);
        p(rubber, side * w * .472, deck - .12, l * .265, .035, .20, .32);
        for (let fin = 0; fin < 3; fin++) p(paint, side * w * .487, deck - .18 + fin * .055,
          l * .265, .019, .018, .28);
        p(darker, side * w * .467, deck - .39, 0, .09, .10, l * .47);
        p(trim, side * w * .3, .27, l * .476, .14, .11, .18);
        p(rubber, side * w * .3, .27, l * .498, .09, .065, .025);
      }
      p(rubber, 0, .31, l * .469, w * .66, .14, .23);
      for (let fin = -2; fin <= 2; fin++) p(darker, fin * w * .12, .27, l * .468, .035, .20, .24);
      hoodBadge();
      break;
    }
    case 'radian-turbo': {
      // Period tuner: exposed intercooler, offset hood intake and wing endplates.
      p(paint, 0, deck - .40, -l / 2 - .025, w * .92, .22, .08);
      p(rubber, 0, deck - .40, -l / 2 - .070, w * .61, .16, .025);
      for (let row = 0; row < 4; row++) p(trim, 0, deck - .455 + row * .036, -l / 2 - .089,
        w * .53, .016, .012);
      for (const side of sides) {
        p(rubber, side * w * .38, deck - .4, -l * .497, .19, .12, .025);
        p(paint, side * w * .478, deck - .37, 0, .075, .14, l * .48);
        p(accent, side * w * .474, deck - .13, l * .015, .018, .032, l * .68);
        p(darker, side * w * .455, deck + .31, l * .39, .05, .23, l * .09);
        p(marker(), side * w * .479, deck - .075, -l * .18, .025, .065, .10);
      }
      p(paint, -w * .14, deck + .115, -l * .315, w * .35, .11, l * .12);
      p(rubber, -w * .14, deck + .115, -l * .377, w * .285, .065, .025);
      for (let slit = 0; slit < 3; slit++) p(rubber, w * .24, deck + .083,
        -l * .35 + slit * .115, w * .18, .022, .045);
      p(rubber, 0, .29, -l / 2 + .01, w * .94, .045, .14);
      p(trim, w * .29, .28, l * .478, .19, .16, .17);
      p(rubber, w * .29, .28, l * .499, .13, .10, .025);
      break;
    }
    case 'mariner-club': {
      // The open cabin needs furniture, not an empty black rectangle: door cards,
      // stitched headrests, dashboard instruments, steering rim and twin hoops.
      for (const side of sides) {
        p(accent, side * w * .385, deck + .18, l * .02, .055, .27, l * .34);
        p(trim, side * w * .367, deck + .23, -l * .035, .035, .04, .17);
        p(accent, side * w * .2, deck + .39, l * .135, w * .20, .19, .13);
        p(cabin, side * w * .2, deck + .33, l * .119, .025, .19, .022);
        const x = side * w * .2, z = l * .205;
        for (const edge of sides) p(trim, x + edge * .18, deck + .52, z, .055, .41, .065);
        p(trim, x, deck + .73, z, .415, .065, .065);
        p(rubber, side * w * .31, deck - .37, -l * .48, .22, .14, .07);
        p(lens(), side * w * .31, deck - .37, -l * .493, .14, .07, .035);
      }
      p(cabin, 0, deck + .22, -l * .15, w * .70, .20, .27);
      p(accent, 0, deck + .335, -l * .15, w * .64, .025, .23);
      for (const x of [-w * .23, -w * .14]) p(lens(), x, deck + .26, -l * .114, .09, .075, .02);
      // A stepped steering rim reads as a small square in the voxel language.
      for (const side of sides) {
        p(rubber, -w * .2 + side * .11, deck + .35, -l * .088, .04, .18, .04);
        p(rubber, -w * .2, deck + .35 + side * .09, -l * .088, .26, .04, .04);
      }
      p(trim, -w * .2, deck + .35, -l * .083, .18, .03, .03);
      p(rubber, 0, deck + .18, l * .025, .16, .16, .42);
      p(trim, 0, deck + .30, -l * .018, .045, .14, .045);
      p(cabin, 0, deck + .385, -l * .018, .085, .065, .075);
      p(glass, 0, deck + .49, l * .238, w * .53, .27, .035, 'vehicle-glass');
      p(darker, 0, deck + .18, l * .275, w * .77, .08, .27);
      p(brakeLamp, 0, deck + .24, l * .31, w * .24, .045, .035, 'brake-light');
      insetGrille(w * .30, deck - .15, 3); hoodBadge();
      break;
    }
    case 'bramble-farmstead': {
      // Window guard is behind the cab, leaving the screen and door handles clear.
      const guardZ = -l / 2 - .075;
      for (const side of sides) {
        p(darker, side * w * .38, deck + .68, l * .014, .075, 1.08, .075);
        p(trim, side * w * .455, .37, -.03, .16, .06, l * .43);
        p(rubber, side * w * .431, .27, l * .32 + .43, .28, .34, .04);
        p(darker, side * w * .23, deck - .15, guardZ, .065, .55, .07);
        p(darker, side * w * .23, .465, -l / 2 - .015, .065, .12, .16);
        p(trim, side * w * .24, .42, l * .468, .075, .21, .10);
        p(marker(), side * w * .405, deck + .25, l * .44 + .075, .09, .085, .025);
      }
      for (const y of [.20, .72, 1.22]) p(darker, 0, deck + y, l * .014, w * .8, .06, .075);
      for (let bar = -3; bar <= 3; bar++) p(trim, bar * w * .105, deck + .71, l * .014, .025, .93, .035);
      p(darker, 0, deck + .105, guardZ, w * .51, .065, .07);
      p(trim, 0, .35, l * .48, .17, .14, .17);
      p(rubber, 0, .45, l * .482, .12, .11, .10);
      if (!k.bedLoad) {
        const timber = solid(0xb79b65), straw = solid(0xbba66c), binding = solid(0x6a6649);
        const floor = deck + .12;
        p(darker, 0, floor + .22, l * .092, w * .76, .40, .37);
        p(trim, 0, floor + .43, l * .092, w * .79, .055, .40);
        for (const side of sides) p(rubber, side * w * .27, floor + .27, l * .126, .11, .07, .04);
        for (const side of sides) {
          const x = side * w * .18, z = l * .286;
          p(straw, x, floor + .24, z, w * .31, .43, l * .21);
          for (const band of sides) {
            p(binding, x, floor + .466, z + band * l * .055, w * .32, .026, .035);
            for (const edge of sides) p(binding, x + edge * w * .156, floor + .24,
              z + band * l * .055, .018, .43, .035);
          }
          for (let slit = -1; slit <= 1; slit++) p(timber, x + slit * w * .085, floor + .474, z,
            .025, .012, l * .18);
        }
      }
      insetGrille(w * .36, deck - .15, 4);
      break;
    }
  }
}
