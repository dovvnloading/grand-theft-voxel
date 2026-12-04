import * as THREE from 'three';

/** Construction stays in the fleet's shared cube/material batch, including moving machinery. */
export interface FarmVehicleMaterials {
  paint: THREE.Material; darker: THREE.Material; accent: THREE.Material; trim: THREE.Material;
  rubber: THREE.Material; cabin: THREE.Material; glass: THREE.Material;
  headlight: THREE.Material; brakeLamp: THREE.Material; amber: THREE.Material;
}
type BoxBuilder = (parent: THREE.Object3D, material: THREE.Material, x: number, y: number, z: number,
  width: number, height: number, depth: number, name?: string) => THREE.Mesh;
export interface FarmVehicleParts {
  wheelPivots: THREE.Group[]; wheelRadii: number[]; riderPivot: THREE.Group;
  headerReel?: THREE.Group; headerAuger?: THREE.Group;
  roofY: number; roofZ: number;
  headlightY: number; headlightFront: number; headlightSide: number;
}
export interface FarmVehicleBuild {
  group: THREE.Group; modelId: string; width: number; length: number; height: number;
  materials: FarmVehicleMaterials; box: BoxBuilder;
}

/** Each machine has a complete work-ready body, not a car chassis with farm accessories. */
export function buildFarmVehicle(options: FarmVehicleBuild): FarmVehicleParts | undefined {
  const { group: g, modelId, width: w, length: l, height: h, materials: m, box: makeBox } = options;
  const combine = modelId === 'threshing-king';
  const orchard = modelId === 'fieldhand-orchard';
  if (!combine && !orchard && modelId !== 'fieldhand-rowcrop' && modelId !== 'fieldhand-tractor') return undefined;
  // The farm body shares each box's eight corners. Flat face shading in the fleet bake
  // keeps the exact voxel faces while avoiding three copies of every opaque vertex.
  // Glass and animated lamps retain the standard cube layout used by their damage rigs.
  const compactCube = new THREE.BufferGeometry();
  compactCube.setAttribute('position', new THREE.Float32BufferAttribute([
    -.5, -.5, -.5, .5, -.5, -.5, .5, .5, -.5, -.5, .5, -.5,
    -.5, -.5, .5, .5, -.5, .5, .5, .5, .5, -.5, .5, .5,
  ], 3));
  compactCube.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  compactCube.setIndex([
    0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7,
    0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5,
    0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2,
  ]);
  compactCube.computeVertexNormals();
  const box: BoxBuilder = (parent, material, x, y, z, width, height, depth, name) => {
    const mesh = makeBox(parent, material, x, y, z, width, height, depth, name);
    const surface = material as THREE.MeshStandardMaterial;
    if (!surface.emissive || surface.emissiveIntensity === 0 || surface.emissive.getHex() === 0) {
      mesh.geometry = compactCube;
      mesh.userData.fleetGeometry = true; mesh.userData.fleetFlatShading = true;
    }
    return mesh;
  };
  const wheelPivots: THREE.Group[] = [], wheelRadii: number[] = [];
  const warning = new THREE.MeshStandardMaterial({ color: 0xe8b342, roughness: .72 });
  const seat = new THREE.MeshStandardMaterial({ color: 0x574a39, roughness: .91 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xb88e6d, roughness: .87 });
  const coat = new THREE.MeshStandardMaterial({ color: orchard ? 0x665442 : 0x5a6854, roughness: .92 });
  const beacon = m.amber.clone(), beaconOther = m.amber.clone();
  const p = (material: THREE.Material, x: number, y: number, z: number,
    width: number, height: number, depth: number, name?: string) => box(g, material, x, y, z, width, height, depth, name);
  const beam = (parent: THREE.Object3D, material: THREE.Material, a: number[], b: number[], width: number, depth = width) => {
    const from = new THREE.Vector3(a[0], a[1], a[2]), to = new THREE.Vector3(b[0], b[1], b[2]), delta = to.sub(from);
    const center = from.addScaledVector(delta, .5);
    const mesh = box(parent, material, center.x, center.y, center.z, width, delta.length(), depth);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    return mesh;
  };
  const pane = (x: number, y: number, z: number, width: number, height: number, depth: number) => {
    const across = width > depth, span = across ? width : depth, count = Math.max(1, Math.ceil(span / .48));
    for (let i = 0; i < count; i++) p(m.glass,
      x + (across ? (i - (count - 1) / 2) * span / count : 0), y,
      z + (across ? 0 : (i - (count - 1) / 2) * span / count),
      across ? width / count : width, height, across ? depth : depth / count, 'vehicle-glass');
  };
  const plate = (x: number, y: number, z: number, width: number, height: number) => {
    p(m.accent, x, y, z, width, height, .025);
    for (let i = -1; i <= 1; i++) p(m.cabin, x + i * width * .23, y, z - .018, width * .12, height * .42, .012);
  };
  const wheel = (side: number, z: number, radius: number, tireWidth: number, steering: 'front' | 'rear' | false) => {
    const pivot = new THREE.Group(); pivot.name = steering === 'front' ? 'wheel-front' : steering === 'rear' ? 'wheel-rear-steer' : 'wheel-rear';
    // Reserve yaw travel and the outer hub cap, as well as the nominal tire width.
    const envelope = steering ? (tireWidth / 2 + .045) * Math.cos(.48) + radius * Math.sin(.48) : tireWidth / 2 + .045;
    const x = side * Math.min(w * (combine ? steering === 'rear' ? .27 : .32 : .37), w / 2 - envelope - .025);
    pivot.position.set(x, radius + .035, z); g.add(pivot);
    // Stepped circular bands cannot dip below the road during wheel animation.
    const bands = 9, step = radius * 2 / bands;
    for (let i = 0; i < bands; i++) {
      const bandZ = -radius + step * (i + .5), edge = Math.min(radius, Math.abs(bandZ) + step / 2);
      const half = Math.sqrt(Math.max(.001, radius * radius - edge * edge));
      box(pivot, m.rubber, 0, 0, bandZ, tireWidth, half * 2, step);
    }
    // Deep paired chevrons are actual geometry, contained within the same rolling circle.
    for (let i = 0; i < 14; i++) {
      const angle = i * Math.PI * 2 / 14, treadRadius = radius - .045;
      for (const treadSide of [-1, 1]) {
        const tread = box(pivot, m.cabin, treadSide * tireWidth * .22,
          Math.cos(angle) * treadRadius, Math.sin(angle) * treadRadius,
          tireWidth * .51, .045, Math.min(.105, radius * .13));
        tread.rotation.x = angle; tread.rotation.y = treadSide * .27;
      }
    }
    const hubX = side * (tireWidth / 2 + .008);
    const hub = (material: THREE.Material, x: number, r: number, depth: number) => {
      for (let band = -2; band <= 2; band++) {
        const z = band * r * .36, edge = Math.abs(z) + r * .18;
        box(pivot, material, x, 0, z, depth, Math.sqrt(r * r - edge * edge) * 2, r * .36);
      }
    };
    // Rounded stepped rims avoid a bright square swallowing the circular tire silhouette.
    hub(m.accent, hubX, radius * .54, .045);
    hub(m.darker, hubX + side * .027, radius * .39, .025);
    hub(m.accent, hubX + side * .042, radius * .18, .03);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      box(pivot, m.trim, hubX + side * .045, Math.cos(a) * radius * .24, Math.sin(a) * radius * .24, .025, .045, .045);
    }
    wheelPivots.push(pivot); wheelRadii.push(radius);
  };
  const operator = (x: number, y: number, z: number, scale = 1) => {
    const rider = new THREE.Group(); rider.name = 'rider'; rider.position.set(x, y, z); g.add(rider);
    const b = (material: THREE.Material, px: number, py: number, pz: number, width: number, height: number, depth: number) =>
      box(rider, material, px * scale, py * scale, pz * scale, width * scale, height * scale, depth * scale);
    b(coat, 0, .33, .02, .4, .47, .3); b(skin, 0, .72, -.025, .27, .29, .26);
    b(m.cabin, 0, .89, -.025, .32, .10, .30); b(m.cabin, 0, .85, -.18, .31, .035, .15);
    for (const side of [-1, 1]) {
      b(coat, side * .22, .37, -.12, .12, .14, .35); b(skin, side * .22, .37, -.31, .115, .1, .1);
      b(coat, side * .13, .045, -.17, .17, .16, .44); b(coat, side * .13, -.1, -.34, .16, .2, .17);
      b(m.rubber, side * .13, -.21, -.41, .19, .13, .31);
    }
    return rider;
  };
  const drivingSeat = (x: number, y: number, z: number, scale = 1) => {
    p(m.cabin, x, y - .21 * scale, z, .22 * scale, .32 * scale, .2 * scale);
    p(seat, x, y, z, .53 * scale, .14 * scale, .5 * scale);
    p(seat, x, y + .25 * scale, z + .22 * scale, .51 * scale, .48 * scale, .12 * scale);
    for (const side of [-1, 1]) p(m.cabin, x + side * .29 * scale, y + .18 * scale, z, .07 * scale, .07 * scale, .4 * scale);
    beam(g, m.trim, [x, y - .2 * scale, z - .67 * scale], [x, y + .38 * scale, z - .47 * scale], .055 * scale);
    const steering = p(m.rubber, x, y + .39 * scale, z - .47 * scale, .43 * scale, .055 * scale, .31 * scale);
    steering.rotation.x = -.35;
    p(m.trim, x, y + .415 * scale, z - .47 * scale, .065 * scale, .035 * scale, .25 * scale);
    for (const side of [-1, 1]) {
      p(m.trim, x + side * .16 * scale, y - .24 * scale, z - .53 * scale, .1 * scale, .035 * scale, .18 * scale);
      beam(g, m.trim, [x + side * .34 * scale, y - .14 * scale, z + .03 * scale], [x + side * .36 * scale, y + .26 * scale, z - .04 * scale], .035 * scale);
      p(m.rubber, x + side * .36 * scale, y + .28 * scale, z - .04 * scale, .07 * scale, .065 * scale, .07 * scale);
    }
  };
  const cab = (x: number, z: number, width: number, length: number, floor: number, top: number) => {
    const sill = floor + .28, windowBottom = floor + .48, windowTop = top - .19, windowH = windowTop - windowBottom;
    p(m.cabin, x, floor, z, width, .16, length);
    p(m.paint, x, sill, z + length / 2 - .055, width, .53, .12);
    for (const side of [-1, 1]) {
      p(m.darker, x + side * (width / 2 - .05), sill, z, .1, .5, length);
      for (const end of [-1, 1]) p(m.accent, x + side * (width / 2 - .035), (floor + top) / 2,
        z + end * (length / 2 - .03), .075, top - floor, .075);
      pane(x + side * (width / 2 - .025), windowBottom + windowH / 2, z, .035, windowH, length - .15);
      p(m.trim, x + side * (width / 2 + .01), windowBottom + .12, z - length * .14, .035, .045, .19);
      p(m.accent, x + side * width / 2, windowBottom + windowH / 2, z + length * .14, .06, windowH + .06, .055);
    }
    for (const end of [-1, 1]) pane(x, windowBottom + windowH / 2, z + end * (length / 2 - .025), width - .15, windowH, .035);
    p(m.darker, x, top - .05, z, width + .06, .13, length + .06);
    p(m.accent, x, top + .025, z, width + .13, .085, length + .14);
    p(m.rubber, x, top - .19, z - length / 2 - .025, width * .97, .075, .065);
    const wiper = p(m.cabin, x + width * .04, floor + .68, z - length / 2 - .05, .03, windowH * .64, .028);
    wiper.rotation.z = -.5;
    p(m.cabin, x, floor + .37, z - length * .31, width * .84, .16, .25);
    for (let i = -1; i <= 1; i++) p(m.accent, x + i * .14, floor + .455, z - length * .3, .085, .02, .065);
  };
  const lamps = (y: number, front: number, side: number, rearY: number, rearZ: number, rearSide: number) => {
    for (const sign of [-1, 1]) {
      p(m.cabin, sign * side, y, -front + .045, .29, .25, .16);
      p(m.trim, sign * side, y, -front - .035, .235, .19, .035);
      p(m.headlight, sign * side, y, -front - .058, .19, .14, .035, sign < 0 ? 'headlight' : 'headlight-right');
      p(m.cabin, sign * rearSide, rearY, rearZ - .025, .24, .22, .12);
      p(m.brakeLamp, sign * rearSide, rearY, rearZ + .045, .17, .12, .035, 'brake-light');
      p(m.amber, sign * rearSide, rearY + .13, rearZ + .045, .16, .065, .035, 'side-marker');
    }
  };

  if (!combine) {
    const scale = h / (orchard ? 2.5 : 2.85), rearRadius = w * (orchard ? .32 : .32), frontRadius = rearRadius * .58;
    const floor = .96 * scale, rearAxle = l * .27, frontAxle = -l * .29;
    const hoodWidth = w * (orchard ? .48 : .46), hoodFront = -l * .425, hoodRear = -l * .015;
    const hoodTop = (orchard ? 1.35 : 1.57) * scale;
    p(m.cabin, 0, .47 * scale, -.04 * l, w * .38, .3 * scale, l * .8, 'farm-frame');
    p(m.darker, 0, .7 * scale, -.13 * l, w * .34, .35 * scale, l * .52);
    p(m.trim, 0, .5 * scale, frontAxle, w * .68, .14 * scale, .16);
    p(m.darker, 0, rearRadius + .03, rearAxle, w * .72, .25 * scale, .26);
    p(m.paint, 0, hoodTop - .28 * scale, (hoodFront + hoodRear) / 2, hoodWidth, .56 * scale, hoodRear - hoodFront, 'engine-cowling');
    p(m.paint, 0, hoodTop + .025 * scale, (hoodFront + hoodRear) / 2, hoodWidth * .91, .08 * scale, hoodRear - hoodFront - .05);
    p(m.darker, 0, hoodTop - .27 * scale, hoodFront - .025, hoodWidth * .9, .47 * scale, .06, 'radiator-recess');
    for (let i = -3; i <= 3; i++) p(m.trim, i * hoodWidth * .115, hoodTop - .27 * scale, hoodFront - .066, .027, .38 * scale, .025);
    for (const side of [-1, 1]) {
      p(m.accent, side * (hoodWidth / 2 + .009), hoodTop - .12 * scale, -.21 * l, .025, .075 * scale, l * .24);
      for (let i = 0; i < 5; i++) p(m.cabin, side * (hoodWidth / 2 + .016), hoodTop - .3 * scale,
        hoodFront + .22 + i * .12, .025, .18 * scale, .035);
      for (const z of [hoodRear - .12, hoodFront + .18]) p(m.trim, side * (hoodWidth / 2 + .025), hoodTop - .42 * scale, z, .025, .07, .04);
      p(m.trim, side * w * .23, .7 * scale, -.075 * l, .07, .055, l * .3);
      p(m.darker, side * w * .37, rearRadius * 2 + .12, rearAxle, w * .23, .12, rearRadius * 2 + .12, 'rear-fender');
      p(m.paint, side * w * .37, rearRadius * 2 + .19, rearAxle, w * .235, .07, rearRadius * 2 + .16);
      for (const end of [-1, 1]) p(m.paint, side * w * .37, rearRadius * 2 + .06,
        rearAxle + end * rearRadius, w * .23, .19, .08);
      wheel(side, frontAxle, frontRadius, w * .115, 'front');
      wheel(side, rearAxle, rearRadius, w * .17, false);
    }
    // Separate suitcase weights, tow pin and a real three-point linkage identify the working end.
    for (let i = -2; i <= 2; i++) p(m.darker, i * .14, .57 * scale, -l * .465, .12, .37 * scale, .25);
    p(m.trim, 0, .58 * scale, -l * .464, .83, .065, .065);
    p(m.darker, 0, .55 * scale, l * .43, .18, .13, l * .1);
    p(m.trim, 0, .66 * scale, l * .46, .075, .12, .075);
    for (const side of [-1, 1]) {
      beam(g, m.darker, [side * w * .19, .77 * scale, l * .28], [side * w * .23, .49 * scale, l * .45], .085);
      beam(g, m.trim, [side * w * .17, 1.1 * scale, l * .28], [side * w * .22, .54 * scale, l * .42], .05);
      p(m.trim, side * w * .15, 1.1 * scale, l * .36, .09, .07, .08);
    }
    p(m.cabin, 0, floor, l * .19, w * .52, .12, l * .35, 'operator-floor');
    for (let step = 0; step < 3; step++) {
      const y = (.28 + step * .24) * scale, x = -w * (.36 - step * .036), z = l * .025;
      p(m.darker, x, y, z, w * .24, .06, .37);
      for (let rib = -1; rib <= 1; rib++) p(m.trim, x + rib * .075, y + .035, z, .025, .02, .3);
    }
    beam(g, m.trim, [-w * .31, .55 * scale, l * .06], [-w * .27, 1.7 * scale, l * .1], .045);
    p(m.darker, w * .3, .98 * scale, l * .06, .29, .27 * scale, .45, 'tool-box');
    p(m.trim, w * .3, 1.13 * scale, l * .06, .17, .035, .06);
    // Oil filter, hose runs, fuel cap and silencer remain visible beside the cowling.
    p(m.accent, w * .23, .89 * scale, -.05 * l, .16, .25 * scale, .18);
    for (let hose = 0; hose < 2; hose++) beam(g, m.rubber, [w * .24, (.75 + hose * .07) * scale, -.1 * l],
      [w * .25, (.8 + hose * .07) * scale, .16 * l], .035);
    p(m.cabin, w * .12, hoodTop + .09 * scale, -.07 * l, .17, .08, .17);
    const exhaustX = -w * .17, exhaustZ = -l * .135, exhaustTop = (orchard ? 1.94 : 2.31) * scale;
    p(m.darker, exhaustX, (hoodTop + exhaustTop) / 2, exhaustZ, .095, exhaustTop - hoodTop + .07, .095);
    p(m.trim, exhaustX, hoodTop + .22 * scale, exhaustZ, .16, .39 * scale, .15);
    for (let hole = 0; hole < 4; hole++) p(m.cabin, exhaustX - .085, hoodTop + (.08 + hole * .085) * scale, exhaustZ, .02, .035, .09);
    p(m.cabin, exhaustX, exhaustTop + .025, exhaustZ - .025, .13, .05, .16);
    p(m.darker, w * .16, hoodTop + .15 * scale, -l * .2, .085, .29 * scale, .085);
    p(m.cabin, w * .16, hoodTop + .3 * scale, -l * .2, .16, .07, .16);
    const seatZ = l * .225, seatY = floor + .27 * scale;
    drivingSeat(0, seatY, seatZ, scale);
    const riderPivot = operator(0, seatY + .08 * scale, seatZ, scale * (orchard ? .92 : 1));
    const roofZ = l * .2, roofY = h - .12;
    if (orchard) {
      cab(0, roofZ, w * .54, l * .36, floor, h - .14);
      p(m.darker, 0, h - .04, roofZ + .07, w * .4, .11, l * .17, 'cab-vent');
      for (let vent = -2; vent <= 2; vent++) p(m.cabin, vent * w * .065, h + .019, roofZ + .07, .03, .012, l * .12);
      for (const side of [-1, 1]) {
        beam(g, m.trim, [side * w * .32, h - .56, roofZ - l * .15], [side * w * .43, h - .47, roofZ - l * .17], .035);
        p(m.cabin, side * w * .43, h - .46, roofZ - l * .18, .12, .2, .08);
        p(m.trim, side * w * .43, h - .46, roofZ - l * .18 - .045, .09, .15, .015);
        p(m.paint, side * w * .36, frontRadius * 2 + .14, frontAxle, w * .16, .08, frontRadius * 1.8);
      }
      // Low hose reel and guarded rear couplers fit beneath the orchard canopy.
      p(m.darker, w * .2, 1.16 * scale, l * .405, .16, .44, .44);
      p(m.rubber, w * .2, 1.16 * scale, l * .405, .19, .32, .32);
      p(m.accent, w * .2 + .12, 1.16 * scale, l * .405, .045, .4, .4);
    } else {
      // Open station: ROPS, fenders and visible controls leave the driver silhouette unobscured.
      for (const side of [-1, 1]) {
        p(m.darker, side * w * .24, (floor + roofY) / 2, l * .31, .11, roofY - floor, .12, 'rollover-post');
        p(m.trim, side * w * .24, floor + .1, l * .31, .18, .25, .23);
        p(m.trim, side * w * .27, floor + .5, l * .08, .04, .48, .045);
        p(m.trim, side * w * .27, floor + .74, l * .15, .045, .045, l * .15);
      }
      p(m.darker, 0, roofY, l * .31, w * .53, .12, .13, 'rollover-bar');
      p(m.accent, 0, roofY + .064, l * .31, w * .51, .022, .1);
      if (modelId === 'fieldhand-rowcrop') {
        // The larger row-crop machine has a supported sun canopy; the older Fieldhand stays open.
        const canopyZ = l * .2;
        p(m.darker, 0, roofY + .035, canopyZ, w * .65, .075, l * .34, 'canopy-underframe');
        p(m.accent, 0, roofY + .092, canopyZ, w * .67, .045, l * .35, 'sun-canopy');
        for (const side of [-1, 1]) {
          beam(g, m.darker, [side * w * .24, roofY - .4, l * .31], [side * w * .24, roofY + .015, l * .08], .04);
          p(m.darker, side * w * .3, roofY + .035, canopyZ, .035, .09, l * .31);
          p(m.trim, side * w * .17, roofY + .121, canopyZ, .035, .016, l * .29);
        }
      }
      p(warning, 0, 1.11 * scale, l * .405, .34, .28, .035, 'slow-vehicle-reflector');
      p(m.darker, 0, 1.11 * scale, l * .427, .19, .13, .025);
    }
    const beaconY = roofY + (modelId === 'fieldhand-rowcrop' ? .16 : .035);
    p(m.cabin, -w * .24, beaconY, roofZ + l * .11, .18, .09, .18);
    p(beacon, -w * .24 - .035, beaconY + .095, roofZ + l * .11, .07, .11, .14, 'siren-red');
    p(beaconOther, -w * .24 + .035, beaconY + .095, roofZ + l * .11, .07, .11, .14, 'siren-blue');
    plate(0, .87 * scale, l * .443, .38, .14);
    const headlightY = hoodTop - .2 * scale, headlightFront = -hoodFront + .06, headlightSide = hoodWidth * .29;
    lamps(headlightY, headlightFront, headlightSide, rearRadius * 2 + .09, rearAxle + rearRadius + .055, w * .37);
    return { wheelPivots, wheelRadii, riderPivot, roofY, roofZ, headlightY, headlightFront, headlightSide };
  }

  // The Threshing King keeps the header inside its declared collision rectangle.
  const sy = h / 3.9, sx = w / 4.8, sz = l / 7.8;
  const c = (material: THREE.Material, x: number, y: number, z: number, width: number, height: number, depth: number, name?: string) =>
    p(material, x * sx, y * sy, z * sz, width * sx, height * sy, depth * sz, name);
  c(m.cabin, 0, .77, .65, 1.55, .37, 5.72, 'harvester-frame');
  c(m.darker, 0, 1.13, -.1, 2.45, .54, 3.25);
  c(m.darker, 0, 1.13, 2.5, 1.5, .54, 2.0);
  // Upper threshing machinery stops behind the cab; only its low support passes below the operator.
  c(m.paint, 0, 2.07, 1.44, 2.46, 1.5, 4.12, 'thresher-housing');
  c(m.paint, 0, 1.53, -1.02, 2.46, .26, .8, 'cab-underframe');
  c(m.darker, 0, 2.75, 1.45, 2.66, .12, 4.14);
  for (const side of [-1, 1]) {
    wheel(side, -.98 * sz, 1.01 * sy, .54 * sx, false);
    wheel(side, 2.46 * sz, .61 * sy, .35 * sx, 'rear');
    c(m.paint, side * 1.5, 2.15, -.96, .58, .12, 2.14, 'drive-wheel-fender');
    c(m.paint, side * 1.29, 1.4, 2.45, .53, .1, 1.29, 'steer-wheel-fender');
    c(m.darker, side * 1.235, 1.85, .75, .05, .78, 2.2);
    c(m.accent, side * 1.27, 2.05, .75, .035, .12, 2.17);
    for (const z of [.03, 1.47]) c(m.trim, side * 1.29, 1.7, z, .045, .065, .19);
    for (let vent = 0; vent < 7; vent++) c(m.cabin, side * 1.242, 2.36, 1.93 + vent * .18, .025, .28, .055);
    c(warning, side * 1.26, 1.56, 2.9, .04, .2, .31);
  }
  // Grain tank has a recessed well, folded extensions and separate service lids.
  c(m.darker, .14, 3.15, 1.02, 2.38, .82, 2.41, 'grain-tank');
  c(m.cabin, .14, 3.55, 1.02, 2.12, .08, 2.14, 'grain-well');
  for (const side of [-1, 1]) c(m.paint, .14 + side * 1.14, 3.5, 1.02, .16, .58, 2.47);
  for (const end of [-1, 1]) c(m.paint, .14, 3.5, 1.02 + end * 1.17, 2.43, .58, .16);
  c(m.accent, .14, 3.58, 1.02, .11, .085, 2.33);
  c(m.darker, 0, 2.93, 2.9, 2.28, .24, 1.0, 'engine-service-lid');
  for (let slot = -3; slot <= 3; slot++) c(m.cabin, slot * .24, 3.055, 2.91, .075, .025, .7);
  for (const side of [-1, 1]) c(m.trim, side * .42, 3.08, 2.51, .18, .035, .08);
  // Rear discharge is an open dark slot with swath vanes, below the radiator face.
  c(m.cabin, 0, 2.12, 3.53, 2.31, .84, .055, 'radiator');
  for (let slot = -5; slot <= 5; slot++) c(m.darker, slot * .2, 2.12, 3.57, .055, .74, .04);
  c(m.darker, 0, 1.17, 3.18, 2.26, .52, .73, 'straw-chopper');
  c(m.cabin, 0, 1.08, 3.57, 2.03, .25, .05);
  for (let fin = -2; fin <= 2; fin++) {
    const vane = c(m.trim, fin * .37, .96, 3.57, .045, .18, .33); vane.rotation.y = -fin * .16;
  }
  c(m.darker, 0, 1.56, 3.62, 2.48, .18, .17);
  for (let stripe = -4; stripe <= 4; stripe++) {
    const mark = c(warning, stripe * .25, 1.56, 3.715, .12, .17, .025); mark.rotation.z = -.45;
  }
  // Folded unloading auger follows the right flank, with elbow, tip and swivel collar.
  c(m.darker, 1.38, 2.68, 1.32, .34, .59, .42);
  c(m.paint, 1.59, 3.02, 1.1, .31, .31, 4.03, 'folded-unloading-auger');
  c(m.accent, 1.59, 3.03, -.83, .36, .36, .18);
  c(m.cabin, 1.59, 2.89, -.9, .31, .31, .29);
  c(m.trim, 1.59, 3.035, 2.45, .36, .36, .08);
  c(m.darker, .97, 3.23, 2.78, .17, .64, .17);
  c(m.cabin, .97, 3.58, 2.76, .22, .07, .25);
  // High forward cab, controls and entrance are separate from the grain body.
  const cabX = -.35 * sx, cabZ = -1.42 * sz, cabFloor = 1.74 * sy, cabTop = 3.64 * sy;
  cab(cabX, cabZ, 1.65 * sx, 1.49 * sz, cabFloor, cabTop);
  const seatY = 2.03 * sy, seatZ = -1.2 * sz;
  drivingSeat(cabX, seatY, seatZ, sy);
  const riderPivot = operator(cabX, seatY + .08 * sy, seatZ, sy);
  c(m.darker, -.35, 3.75, -1.38, 1.15, .15, .91, 'cab-hvac');
  for (let vent = -2; vent <= 2; vent++) c(m.cabin, -.35 + vent * .17, 3.83, -1.38, .04, .012, .67);
  c(m.accent, -.35, 3.66, -2.2, 1.8, .1, .24, 'sun-visor');
  c(m.darker, 0, 3.43, -2.12, 2.15, .13, .15, 'work-lamp-crossmember');
  for (let step = 0; step < 5; step++) {
    const x = (-1.8 + step * .065) * sx, y = (.4 + step * .39) * sy, z = .5 * sz;
    p(m.darker, x, y, z, .47 * sx, .07 * sy, .46 * sz);
    for (let rib = -1; rib <= 1; rib++) p(m.trim, x + rib * .115 * sx, y + .045, z, .03, .02, .36 * sz);
  }
  for (const z of [.24, .79]) beam(g, m.accent, [-1.93 * sx, .68 * sy, z * sz], [-1.57 * sx, 2.63 * sy, z * sz], .055);
  c(m.darker, -1.48, 2.14, -.05, .43, .13, 1.33, 'cab-platform');
  beam(g, m.trim, [-1.28 * sx, 3.07 * sy, -1.83 * sz], [-1.75 * sx, 3.06 * sy, -1.92 * sz], .04);
  c(m.cabin, -1.77, 3.04, -1.94, .16, .27, .11);
  c(m.trim, -1.77, 3.04, -2.005, .12, .21, .025);
  c(m.cabin, -.99, 3.7525, -.94, .19, .145, .19);
  c(beacon, -1.0275, 3.89, -.94, .075, .13, .15, 'siren-red');
  c(beaconOther, -.9525, 3.89, -.94, .075, .13, .15, 'siren-blue');
  // Lift arms, pivots, hydraulic rams and feeder throat carry the header visibly.
  c(m.darker, 0, 1.0, -1.85, 1.2, .61, 1.0, 'feeder-throat');
  c(m.cabin, 0, .93, -2.365, 1.08, .42, .025);
  for (const side of [-1, 1]) {
    beam(g, m.darker, [side * .61 * sx, .89 * sy, -1.35 * sz], [side * .77 * sx, .55 * sy, -2.7 * sz], .16);
    beam(g, m.trim, [side * .76 * sx, 1.27 * sy, -1.68 * sz], [side * .88 * sx, .8 * sy, -2.62 * sz], .075);
    beam(g, m.cabin, [side * .8 * sx, 1.27 * sy, -1.55 * sz], [side * .93 * sx, .92 * sy, -2.49 * sz], .035);
    c(m.accent, side * .65, .92, -1.48, .07, .23, .23);
  }
  c(m.paint, 0, .49, -2.94, 4.58, .14, 1.65, 'header-pan');
  c(m.darker, 0, .78, -2.17, 4.54, .58, .12, 'header-back');
  c(m.trim, 0, .45, -3.78, 4.55, .075, .13, 'cutter-bar');
  for (let tooth = -13; tooth <= 13; tooth++) {
    c(m.accent, tooth * .164, .435, -3.825, .085, .06, .13, 'cutter-guard');
    c(m.cabin, tooth * .164 + .055, .47, -3.76, .06, .02, .11);
  }
  for (const side of [-1, 1]) {
    c(m.paint, side * 2.27, .68, -2.94, .13, .42, 1.61, 'crop-divider');
    c(warning, side * 2.27, .48, -3.73, .13, .1, .19);
    beam(g, m.darker, [side * 2.12 * sx, .86 * sy, -2.43 * sz], [side * 2.12 * sx, 1.24 * sy, -3.26 * sz], .085);
    c(m.accent, side * 2.12, 1.23, -3.26, .12, .19, .19, 'reel-bearing');
    c(m.cabin, side * 2.31, .87, -2.68, .12, .43, .53, 'header-drive-guard');
    c(warning, side * 2.38, .88, -2.68, .015, .13, .21);
  }
  const headerReel = new THREE.Group(); headerReel.name = 'harvester-reel';
  headerReel.position.set(0, 1.24 * sy, -3.26 * sz); g.add(headerReel);
  box(headerReel, m.trim, 0, 0, 0, 4.22 * sx, .085, .085);
  const reelRadius = .43 * Math.min(sy, sz);
  for (let bat = 0; bat < 6; bat++) {
    const angle = bat * Math.PI / 3, y = Math.cos(angle) * reelRadius, z = Math.sin(angle) * reelRadius;
    box(headerReel, m.darker, 0, y, z, 4.04 * sx, .065, .065);
    for (const side of [-1, 1]) beam(headerReel, m.paint, [side * 1.96 * sx, 0, 0], [side * 1.96 * sx, y, z], .045);
    for (let tine = -9; tine <= 9; tine++) {
      const tipY = Math.cos(angle) * (reelRadius + .14 * sy), tipZ = Math.sin(angle) * (reelRadius + .14 * sz);
      beam(headerReel, m.trim, [tine * .204 * sx, y, z], [tine * .204 * sx, tipY, tipZ], .025);
    }
  }
  const headerAuger = new THREE.Group(); headerAuger.name = 'harvester-auger';
  headerAuger.position.set(0, .88 * sy, -2.5 * sz); g.add(headerAuger);
  for (const side of [-1, 1]) {
    box(headerAuger, m.darker, side * 1.08 * sx, 0, 0, 1.92 * sx, .32 * sy, .32 * sz);
    for (let flight = 0; flight < 9; flight++) {
      const a = flight * .9 * side, x = side * (.22 + flight * .215) * sx;
      const paddle = box(headerAuger, m.accent, x, Math.cos(a) * .18 * sy, Math.sin(a) * .18 * sz, .12 * sx, .11 * sy, .055 * sz);
      paddle.rotation.x = a;
    }
  }
  c(m.darker, .73, .99, -1.95, .18, .5, .74, 'feeder-chain-guard');
  plate(0, 1.31 * sy, 3.63 * sz, .46 * sx, .15 * sy);
  const headlightY = 3.43 * sy, headlightFront = 2.17 * sz, headlightSide = .57 * sx;
  lamps(headlightY, headlightFront, headlightSide, 1.48 * sy, 3.63 * sz, 1.14 * sx);
  return { wheelPivots, wheelRadii, riderPivot, headerReel, headerAuger, roofY: cabTop, roofZ: cabZ,
    headlightY, headlightFront, headlightSide };
}
