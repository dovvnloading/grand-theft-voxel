import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_DISTRICTS, CITY_LANDMARKS, districtAt } from '../game/city-content';
import { WORLD, type Collider } from '../game/world';
import { facadeBays, Finish } from '../game/render/city-surfaces';
import { marketLights, marketStall } from '../game/render/market-stalls';
import { basketballCourt } from '../game/render/public-squares';
import { member, partsAt } from '../game/render/structural-members';
import type { CityBox } from '../game/render/district-architecture';
import { buildNeighborhoodBuilding } from '../game/render/neighborhood-buildings';
import { buildLandmarkShell } from '../game/render/landmark-buildings';
import { dressLandmarkLife } from '../game/render/landmark-life';
import { dressBuildingLife, type BuildingSolid } from '../game/render/building-life';
import type { Lot } from '../game/render/building-parts';
import { assignBuildingForms, assignBuildingLayouts, districtBuildings, isNeighborhoodBuilding, namedFrontages } from '../game/urban-plan';
import { unconnectedParts } from './helpers/building-contact';
import { buildNamedExterior } from '../game/render/city';
import { roofDifference, sampleRoof } from './helpers/roof-survey';
import { accessGallery, glazedEntrance, type Part as BuildingPart } from '../game/render/building-parts';
import { facetedCap, sawtoothRoof } from '../game/render/roof-sections';
import { buildYardFreight } from '../game/render/yard-freight';

const ordinary = WORLD.obstacles.filter(isNeighborhoodBuilding);
const frontages = namedFrontages(WORLD.obstacles);
type Part = Parameters<CityBox>;

test('shallow and steep members seat on either end after the instance transform', () => {
  for(const [run,rise] of [[6,2],[2,6],[6,-2],[2,-6]]) {
    const parts: Part[]=[],p=partsAt((...v)=>parts.push(v),0,0);
    const start=rise<0?1-rise:1,end=start+rise;
    p(0,0,.55,.55,0,start,0x404040);
    member(p,[0,start,0],[run*.6,end,run*.8],.16,.17,[0x707070,Finish.paint]);
    p(run*.6,run*.8,.31,.31,end-.08,end+.14,0x909090);
    assert.deepEqual(unconnectedParts(parts),[],String([run,rise]));
  }
});

test('the Sutter court lines clear the base coat and both painted keys', () => {
  const court: BuildingSolid[]=[];
  basketballCourt((...v)=>court.push(v));
  const floors=court.filter(p=>p[7]===Finish.asphalt);
  const lines=court.filter(p=>p[7]===Finish.roadPaint);
  assert.equal(floors.length,3);
  assert.ok(lines.length>60);
  assert.ok(lines.every(p=>p[4]>Math.max(...floors.map(s=>s[5]))));
  assert.equal(court.filter(p=>p[6]===0xc18057).length,24);
});

test('the hanging market lights reach their own stall posts and clear the entire aisle', () => {
  for(const site of CITY_LANDMARKS.filter(o=>o.site==='market'||o.site==='night-market')) {
    const parts: Part[]=[],emit:CityBox=(...p)=>parts.push(p);
    const {x,z}=site.block;
    const stalls=WORLD.obstacles.filter(o=>o.kind==='stall'&&Math.abs(o.x-x)<30&&Math.abs(o.z-z)<29);
    assert.equal(stalls.length,6);
    for(const stall of stalls) marketStall(emit,stall);
    const start=parts.length;
    marketLights(partsAt(emit,x,z),site.site==='night-market');
    assert.ok(parts.slice(start).every(p=>p[2]-p[5]/2>3.45));
    assert.deepEqual(unconnectedParts(parts),[],site.id);
  }
});

