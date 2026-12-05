import * as THREE from 'three';
import type { Collider, Vec2 } from '../core/types';
import { TRANSIT_ACCESS, TRANSIT_COLOR, TRANSIT_GAUGE, TRANSIT_PLATFORM, TRANSIT_PLATFORM_HEIGHT, TRANSIT_RAIL_HEIGHT,
  TRANSIT_ROUTE_LENGTH, TRANSIT_SEGMENTS, TRANSIT_STATIONS, sampleTransitPose, transitOffset,
  transitStationAt, transitSupports, type TransitPose, type TransitStation } from '../rail-transit';
import { Finish, type FinishId } from './city-surfaces';
import type { CityBox } from './district-architecture';
import { member, partsAt } from './structural-members';

const iron = 0x34474c, dark = 0x26393e, weathered = 0x58706f, zinc = 0xa1b5af;
const ivory = 0xdcd3b8, amber = 0xe1b65e, concrete = 0xa5aa99, rail = 0xc4d3cb;
const deck = TRANSIT_RAIL_HEIGHT - .43, floor = TRANSIT_PLATFORM_HEIGHT;

/** Open-web elevated rail. The gaps between sleepers preserve the view onto
 * the streets underneath; every fixed part uses the city's spatial batches. */
export function buildRailTransit(box: CityBox, parent: THREE.Group, obstacles: readonly Collider[]): THREE.CanvasTexture {
  // Every station name, route label and warning shares one atlas and material.
  // Repeated faces reuse their UV geometry; disposal belongs to the city root.
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 2048;
  const brush = canvas.getContext('2d')!;
  const atlas = new THREE.CanvasTexture(canvas); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
  const lettering = new THREE.MeshBasicMaterial({ map: atlas, toneMapped: false });
  const labels = new Map<string, THREE.PlaneGeometry>();
  const structure = partsAt(box, 0, 0);
  function letter(text: string, x: number, y: number, z: number, width: number, height: number,
    color: string, background = '#25484b', flat = false): THREE.Mesh {
    const key = text + ':' + color + ':' + background;
    let geometry = labels.get(key);
    if (!geometry) {
      const index = labels.size, column = index % 2, row = Math.floor(index / 2), left = column * 512, top = row * 128;
      brush.fillStyle = background; brush.fillRect(left, top, 512, 128);
      brush.strokeStyle = color; brush.lineWidth = 2; brush.strokeRect(left + 7, top + 7, 498, 114);
      brush.fillStyle = color; brush.textAlign = 'center'; brush.textBaseline = 'middle';
      brush.font = '700 44px "Arial Narrow", "Helvetica Neue", sans-serif';
      const scale = Math.min(1, 468 / Math.max(1, brush.measureText(text).width));
      brush.save(); brush.translate(left + 256, top + 65); brush.scale(scale, 1); brush.fillText(text, 0, 0); brush.restore();
      geometry = new THREE.PlaneGeometry(1, 1);
      const uv = geometry.getAttribute('uv'), u0 = (left + 2) / 1024, u1 = (left + 510) / 1024;
      const v0 = 1 - (top + 126) / 2048, v1 = 1 - (top + 2) / 2048;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
      labels.set(key, geometry);
    }
    const mesh = new THREE.Mesh(geometry, lettering); mesh.position.set(x, y, z); mesh.scale.set(width, height, 1);
    if (flat) mesh.rotation.x = -Math.PI / 2;
    parent.add(mesh); return mesh;
  }
  function local(pose: Pick<TransitPose, 'x' | 'z' | 'heading'>): CityBox {
    return (color, along, y, across, length, height, width, glow = 0, yaw = 0, finish = Finish.paint, profile) => {
      const p = transitOffset(pose, along, across);
      box(color, p.x, y, p.z, width, height, length, glow, -pose.heading + yaw, finish, profile);
    };
  }
  function span(a: Vec2, b: Vec2, lateral: number, width: number, height: number, y: number, color: number, finish: FinishId = Finish.paint, overlap = .045): void {
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    box(color, (a.x + b.x) / 2 - dz / length * lateral, y, (a.z + b.z) / 2 + dx / length * lateral,
      length + overlap, height, width, 0, -Math.atan2(dz, dx), finish);
  }
  function words(pose: TransitPose, text: string, along: number, y: number, across: number,
    width: number, height: number, color = '#e7ddbd', background = '#25484b', flat = false, outward = false): void {
    const p = transitOffset(pose, along, across);
    const mesh = letter(text, p.x, y, p.z, width, height, color, background, flat);
    if (flat) mesh.rotation.z = Math.PI / 2 - pose.heading;
    else mesh.rotation.y = -pose.heading - Math.PI / 2 + (outward ? Math.PI : 0);
    mesh.name = 'baylink-sign:' + text;
  }

  // Continuous rails, I-section stringers, cable tray and a guarded maintenance
  // walk. Shorter arc pieces keep the bright rail head smooth at driving zoom.
  for (const section of TRANSIT_SEGMENTS) {
    const count = Math.ceil(section.length / (section.kind === 'arc' ? 1.6 : 6));
    for (let i = 0; i < count; i++) {
      const start = section.distance + i * section.length / count;
      const end = section.distance + (i + 1) * section.length / count;
      const a = sampleTransitPose(start), b = sampleTransitPose(end), middle = (start + end) / 2;
      for (const side of [-1, 1]) {
        const gauge = side * TRANSIT_GAUGE / 2;
        span(a, b, gauge, .48, .12, deck - .26, iron, Finish.steel);
        span(a, b, gauge, .15, .56, deck - .55, weathered, Finish.steel);
        span(a, b, gauge, .52, .12, deck - .87, iron, Finish.steel);
        span(a, b, gauge, .29, .055, TRANSIT_RAIL_HEIGHT - .265, 0x87715a, Finish.steel);
        span(a, b, gauge, .085, .205, TRANSIT_RAIL_HEIGHT - .17, 0x7d8175, Finish.steel);
        span(a, b, gauge, .16, .075, TRANSIT_RAIL_HEIGHT - .0375, rail, Finish.zinc);
        span(a, b, side * 2.34, .18, .67, deck - .43, weathered, Finish.steel);
        span(a, b, side * 2.34, .36, .095, deck - .055, iron, Finish.steel);
        span(a, b, side * 2.34, .36, .095, deck - .79, iron, Finish.steel);
      }
      span(a, b, -2.70, .48, .09, deck + .05, 0x7c8980, Finish.steel);
      span(a, b, -2.99, .095, .095, deck + 1.04, zinc, Finish.steel);
      span(a, b, -2.99, .075, .075, deck + .55, weathered, Finish.steel);
      span(a, b, 2.66, .23, .17, deck - .16, dark, Finish.steel);
      if (!transitStationAt(middle, .4)) {
        span(a, b, 2.88, .075, .075, deck + .97, zinc, Finish.steel);
        span(a, b, 2.88, .06, .06, deck + .50, weathered, Finish.steel);
      }
    }
  }
  for (let d = .8, index = 0; d < TRANSIT_ROUTE_LENGTH; d += 1.6, index++) {
    const p = sampleTransitPose(d), b = local(p);
    b(index % 7 === 0 ? 0x8b806b : 0x665c4b, 0, deck + .075, 0, .29, .15, 4.42, 0, 0, Finish.weatherboard);
    for (const side of [-1, 1]) b(iron, 0, deck + .17, side * 1.3, .43, .045, .45, 0, 0, Finish.steel);
    if (index % 3 === 0) {
      b(weathered, 0, deck + .56, -2.99, .075, 1.1, .075, 0, 0, Finish.steel);
      if (!transitStationAt(d, .4)) b(weathered, 0, deck + .53, 2.88, .075, 1.04, .075, 0, 0, Finish.steel);
    }
    if (index % 8 === 0) for (const side of [-1, 1]) {
      b(iron, 0, deck - .44, side * 2.44, .12, .65, .06, 0, 0, Finish.steel);
      for (const y of [deck - .68, deck - .22]) b(zinc, 0, y, side * 2.48, .075, .075, .035, 0, 0, Finish.steel);
    }
  }

  for (const support of transitSupports(obstacles)) {
    const b = local(support);
    const left = support.sides.includes(-1) ? -9.6 : -3.2;
    const right = support.sides.includes(1) ? 9.6 : 3.2;
    const crossCenter = (left + right) / 2, crossWidth = right - left;
    // Portal beam carries the two rail stringers without a center-lane pier.
    b(iron, 0, deck - 1.05, crossCenter, .72, .78, crossWidth, 0, 0, Finish.steel);
    b(weathered, 0, deck - .64, crossCenter, .96, .12, crossWidth + .1, 0, 0, Finish.steel);
    b(dark, 0, deck - 1.49, crossCenter, .96, .12, crossWidth + .1, 0, 0, Finish.steel);
    for (const side of support.sides) {
      b(concrete, 0, .19, side * 9.15, .88, .38, .88, 0, 0, Finish.civicStone);
      b(iron, 0, .47, side * 9.15, .71, .18, .71, 0, 0, Finish.steel);
      b(weathered, 0, (deck - 1.05) / 2 + .23, side * 9.15, .48, deck - 1.51, .48, 0, 0, Finish.steel);
      b(iron, 0, deck - 1.65, side * 9.15, .74, .34, .74, 0, 0, Finish.steel);
      for (let k = 0; k < 6; k++) b(k % 2 ? ivory : dark, 0, .82 + k * .16, side * 9.15, .51, .15, .51);
      for (const along of [-.21, .21]) for (const across of [-.21, .21]) b(zinc, along, .59, side * 9.15 + across, .075, .07, .075, 0, 0, Finish.steel);
      // Stepped knee braces express the load path in the game's voxel language.
      for (let k = 0; k < 7; k++) b(weathered, 0, deck - 2.8 + k * .19, side * (9.15 - k * .22), .26, .31, .36, 0, 0, Finish.steel);
    }
  }

  for (const [stationIndex, stop] of TRANSIT_STATIONS.entries()) buildStation(stop, stationIndex);
  atlas.needsUpdate = true;
  return atlas;

  function buildStation(stop: TransitStation, stationIndex: number): void {
    const pose = sampleTransitPose(stop.distance), b = local(pose);
    const start = TRANSIT_PLATFORM.start, end = TRANSIT_PLATFORM.end, middle = (start + end) / 2;
    const platformCenter = (TRANSIT_PLATFORM.inside + TRANSIT_PLATFORM.outside) / 2;
    const platformWidth = TRANSIT_PLATFORM.outside - TRANSIT_PLATFORM.inside;
    b(iron, middle, floor - .56, platformCenter, end - start, .48, platformWidth, 0, 0, Finish.steel);
    b(concrete, middle, floor - .24, platformCenter, end - start, .17, platformWidth, 0, 0, Finish.civicStone);
    b(0xbdbba6, middle, floor - .08, platformCenter, end - start, .16, platformWidth, 0, 0, Finish.paving);
    b(amber, middle, floor + .008, TRANSIT_PLATFORM.inside + .18, end - start, .016, .36, 0, 0, Finish.tactile);
    b(ivory, middle, floor + .012, TRANSIT_PLATFORM.inside + .52, end - start, .018, .08, 0, 0, Finish.roadPaint);
    b(stop.color, middle, floor - .20, TRANSIT_PLATFORM.inside - .035, end - start, .27, .10);
    for (let u = start + 2; u < end; u += 4) {
      b(0x7c8b82, u, floor + .012, platformCenter, .026, .015, platformWidth - .7);
      b(0x35484b, u, floor - .54, TRANSIT_PLATFORM.inside + .2, .12, .48, .12, 0, 0, Finish.steel);
    }
    // Track-side car stop chevrons and separate passenger waiting bays.
    for (let car = 0; car < 3; car++) {
      const u = -car * 12.8;
      for (const side of [-1, 1]) b(ivory, u + side * 1.12, floor + .024, 2.85, .11, .015, .9, 0, side * .45, Finish.roadPaint);
      b(stop.color, u, floor + .026, 3.45, 2.4, .019, .13, 0, 0, Finish.roadPaint);
    }
    for (const u of [start + .7, end - .7]) {
      b(iron, u, floor + .53, platformCenter, .10, 1.06, platformWidth, 0, 0, Finish.steel);
      b(zinc, u, floor + 1.07, platformCenter, .11, .07, platformWidth + .1, 0, 0, Finish.steel);
    }
    for (let u = start + 1; u <= end - 1; u += 3.2) b(iron, u, floor + .59, 5.60, .08, 1.18, .08, 0, 0, Finish.steel);
    for (const h of [.32, .70, 1.15]) b(zinc, middle, floor + h, 5.60, end - start, .065, .065, 0, 0, Finish.steel);

    // Repeated steel bents, a floating standing-seam roof and warm fixtures.
    const canopyTop = floor + 3.18;
    for (let u = -29; u <= 10; u += 7.8) {
      b(iron, u, floor + 1.53, 5.12, .14, 3.06, .14, 0, 0, Finish.steel);
      b(concrete, u, floor + .14, 5.12, .40, .28, .40, 0, 0, Finish.civicStone);
      b(TRANSIT_COLOR, u, floor + 2.95, 3.80, .19, .28, 3.92, 0, 0, Finish.steel);
      b(0xffdf9c, u, floor + 2.77, 3.65, 3.55, .055, .12, .45);
      b(iron, u, floor + 2.80, 3.65, 3.75, .06, .23, 0, 0, Finish.steel);
    }
    b(0x738782, -9.5, canopyTop, 3.85, 43, .16, 4.05, 0, 0, Finish.zinc);
    b(TRANSIT_COLOR, -9.5, canopyTop - .10, 1.80, 43.2, .30, .14, 0, 0, Finish.paint);
    b(stop.color, -9.5, canopyTop - .11, 5.88, 43.2, .29, .12);
    for (let u = -31; u <= 12; u += 1.9) b(zinc, u, canopyTop + .10, 3.85, .05, .07, 4.04, 0, 0, Finish.zinc);
    b(dark, -9.5, canopyTop - .07, 5.96, 43.4, .12, .10, 0, 0, Finish.steel);
    for (const u of [-29, 10]) b(weathered, u, floor + 1.52, 5.96, .10, 3.04, .10, 0, 0, Finish.steel);
    words(pose, stop.name.toUpperCase(), -10, canopyTop + .095, 3.80, 20, 2.0, '#f0e3c1', '#31595a', true);
    words(pose, stop.name.toUpperCase(), -10, floor + 2.44, 5.16, 9.2, .83);
    words(pose, stop.name.toUpperCase(), -10, floor + 2.44, 5.18, 9.2, .83, '#e7ddbd', '#25484b', false, true);
    words(pose, 'CIRCLE  →', 5, floor + 2.35, 5.16, 3.4, .58, '#f0c76b', '#253b40');

    // Honest street-to-platform access: a lit lift shaft plus a full stair flight,
    // each sharing its occupied ground footprint with the collision world.
    const liftAlong = TRANSIT_ACCESS.liftAlong, liftAcross = TRANSIT_ACCESS.pavement;
    b(concrete, liftAlong, .13, liftAcross, 2.65, .26, 2.35, 0, 0, Finish.civicStone);
    b(iron, liftAlong, (floor + 2.8) / 2, liftAcross, 2.61, floor + 2.8, 2.31, 0, 0, Finish.steel);
    b(0x91b6af, liftAlong, (floor + 2.50) / 2 + .18, liftAcross, 2.43, floor + 2.50, 2.12, .10, 0, Finish.glass);
    for (const u of [liftAlong - 1.21, liftAlong + 1.21]) for (const v of [liftAcross - 1.02, liftAcross + 1.02]) {
      b(TRANSIT_COLOR, u, (floor + 2.88) / 2, v, .15, floor + 2.88, .15, 0, 0, Finish.steel);
    }
    for (const y of [.20, 2.65, floor - .10, floor + 2.60]) b(iron, liftAlong, y, liftAcross, 2.63, .13, 2.32, 0, 0, Finish.steel);
    for (const y of [1.15, floor + 1.15]) {
      b(0xa0aca2, liftAlong + 1.33, y, liftAcross, .06, 2.18, 1.52, 0, 0, Finish.zinc);
      b(dark, liftAlong + 1.37, y, liftAcross, .025, 2.18, .035);
      b(0xffe0a4, liftAlong + 1.33, y + 1.17, liftAcross, .13, .07, 1.74, .45);
    }
    b(iron, liftAlong, floor + 2.97, liftAcross, 2.91, .24, 2.62, 0, 0, Finish.zinc);
    b(0xbfc4b2, 7, floor - .15, 7.56, 3.1, .3, 4.36, 0, 0, Finish.paving);
    for (const u of [5.5, 8.5]) {
      b(iron, u, floor + .52, 7.44, .08, 1.04, 4.12, 0, 0, Finish.steel);
      b(zinc, u, floor + 1.05, 7.44, .09, .08, 4.12, 0, 0, Finish.steel);
    }
    const steps = 35, stairStart = TRANSIT_ACCESS.stairStart, stairLength = TRANSIT_ACCESS.stairLength;
    for (let step = 0; step < steps; step++) {
      const u = stairStart + (step + .5) / steps * stairLength, top = (step + 1) / steps * floor;
      b(0x87988d, u, top - .09, liftAcross, stairLength / steps + .018, .18, 2.1, 0, 0, Finish.steel);
      b(ivory, u + stairLength / steps / 2 - .04, top + .006, liftAcross, .065, .018, 2.08, 0, 0, Finish.roadPaint);
      for (const side of [-1, 1]) {
        if (step % 4 === 0 || step === steps - 1) b(iron, u, top + .5, liftAcross + side * 1.02, .08, 1.05, .08, 0, 0, Finish.steel);
      }
    }
    for (const side of [-1, 1]) {
      const bottom = transitOffset(pose, stairStart + stairLength / steps / 2, liftAcross + side * 1.02);
      const top = transitOffset(pose, stairStart + stairLength - stairLength / steps / 2, liftAcross + side * 1.02);
      member(structure, [bottom.x, floor / steps + 1.03, bottom.z], [top.x, floor + 1.03, top.z], .08, .08, [zinc, Finish.steel]);
      member(structure, [bottom.x, floor / steps - .18, bottom.z], [top.x, floor - .18, top.z], .16, .25, [iron, Finish.steel]);
    }
    b(concrete, stairStart - .75, .09, liftAcross, 1.5, .18, 2.2, 0, 0, Finish.paving);
    b(concrete, stairStart + stairLength + 1.05, floor - .14, 7.62, 2.2, .28, 4.26, 0, 0, Finish.paving);
    for (const u of [stairStart + stairLength, stairStart + stairLength + 2.1]) b(iron, u, floor + .53, 7.62, .08, 1.06, 4.26, 0, 0, Finish.steel);
    for (const u of TRANSIT_ACCESS.pierOffsets) {
      b(concrete, u, .17, 9.15, .85, .34, .85, 0, 0, Finish.civicStone);
      b(weathered, u, floor / 2, 9.15, .54, floor, .54, 0, 0, Finish.steel);
      b(iron, u, floor - .56, 5.8, .50, .60, 7.4, 0, 0, Finish.steel);
    }
    b(TRANSIT_COLOR, 6.9, 1.54, 8.40, 2.50, 3.08, .13);
    b(stop.color, 6.9, 3.13, 8.40, 2.53, .15, .15);
    words(pose, 'BAYLINK', 6.9, 2.55, 8.32, 2.2, .52, '#f1e4bd', '#25484b');
    words(pose, 'LIFT · E', 6.9, 1.88, 8.32, 2.15, .52, '#f3cd79', '#25484b');
    // A canopy header is visible before the player reaches the street vestibule.
    words(pose, 'BAYLINK · ' + stop.name.toUpperCase(), 6.9, 3.1, 8.42, 6.0, .67, '#efe0ba', '#284c50');
    words(pose, 'BAYLINK · ' + stop.name.toUpperCase(), 6.9, 3.1, 10.88, 6.0, .67, '#efe0ba', '#284c50', false, true);

    // Slatted seats, route cabinet, emergency cabinet, bin and warning markings
    // stay behind the tactile strip, leaving a continuous passenger aisle.
    for (const u of [-23.3, -17.9, -2.5]) {
      for (const offset of [-1.05, 1.05]) b(iron, u + offset, floor + .25, 4.65, .16, .50, .80, 0, 0, Finish.steel);
      for (const v of [4.34, 4.56, 4.78]) b(0x917453, u, floor + .53, v, 2.7, .09, .16, 0, 0, Finish.weatherboard);
      for (const y of [.83, 1.04]) b(0x9c7a52, u, floor + y, 4.96, 2.7, .16, .09, 0, 0, Finish.weatherboard);
    }
    b(iron, -25.8, floor + .92, 5.12, 1.8, 1.84, .18, 0, 0, Finish.steel);
    b(ivory, -25.8, floor + 1.1, 5.00, 1.58, 1.28, .035);
    for (let i = 0; i < 6; i++) {
      b(i === stationIndex ? amber : TRANSIT_COLOR, -26.37 + i * .23, floor + 1.16, 4.97, .14, .14, .035);
      if (i < 5) b(TRANSIT_COLOR, -26.26 + i * .23, floor + 1.16, 4.972, .14, .035, .03);
    }
    b(0x8f5948, -13.8, floor + 1.02, 5.11, .77, 1.05, .26, 0, 0, Finish.steel);
    b(ivory, -13.8, floor + 1.1, 4.96, .48, .10, .025);
    b(ivory, -13.8, floor + 1.1, 4.96, .10, .48, .028);
    b(dark, 1.3, floor + .55, 4.86, .62, 1.10, .62, 0, 0, Finish.steel);
    b(zinc, 1.3, floor + 1.12, 4.86, .68, .10, .68, 0, 0, Finish.zinc);
    b(dark, 1.3, floor + 1.18, 4.86, .39, .025, .39);
    // The route's color is deliberately local: brass at Crown Hill, violet in
    // Blackglass and oxide in the working districts, on one coherent kit.
    b(stop.color, -31.5, floor + .03, 4.8, 1.8, .06, 1.1, 0, 0, Finish.tile);
    words(pose, 'MIND THE GAP', -10, floor + .035, 2.85, 5.0, .55, '#3c4f4c', '#c9c6ad', true);

    const signal = sampleTransitPose(stop.distance - 68), sb = local(signal);
    sb(iron, 0, TRANSIT_RAIL_HEIGHT + 1.4, 3.4, .13, 2.8, .13, 0, 0, Finish.steel);
    sb(dark, 0, TRANSIT_RAIL_HEIGHT + 2.7, 3.4, .26, 1.28, .52);
    for (const [index, color] of [0x49332f, 0x4c4434, 0x304b40].entries()) sb(color, -.145, TRANSIT_RAIL_HEIGHT + 3 - index * .30, 3.4, .055, .19, .19);
    sb(iron, -.10, TRANSIT_RAIL_HEIGHT + 3.36, 3.4, .51, .07, .67, 0, 0, Finish.steel);
  }
}
