import type { CityDistrictId } from '../city-content';
import { concrete, copper, glass, iron, ivory, slate, wood, zinc, type Surface } from './building-kit';
import type { Part } from './building-parts';
import { Finish } from './city-surfaces';
import { member } from './structural-members';

/** A later flat-roofed extension. Size the access and equipment in metres after fitting the parcel. */
export function roofTerrace(p: Part, district: CityDistrictId, w: number, d: number, floor: number, seed: number): void {
  const side = (seed & 1) ? 1 : -1, end = -side * w * .31, long = Math.min(w * .29, 4.6), deep = Math.min(d - .68, 2.65);
  for (const s of [-1, 1]) {
    p(0, s * (d / 2 - .09), w, .18, floor, floor + .56, ...concrete);
    p(s * (w / 2 - .09), 0, .18, d - .25, floor, floor + .56, ...concrete);
  }
  if (d < 3.15 || w < 9.2) {
    p(0, 0, Math.min(w * .57, 3.8), Math.min(d * .55, 1.4), floor, floor + .20, ...iron);
    p(0, 0, Math.min(w * .56, 3.71), Math.min(d * .55, 1.4), floor + .20, floor + .59, ...glass, [1, 0, 0, 0]);
    return;
  }
  const skin: Surface = district === 'blackglass' ? [0x745b69, Finish.paint] : district === 'low-ward' ? [0x987058, Finish.brick] : concrete;
  const doorZ = -d * .30;
  p(end, 0, long, deep, floor, floor + 2.36, ...skin);
  p(end, 0, long + .18, deep + .18, floor + 2.36, floor + 2.60, ...slate, [1, .81, 0, .085]);
  const face = end + side * (long / 2 + .045);
  p(face, 0, .10, 1.03, floor + .04, floor + 2.07, ...iron);
  p(face + side * .045, 0, .065, .84, floor + .09, floor + 1.99, ...wood);
  p(face + side * .07, 0, .09, .50, floor + 1.32, floor + 1.75, ...glass);
  const cx = side * w * .22, span = Math.min(w * .33, 6.4), depth = Math.min(d - .86, 3.55);
  if (district === 'crown-hill' || district === 'municipal-core') {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(cx + sx * span * .43, sz * depth * .42, .19, .19, floor, floor + 2.32, ...(district === 'crown-hill' ? wood : copper));
    for (const sz of [-1, 1]) p(cx, sz * depth * .42, span, .19, floor + 2.24, floor + 2.47, ...wood);
    const slats = Math.ceil(span / .69);
    for (let i = 0; i < slats; i++) p(cx + ((i + .5) / slats - .5) * span, 0, .20, depth, floor + 2.46, floor + 2.59, ...ivory);
    p(cx, depth * .31, span * .68, .66, floor, floor + .49, ...concrete);
    p(cx, depth * .31, span * .64, .58, floor + .49, floor + .80, 0x657a59, Finish.lawn);
  } else if (district === 'low-ward') {
    for (const s of [-1, 1]) {
      p(cx + s * span * .44, 0, .16, .16, floor, floor + 1.84, ...wood);
      p(cx + s * span * .44, 0, .14, depth * .77, floor + 1.79, floor + 1.94, ...wood);
    }
    for (const s of [-1, 1]) {
      const z = s * depth * .31;
      member(p, [cx - span * .44, floor + 1.9, z], [cx, floor + 1.72, z], .07, .08, iron);
      member(p, [cx, floor + 1.72, z], [cx + span * .44, floor + 1.9, z], .07, .08, iron);
      p(cx + s * .36, z, Math.min(span * .42, 1.6), .095, floor + .88, floor + 1.77, ...(s < 0 ? ivory : glass));
    }
  } else {
    // Intake and exhaust are set on two sleepers. Their access side opens onto the clear strip.
    const length = Math.min(span, 4.45), depthUnit = Math.min(depth * .68, 1.87);
    for (const sx of [-1, 1]) p(cx + sx * length * .34, 0, .32, depthUnit + .35, floor, floor + .22, ...wood);
    p(cx, 0, length, depthUnit, floor + .22, floor + 1.40, ...zinc);
    for (const sx of [-1, 1]) {
      p(cx + sx * length * .245, 0, length * .41, depthUnit * .75, floor + 1.40, floor + 1.51, ...iron);
      for (let i = -1; i <= 1; i++) p(cx + sx * length * .245, depthUnit * i * .22, length * .32, .10, floor + 1.51, floor + 1.59, ...concrete);
    }
    const wallEnd = end + side * long / 2;
    const plantEnd = cx - side * length / 2;
    p((wallEnd + plantEnd) / 2, doorZ, Math.abs(wallEnd - plantEnd) + .18, .35, floor, floor + .26, ...copper);
    member(p, [plantEnd, floor + .16, doorZ], [plantEnd, floor + .46, 0], .31, .30, copper);
  }
}