test('the clinic street wing keeps full storeys and its pilasters land on bay boundaries', () => {
  const o=WORLD.obstacles.find(s=>s.id==='city-low-ward-clinic')!;
  const detail:Part[]=[],structure:Part[]=[];
  buildNamedExterior(o,'low-ward',(...p)=>detail.push(p),(...p)=>structure.push(p),()=>{},()=>{});
  const facade=structure.find(p=>p[4]===o.width&&p[9]===Finish.civicStone&&Math.abs(p[3]+p[6]/2-o.z-o.depth/2)<.001)!;
  assert.equal(facade[5],o.height);
  assert.equal(facade[2]-facade[5]/2,0);
  const {pitch,count}=facadeBays(o.width,Finish.civicStone);
  const piers=detail.filter(p=>p[4]===.28&&p[6]===.12&&Math.abs(p[3]-o.z-o.depth/2-.02)<.001);
  assert.ok(piers.length>=4);
  for(const pier of piers) {
    const bay=(pier[1]-o.x)/pitch+count/2;
    assert.ok(Math.abs(Math.round(bay)-bay)<.00001);
  }
});

test('northlight glass is exposed above the valley at every workshop orientation', () => {
  for (const side of ['front', 'right', 'back', 'left'] as const) {
    for (const [w, d] of [[3.4, 6.3], [24, 8.7], [12, 37]]) {
      const parts: BuildingSolid[] = [];
      sawtoothRoof((...p) => parts.push(p), 0, 0, w, d, 8, 4.5, side, [0x758681, Finish.zinc]);
      const roofs = parts.filter(p => p[8]), windows = parts.filter(p => p[7] === Finish.skylight);
      const axis = side === 'right' || side === 'left' ? 0 : 1, sign = side === 'right' || side === 'front' ? 1 : -1;
      assert.equal(roofs.length, windows.length);
      const extent = axis === 0 ? 2 : 3, pitch = roofs[0][extent];
      assert.ok(Math.abs(pitch * roofs.length - (axis ? d : w)) < .001);
      for (const [i, r] of roofs.entries()) {
        const face = r[axis] + sign * pitch / 2, pane = windows[i];
        const outer = sign * (pane[axis] - face) + pane[extent] / 2;
        assert.ok(outer > .06 && outer < .15, 'the opaque sheet cannot hide the glass');
        assert.equal(r[8]![extent], sign * .5);
        assert.ok(pane[4] > r[4] && pane[5] < r[5] && pane[5] - pane[4] > .75);
        assert.ok((r[5] - r[4]) / pitch <= .521);
      }
    }
  }
});

