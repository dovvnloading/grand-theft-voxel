import { WORLD } from '../world';
import { RAILWAYS, RAILWAY_TERMINALS, RAIL_GAUGE, RAIL_ROAD_HEAD_TOP, RAIL_CROSSING_PANEL_HALF_WIDTH,
  RAIL_CROSSING_SHOULDER_LENGTH, RAIL_CROSSING_SHOULDER_STEP, RAIL_CROSSING_PANEL_HEAD_GAP,
  railwayCrossings, railwayCrossingHeadTop, type RailPoint } from '../rail-network';
import { Finish, type FinishId } from './city-surfaces';
import type { CityBox } from './district-architecture';

/** Continuous industrial track, tied into flush road/footway crossings. Every
 * piece joins the normal city batches; the railway adds no materials or lights. */
export function buildRailway(box: CityBox): void {
  const crossings = railwayCrossings(WORLD.roads);
  const halfGauge = RAIL_GAUGE / 2;
  const roadHalfWidth = WORLD.roads.width / 2;
  const deckHalfLength = roadHalfWidth + RAIL_CROSSING_SHOULDER_LENGTH;
  // The roadway stays at wheel-contact height. Half-metre shoulder pieces raise
  // the rail back to the yard in 9.6 mm steps, through matching sidewalk cutouts.
  const deckEdges = [-deckHalfLength];
  for (let x = -deckHalfLength + RAIL_CROSSING_SHOULDER_STEP; x <= -roadHalfWidth; x += RAIL_CROSSING_SHOULDER_STEP) deckEdges.push(x);
  deckEdges.push(roadHalfWidth);
  for (let x = roadHalfWidth + RAIL_CROSSING_SHOULDER_STEP; x <= deckHalfLength; x += RAIL_CROSSING_SHOULDER_STEP) deckEdges.push(x);
  const headAt = (along: number) => railwayCrossingHeadTop(along, WORLD.roads.width);
  const onDeck = (x: number, z: number) => crossings.some(crossing =>
    Math.abs(x - crossing.x) <= (crossing.axis === 'x' ? deckHalfLength + .3 : 2.85)
    && Math.abs(z - crossing.z) <= (crossing.axis === 'z' ? deckHalfLength + .3 : 2.85));

  function span(a: RailPoint, b: RailPoint, lateral: number, width: number, height: number,
    y: number, color: number, finish: FinishId = Finish.paint, overlap = 0): void {
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    box(color, (a.x + b.x) / 2 - dz / length * lateral, y, (a.z + b.z) / 2 + dx / length * lateral,
      length + overlap, height, width, 0, -Math.atan2(dz, dx), finish);
  }

  function sections(a: RailPoint, b: RailPoint): { a: RailPoint; b: RailPoint; head: number; embedded: boolean }[] {
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    const aligned = crossings.filter(crossing => crossing.axis === 'x'
      ? Math.abs(dz) < 1e-6 && Math.abs(a.z - crossing.z) < .001
      : Math.abs(dx) < 1e-6 && Math.abs(a.x - crossing.x) < .001);
    const stations = aligned.map(crossing => ((crossing.x - a.x) * dx + (crossing.z - a.z) * dz) / length);
    const edges = [0, length];
    for (const station of stations) for (const edge of deckEdges) {
      const at = station + edge;
      if (at > 0 && at < length) edges.push(at);
    }
    edges.sort((left, right) => left - right);
    return edges.slice(1).map((end, index) => {
      const start = edges[index], mid = (start + end) / 2;
      const nearest = stations.reduce((distance, station) => Math.min(distance, Math.abs(mid - station)), Infinity);
      return { a: { x: a.x + dx * start / length, z: a.z + dz * start / length },
        b: { x: a.x + dx * end / length, z: a.z + dz * end / length },
        head: headAt(nearest), embedded: nearest < deckHalfLength };
    });
  }

  for (const path of RAILWAYS) {
    let nextSleeper = .72, travelled = 0;
    for (let i = 1; i < path.points.length; i++) {
      const a = path.points[i - 1], b = path.points[i], dx = b.x - a.x, dz = b.z - a.z;
      const length = Math.hypot(dx, dz), angle = -Math.atan2(dz, dx);
      for (const section of sections(a, b)) {
        const curved = Math.abs(dx) > .001 && Math.abs(dz) > .001;
        // Embedded track needs no invisible ballast, web or tie plates under the panels.
        if (!section.embedded) span(section.a, section.b, 0, 5.45, .07, .075, 0x6b6a5d, Finish.setts, curved ? .20 : .04);
        for (const side of [-1, 1]) {
          if (!section.embedded) {
            span(section.a, section.b, side * halfGauge, .27, .018, .113, 0x685b48, Finish.paint, curved ? .12 : 0);
            span(section.a, section.b, side * halfGauge, .075, .051, .139, 0x8b694c, Finish.paint, curved ? .12 : 0);
          }
          span(section.a, section.b, side * halfGauge, .155, .028, section.head - .014, 0xa8b4ae, Finish.paint, curved ? .12 : 0);
        }
      }
      while (nextSleeper < travelled + length) {
        const along = (nextSleeper - travelled) / length;
        const x = a.x + dx * along, z = a.z + dz * along;
        const index = Math.floor(nextSleeper / 1.55);
        if (!onDeck(x, z)) {
          box(index % 4 === 0 ? 0x76644d : 0x594e3e, x, .112, z, .32, .045, 4.12, 0, angle);
          // Tie plates remain distinct from the timber without expensive little meshes.
          for (const side of [-1, 1]) box(0x374247, x - dz / length * side * halfGauge, .14,
            z + dx / length * side * halfGauge, .47, .022, .43, 0, angle);
          if (index % 6 === 0) for (const side of [-1, 1]) box(0x859075,
            x - dz / length * side * 2.45, .126, z + dx / length * side * 2.45, .22, .07, .31, 0, angle);
        }
        nextSleeper += 1.55;
      }
      travelled += length;
    }
  }

  for (const crossing of crossings) {
    const yaw = crossing.axis === 'x' ? 0 : -Math.PI / 2;
    const local: CityBox = (color, x, y, z, w, h, d, glow, rotation, finish) => {
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      box(color, crossing.x + x * cos + z * sin, y, crossing.z - x * sin + z * cos,
        w, h, d, glow, yaw + (rotation ?? 0), finish);
    };
    // Panels are 15 mm above the higher asphalt slab in the traffic lanes. The
    // shoulder pieces share the rail's descent rather than forming a raised deck.
    for (let i = 1; i < deckEdges.length; i++) {
      const x = (deckEdges[i - 1] + deckEdges[i]) / 2, width = deckEdges[i] - deckEdges[i - 1];
      const top = headAt(x) - RAIL_CROSSING_PANEL_HEAD_GAP;
      local(0x586165, x, top - .04, 0, width, .08, 2.21, 0, 0, Finish.paving);
      for (const side of [-1, 1]) {
        local(0x657071, x, top - .04, side * (RAIL_CROSSING_PANEL_HALF_WIDTH - .61), width, .08, 1.22, 0, 0, Finish.paving);
        local(0x233438, x, top - .025, side * 1.17, width, .025, .10);
      }
    }
    for (const side of [-1, 1]) {
      local(0x485558, 0, .053, side * 3.02, WORLD.roads.width, .012, .77, 0, 0, Finish.asphalt);
      // A single stop line before each crossing; no floating paint across the rails.
      local(0xc1baa0, -side * 3.5, .054, side * 4.4, 5.4, .008, .2);
      for (const seam of [-5.2, -2.6, 0, 2.6, 5.2]) {
        local(0x414c4e, seam, RAIL_ROAD_HEAD_TOP - .011, side * 2.04, .035, .006, 1.16);
      }
      const sx = side * 8.83, sz = -side * 4.5;
      local(0x6f7973, sx, .23, sz, .46, .46, .46);
      local(0x7c8980, sx, 1.98, sz, .14, 3.65, .14);
      local(0xc8c4ab, sx, 1.0, sz, .18, .72, .18);
      // Stepped diagonal planks form a real upright crossbuck in the voxel vocabulary.
      for (let step = -4; step <= 4; step++) for (const arm of [-1, 1]) {
        local(step === 0 ? 0x6b6f65 : 0xd9d3ba, sx + step * .18, 4.10 + step * .18 * arm,
          sz, .25, .25, .12);
      }
      local(0x303c3d, sx, 3.20, sz, 1.25, .37, .27);
      for (const lamp of [-1, 1]) local(0x985749, sx + lamp * .38, 3.20, sz + side * .15,
        .22, .22, .055);
    }
  }

  for (const terminal of RAILWAY_TERMINALS) {
    const yaw = terminal.axis === 'x' ? 0 : -Math.PI / 2;
    const point = (along: number, across: number) => ({ x: terminal.x + Math.cos(yaw) * along + Math.sin(yaw) * across,
      z: terminal.z - Math.sin(yaw) * along + Math.cos(yaw) * across });
    for (const side of [-1, 1]) {
      const leg = point(0, side * halfGauge);
      box(0x3d4b4b, leg.x, .57, leg.z, .95, .95, .27, 0, yaw);
      box(0x6d6758, leg.x, .22, leg.z, 1.28, .14, .50, 0, yaw);
    }
    box(0x8d6e4c, terminal.x, .92, terminal.z, .38, .37, 4.2, 0, yaw);
    for (const side of [-1, 1]) {
      const reflector = point(.2 * terminal.inward, side * .87);
      box(side < 0 ? 0xd6c2a0 : 0xb96c51, reflector.x, .92, reflector.z, .06, .25, 1.4, 0, yaw);
    }
  }
}