test('a dome has a continuous octagonal section between the foot and crown of every course', () => {
  const parts: BuildingSolid[] = [];
  facetedCap((...p) => parts.push(p), 0, 0, 12, 4, 10, [0x628c80, Finish.copper], true);
  for (const bottom of new Set(parts.map(p => p[4]))) {
    const course = parts.filter(p => p[4] === bottom), first = course[0];
    const sample = (x: number, z: number, t: number) => course.some(p => {
      const yaw = p[10]!, ratio = 1 + (p[8]![0] - 1) * t;
      const dx = x - p[0], dz = z - p[1];
      const u = (Math.cos(yaw) * dx - Math.sin(yaw) * dz) / p[2], v = (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / p[3] + .5;
      return v >= 0 && v <= ratio && Math.abs(u) <= v / 2 + 1e-10;
    });
    for (const t of [.05, .5, .95]) for (let i = 0; i < 96; i++) {
      const angle = i * Math.PI / 48, face = Math.round(angle / (Math.PI / 4)) * Math.PI / 4;
      const radius = first[3] * (1 + t * (first[8]![0] - 1)) / Math.cos(angle - face);
      for (const [factor, solid] of [[.997, true], [1.003, false]] as const) {
        assert.equal(sample(Math.cos(angle) * radius * factor, Math.sin(angle) * radius * factor, t), solid);
      }
    }
    const next = parts.find(p => Math.abs(p[4] - first[5]) < .001);
    if (next) assert.ok(Math.abs(first[3] * first[8]![0] - next[3]) < .001, 'next course sits flush on the shoulder');
  }
});

test('every fire-escape landing has a door, an open guard bay and reachable ladder rungs', () => {
  const parts: BuildingSolid[] = [];
  accessGallery((...p) => parts.push(p), 0, 0, 0, 4, 0, 0, 15.5);
  const decks = parts.filter(p => p[3] === 1.08);
  const rungs = parts.filter(p => p[2] === .65).sort((a, b) => a[4] - b[4]);
  assert.equal(decks.length, 4);
  assert.ok(rungs[0][4] > 2 && rungs.at(-1)![5] > decks.at(-1)![5] + .65);
  for (let i = 1; i < rungs.length; i++) assert.ok(rungs[i][4] - rungs[i - 1][4] < .33);
  for (const deck of decks) {
    assert.ok(parts.some(p => p[2] === 1.15 && Math.abs(p[4] - deck[5]) < .04));
    const guard = parts.find(p => p[3] === .083 && Math.abs(p[4] - deck[5] - .94) < .001)!;
    assert.ok(guard[0] + guard[2] / 2 < rungs[0][0] - rungs[0][2] / 2);
  }
});

test('shipped yard loads rest on their skids and fill their own collision envelope', () => {
  const loads = WORLD.obstacles.filter(o => o.kind === 'utility');
  assert.ok(loads.length > 20);
  for (const o of loads) {
    const parts: Part[] = [];
    buildYardFreight((...p) => parts.push(p), o, () => .65);
    assert.deepEqual(unconnectedParts(parts), [], o.id);
    for (const [, x, y, z, w, h, d] of parts) {
      assert.ok(Math.abs(x - o.x) + w / 2 <= o.width / 2 && Math.abs(z - o.z) + d / 2 <= o.depth / 2, o.id);
      assert.ok(y - h / 2 >= 0 && y + h / 2 <= o.height && Math.min(w, h, d) > 0, o.id);
    }
    assert.ok(Math.max(...parts.map(p => p[2] + p[5] / 2)) >= o.height - .12);
  }
});

test('wide storefronts retain human-scale doors and divided glazing above flush thresholds', () => {
  for (const width of [1.08, 2.2, 3.4, 7.2, 10.8]) {
    const parts: Parameters<BuildingPart>[] = [];
    glazedEntrance((...part) => parts.push(part), 3, 9, width, 3.35, 0xa9a090);
    for (const part of parts) {
      assert.ok(part.slice(0, 6).every(Number.isFinite));
      assert.ok(part[2] > 0 && part[3] > 0 && part[5] > part[4]);
    }
    const glass = parts.filter(part => part[7] === Finish.skylight);
    assert.ok(glass.length >= 2, 'a distinct door and transom are visible');
    assert.ok(glass.every(part => part[2] <= 1.7), 'broad frontages are divided into credible panes');
    const doors = glass.filter(part => part[4] < .3);
    assert.ok(doors.length >= 1 && doors.length <= 2);
    assert.ok(doors.every(part => part[2] <= 1.15 && part[5] <= 2.45));
    const threshold = parts.find(part => part[7] === Finish.terrace)!;
    assert.ok(threshold && threshold[5] <= .19, 'the entrance sill cannot become a visual step across the sidewalk');
    assert.ok(threshold[2] >= width && threshold[1] - threshold[3] / 2 <= 9);
  }
});

function partsFor(building: Collider, roads = WORLD.roads): Part[] {
  const parts: Part[] = [];
  buildNeighborhoodBuilding((...part) => parts.push(part), building, districtAt(building.x, building.z)!.id, roads,
    undefined, frontages.has(building.id) ? () => {} : undefined);
  return parts;
}

test('every ordinary building has a solid street footprint and valid, contained roof profiles', () => {
  for (const building of ordinary) {
    const parts = partsFor(building);
    const [, x, y, z, w, h, d, , facing] = parts[0];
    const sideways = Math.abs(Math.sin(facing!)) > .5;
    assert.deepEqual([x, y - h / 2, z], [building.x, 0, building.z], building.id);
    assert.deepEqual([sideways ? d : w, sideways ? w : d], [building.width, building.depth], building.id);
    for (const [, px, py, pz, width, height, depth, , , , profile] of parts) {
      assert.ok([px, py, pz, width, height, depth].every(Number.isFinite), building.id);
      assert.ok(width > 0 && height > 0 && depth > 0, building.id);
      assert.ok(py - height / 2 > -.001, building.id);
      if (profile) {
        assert.ok(profile[0] >= 0 && profile[1] >= 0, building.id);
        assert.ok(profile[0] / 2 + Math.abs(profile[2]) <= .50001, building.id);
        assert.ok(profile[1] / 2 + Math.abs(profile[3]) <= .50001, building.id);
      }
    }
  }
});

test('every modeled building component connects to its structure in the shipped city', () => {
  for (const o of WORLD.obstacles) {
    let parts: Part[] = [];
    if (isNeighborhoodBuilding(o)) parts = partsFor(o);
    else if (o.sign) {
      const emit: CityBox = (...part) => { parts.push(part); };
      buildNamedExterior(o, districtAt(o.x,o.z)!.id, emit, emit, () => {}, () => {});
    } else continue;
    assert.deepEqual(unconnectedParts(parts), [], o.id + ' has detached geometry');
  }
});

test('a pitched roof cannot support an object in the air beside its ridge', () => {
  const roof: Part = [0,0,2,0,8,4,10,0,0,Finish.slate,[0,1,0,0]];
  const flue: Part = [0,0,4.35,0,.6,.8,.6];
  const floating: Part = [0,3.5,3,0,.6,.8,.6];
  assert.deepEqual(unconnectedParts([roof,flue,floating]), [2]);
});

test('each district varies the masses on repeated lots and uses its own combination of finishes', () => {
  const districtFinishes = new Set<string>();
  for (const district of CITY_DISTRICTS) {
    const lots = ordinary.filter(o => districtAt(o.x, o.z)?.id === district.id);
    assert.ok(lots.length >= 20, district.name);
    const finishes = new Set<number>(), rhythms = new Set<string>();
    for (const parts of lots.map(o => partsFor(o))) {
      for (const part of parts) finishes.add(part[9]!);
      assert.ok(parts.some(part => part[10]), district.name);
      rhythms.add(parts.filter(part => part[10]).map(part => part[10]!.join('/')).join('|'));
    }
    assert.ok(rhythms.size >= 2, district.name);
    districtFinishes.add([...finishes].sort((a, b) => a - b).join('/'));
  }
  assert.equal(districtFinishes.size, CITY_DISTRICTS.length);
});

test('a street-facing front rotates as a unit and reloading the lot preserves its design', () => {
  const building = ordinary.find(o => o.buildingForm === 'walk-ups')!;
  const { x, z } = building;
  const south = { vertical: [x + 100], horizontal: [z + building.depth / 2 + 10], width: 14 };
  const north = { ...south, horizontal: [z - building.depth / 2 - 10] };
  const east = { vertical: [x + building.width / 2 + 10], horizontal: [z + 100], width: 14 };
  const west = { ...east, vertical: [x - building.width / 2 - 10] };
  for (const [index, streets] of [south, east, north, west].entries()) {
    const parts = partsFor(building, streets);
    assert.equal(parts[0][8], index * Math.PI / 2);
    assert.deepEqual(parts, partsFor({ ...building }, streets));
    const bay = parts.find(part => part[9] === Finish.sash)!;
    const front = (bay[1] - x) * Math.sin(parts[0][8]!) + (bay[3] - z) * Math.cos(parts[0][8]!);
    assert.ok(front > 0, 'the projecting sash bay faces the street');
  }
});

test('a rotated marquee lights the curb underneath its front edge', () => {
  const building = ordinary.find(o => districtAt(o.x, o.z)?.id === 'blackglass')!;
  const { x, z, width, depth } = building;
  for (const direction of [-1, 1]) {
    let lights = 0;
    const streets = { vertical: [x + direction * (width / 2 + 12)], horizontal: [z + 100] };
    buildNeighborhoodBuilding(() => {}, building, 'blackglass', streets, (lx, lz, color, size, strength, height) => {
      assert.ok((lx - x) * direction > width / 2 && (lx - x) * direction < width / 2 + 3);
      assert.ok(Math.abs(lz - z) < depth / 2 && color > 0 && size > 0 && strength > 0 && height > 2);
      lights++;
    });
    assert.equal(lights, 1);
  }
});

test('nearby streets have distinct roof silhouettes after scaling, rotating and mirroring', () => {
  let compared = 0;
  for (const district of CITY_DISTRICTS) {
    const sites = ordinary.filter(o => districtAt(o.x, o.z)?.id === district.id);
    assert.deepEqual(new Set(sites.map(o => o.buildingForm)), new Set(districtBuildings[district.id]));
    const fields = sites.map(o => sampleRoof(o, partsFor(o)));
    for (let i = 0; i < sites.length; i++) for (let j = 0; j < i; j++) {
      const a = sites[i], b = sites[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) > 85) continue;
      assert.notEqual(a.buildingForm, b.buildingForm, a.id + ' beside ' + b.id);
      assert.ok(roofDifference(fields[i], fields[j]) > .075, a.id + ' resembles ' + b.id);
      compared++;
    }
  }
  assert.ok(compared > 900, 'cover the neighboring blocks of the whole city');
});

test('businesses keep their addresses on reload and their lettering sits on the street canopy', () => {
  const reverse = [...WORLD.obstacles].reverse();
  const plan = assignBuildingForms(reverse), names = namedFrontages(reverse);
  const layouts = assignBuildingLayouts(reverse, plan);
  assert.deepEqual(names, namedFrontages(WORLD.obstacles));
  assert.equal(names.size, 18);
  assert.equal(new Set(names.values()).size, names.size);
  for (const site of ordinary) {
    assert.equal(plan.get(site.id), site.buildingForm);
    assert.equal(layouts.get(site.id), site.buildingLayout);
    if (!names.has(site.id)) continue;
    const parts: Part[] = [];
    let letters = 0;
    buildNeighborhoodBuilding((...part) => parts.push(part), site, districtAt(site.x, site.z)!.id, WORLD.roads,
      undefined, (x, z, width, depth, y, yaw) => {
        const plate = parts.at(-1)!;
        assert.equal(plate[1], x); assert.equal(plate[3], z); assert.equal(plate[8], yaw);
        assert.ok(plate[4] >= width && plate[6] >= depth);
        assert.ok(y > plate[2] + plate[5] / 2 && y < plate[2] + plate[5] / 2 + .04);
        letters++;
      });
    assert.equal(letters, 1, names.get(site.id));
  }
});

test('each ordinary address has its own arrangement and a different roof across the entire city', () => {
  const plans = new Set(ordinary.map(o => o.buildingForm + '/' + o.buildingLayout));
  assert.equal(plans.size, ordinary.length);
  const fields = ordinary.map(o => sampleRoof(o, partsFor(o)));
  for (let i = 0; i < ordinary.length; i++) for (let j = 0; j < i; j++) {
    assert.ok(roofDifference(fields[i], fields[j]) > .055, ordinary[i].id + ' resembles ' + ordinary[j].id);
  }
});

test('reclaimed side courts lie outside their buildings and preserve a usable width', () => {
  const sites = ordinary.filter(o => o.court);
  assert.ok(sites.length > 175);
  for (const o of sites) {
    const court = o.court!;
    assert.ok(Math.min(court.width, court.depth) >= 2.75, o.id);
    const gapX = Math.abs(o.x - court.x) - (o.width + court.width) / 2;
    const gapZ = Math.abs(o.z - court.z) - (o.depth + court.depth) / 2;
    assert.ok(Math.max(gapX, gapZ) >= -.00001, o.id);
  }
});

test('individually modeled signed addresses have distinct structures and support their original signs', () => {
  const addresses = new Map<string, number[][]>();
  for (const o of WORLD.obstacles.filter(o => o.sign)) {
    const parts: Part[] = [];
    if (!buildLandmarkShell((...part) => parts.push(part), o, districtAt(o.x, o.z)!.id)) continue;
    dressLandmarkLife((...part) => parts.push(part), o);
    const signZ = o.z + o.depth / 2 - 2.65;
    assert.ok(parts.some(([, x, y, z, w, h, d]) => x === o.x && w >= o.width && Math.abs(z - signZ) < d / 2 && y + h / 2 >= o.height));
    const field = sampleRoof(o, parts);
    for (const [id, other] of addresses) assert.ok(roofDifference(field, other) > .075, o.id + ' resembles ' + id);
    addresses.set(o.id, field);
  }
  assert.ok(addresses.size >= 24);
  assert.ok(addresses.has('bell-auto'));
});

test('opening-address details preserve both signs and add no ground obstruction', () => {
  const ids = ['rook-venn', 'bell-auto', 'mercer', 'dock-office', 'saint-electric', 'north-hotel'];
  for (const id of ids) {
    const o = WORLD.obstacles.find(site => site.id === id)!;
    const details: Part[] = [], repeat: Part[] = [];
    dressLandmarkLife((...part) => details.push(part), o);
    dressLandmarkLife((...part) => repeat.push(part), o);
    assert.deepEqual(details, repeat, id);
    assert.ok(details.length >= 8 && details.length <= 20, id);
    const titleWidth = Math.min(o.width - 2, o.sign!.length > 10 ? 25 : 18);
    const roofSignZ = o.z + o.depth / 2 - 2.65, faceSignZ = o.z + o.depth / 2 + .16;
    for (const [, x, y, z, width, height, depth] of details) {
      assert.ok([x, y, z, width, height, depth].every(Number.isFinite), id);
      assert.ok(width > 0 && height > 0 && depth > 0, id);
      const bottom = y - height / 2, top = y + height / 2;
      const inside = Math.abs(x - o.x) + width / 2 <= o.width / 2
        && Math.abs(z - o.z) + depth / 2 <= o.depth / 2;
      assert.ok(inside || bottom >= 2.75, `${id}: outside footprint below head height`);
      const overRoofSign = Math.abs(x - o.x) < (width + titleWidth + .54) / 2
        && Math.abs(z - roofSignZ) < (depth + 4.55) / 2 && top > o.height + .66;
      assert.equal(overRoofSign, false, `${id}: equipment covers roof lettering`);
      const overFaceSign = Math.abs(x - o.x) < (width + titleWidth) / 2
        && Math.abs(z - faceSignZ) < depth / 2 && bottom < o.height + .25 && top > o.height - 2.25;
      assert.equal(overFaceSign, false, `${id}: fixture covers facade lettering`);
    }
  }
});

test('occupied roof decks fit an exposed slab and reject covered or pitched supports', () => {
  const slab: BuildingSolid = [0, 0, 12, 9, 7.88, 8, 0x56626a, Finish.roof];
  const blocker: BuildingSolid = [-3, 0, 4, 8, 8, 15, 0x749ca0, Finish.skylight];
  const details: BuildingSolid[] = [];
  const lot: Lot = { w: 14, d: 11, h: 12, wall: 0x95654d, seed: 17, side: 1,
    form: 'walk-ups', kind: 'rowhouse', part: (...part) => details.push(part) };
  dressBuildingLife(lot, 'low-ward', [slab, blocker]);
  const boards = details.filter(p => p[6] === 0x88735e || p[6] === 0x9c8367);
  assert.equal(boards.length, 5, 'a usable corner becomes one readable timber terrace');
  for (const [x, z, width, depth, low] of details) {
    assert.ok(low >= 8, 'every addition is supported above the original slab');
    assert.ok(Math.abs(x) + width / 2 <= 6 - .19 && Math.abs(z) + depth / 2 <= 4.5 - .19);
    assert.ok(x - width / 2 >= -1 + .13, 'occupation stays clear of the taller neighboring volume');
  }
  const pitched: BuildingSolid = [...slab]; pitched[8] = [0, 1, 0, 0];
  for (const generated of [
    [pitched],
    [slab, [0, 0, 12, 9, 8, 15, 0x749ca0, Finish.skylight] as BuildingSolid],
  ]) {
    details.length = 0;
    dressBuildingLife(lot, 'low-ward', generated);
    assert.equal(details.length, 0, 'no unsupported terrace appears on a pitched or occupied roof');
  }
});
