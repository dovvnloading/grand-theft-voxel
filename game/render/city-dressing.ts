import * as THREE from 'three';
import { STREET_DETAIL_DIMENSIONS, type StreetDetail } from '../city-dressing';
import type { CityDistrictId } from '../city-content';
import { CITY_BLOCKS, WORLD } from '../world';
import { addressSeed, blockLanes } from '../urban-plan';
import type { CityBox } from './district-architecture';
import { Finish, type FinishId, type RoofProfile } from './city-surfaces';
import { dressFurnitureGrain } from './street-grain';
import type { Part } from './building-parts';
import { mulchBed, perennialFlowers, plantedShrub, sedgeTuft } from './planting-details';

const iron = 0x35464b, timber = 0x997455, cream = 0xd8c6a2, soil = 0x4d5140;
const colors: Record<CityDistrictId, number[]> = {
  breakwater: [0x66877c, 0xba8454, 0x7e9898],
  'low-ward': [0xa26953, 0x577e79, 0xb79b69],
  switchyard: [0xa17c4e, 0x6d8581, 0x967264],
  'municipal-core': [0x628883, 0x84988d, 0xb39e71],
  'crown-hill': [0x71886a, 0xc2b48f, 0x7c9390],
  blackglass: [0x9b647c, 0x588c8f, 0xc19968],
};

type Print = { x: number; y: number; z: number; width: number; height: number; yaw: number; tile: number; flat?: boolean };

/** Eight original pieces of the city's 1998 print culture share one texture.
 * The atlas has generous gutters so small posters stay clean at driving zoom. */
function printAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const palettes = [
    ['#d7c7a4', '#384b48', '#a74c3b'], ['#254c5b', '#e5d6b5', '#b88364'],
    ['#b99768', '#353f3d', '#6b7d66'], ['#6b4055', '#edd7af', '#93b4a6'],
    ['#d3c6aa', '#4c7069', '#a56c47'], ['#315653', '#e9d8ac', '#bfa06b'],
    ['#435363', '#e4c99e', '#b46758'], ['#b7a080', '#3d514a', '#846651'],
  ];
  const titles = ['THE WARD', 'BLUE HOUR', 'NIGHT SHIFT', 'AFTER HOURS', 'SOUTH FERRY', 'HIGHWATER', 'DEAD AIR', 'FRESH TODAY'];
  const subtitles = ['NEIGHBOURS / NOT NUMBERS', 'RECORDS • COFFEE • LATE', 'KEEP THE QUAY WORKING', 'SAINT ELECTRIC / FRI 16', 'EAST QUAY TO OLD TOWN', 'GARDEN SOCIETY / EST. 1924', 'LOCAL VOICES / 88.1', 'CANAL STREET MARKET'];
  for (let i = 0; i < 8; i++) {
    const x = i % 4 * 256, y = Math.floor(i / 4) * 512;
    const [paper, ink, accent] = palettes[i];
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = paper; ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.strokeRect(15, 15, 226, 482);
    ctx.fillStyle = ink; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
    ctx.fillText('VESPER BAY · OCTOBER 1998', 128, 40);
    ctx.font = '900 29px sans-serif';
    const words = titles[i].split(' ');
    words.forEach((word, j) => ctx.fillText(word, 128, 86 + j * 33, 215));
    ctx.fillStyle = accent;
    if (i === 1 || i === 3 || i === 6) {
      ctx.beginPath(); ctx.arc(128, 244, 79, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = paper; ctx.lineWidth = 3;
      for (let r = 24; r < 75; r += 13) { ctx.beginPath(); ctx.arc(128, 244, r, .2, Math.PI * 1.8); ctx.stroke(); }
      ctx.fillStyle = paper; ctx.fillRect(123, 229, 10, 30); ctx.fillRect(113, 239, 30, 10);
    } else if (i === 4) {
      ctx.fillRect(44, 237, 168, 13); ctx.beginPath(); ctx.moveTo(52, 252); ctx.lineTo(206, 252); ctx.lineTo(176, 282); ctx.lineTo(75, 282); ctx.fill();
      for (let j = 0; j < 3; j++) { ctx.fillRect(80 + j * 32, 205, 22, 26); ctx.fillRect(41, 298 + j * 12, 175, 3); }
    } else if (i === 5 || i === 7) {
      for (let j = 0; j < 5; j++) {
        ctx.save(); ctx.translate(128, 257); ctx.rotate(j * Math.PI * .4);
        ctx.beginPath(); ctx.ellipse(0, -34, 18, 47, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      ctx.fillStyle = paper; ctx.beginPath(); ctx.arc(128, 257, 16, 0, Math.PI * 2); ctx.fill();
    } else {
      for (let j = 0; j < 4; j++) ctx.fillRect(43 + j * 43, 267 - j % 2 * 46, 31, 73 + j % 2 * 46);
      ctx.fillStyle = ink; ctx.fillRect(37, 346, 182, 8);
      for (let j = 0; j < 4; j++) { ctx.fillStyle = paper; ctx.fillRect(52 + j * 43, 279 - j % 2 * 46, 8, 20); }
    }
    ctx.fillStyle = ink; ctx.font = 'bold 12px monospace'; ctx.fillText(subtitles[i], 128, 388, 214);
    ctx.font = '15px Georgia, serif';
    const line = ['Saturday, 10 am. Bring a neighbour.', 'Good records. No closing time.', 'Ask at the union office.', 'Doors 22:00 · Tickets on the door.', 'Last sailing 23:10 / Every evening.', 'Please keep to the garden paths.', 'Independent radio. All night long.', 'Fruit · Flowers · Bread · Cash only.'][i];
    ctx.fillText(line, 128, 419, 213);
    ctx.fillRect(42, 444, 172, 2); ctx.font = '11px monospace'; ctx.fillText('PINNED HERE BY SOMEONE LOCAL', 128, 474, 200);
    // Printed grain, pin holes, and a repaired corner stay on the paper itself.
    for (let n = 0; n < 110; n++) {
      const rx = ((n * 127 + i * 41) % 239) + 8, ry = ((n * 173 + i * 29) % 493) + 8;
      ctx.fillStyle = n % 2 ? 'rgba(30,38,35,.07)' : 'rgba(255,245,215,.10)'; ctx.fillRect(rx, ry, 1 + n % 3, 2);
    }
    ctx.fillStyle = '#7c7766'; ctx.fillRect(24, 23, 4, 4); ctx.fillRect(229, 23, 4, 4);
    ctx.fillStyle = 'rgba(230,214,174,.6)'; ctx.translate(228, 479); ctx.rotate(-.31); ctx.fillRect(-24, -5, 43, 11);
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makePrints(root: THREE.Group, prints: Print[]): THREE.Texture {
  const texture = printAtlas();
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: .94, metalness: 0, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec2 printCell;\n' + shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      vMapUv = (vec2(.018)+vMapUv*.964+printCell)/vec2(4.,2.);`);
  };
  material.customProgramCacheKey = () => 'vesper-street-print-atlas-v1';
  const chunks = new Map<string, Print[]>();
  for (const p of prints) {
    const key = `${Math.floor(p.x / 160)}:${Math.floor(p.z / 160)}`;
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key)!.push(p);
  }
  for (const [key, group] of chunks) {
    const geometry = new THREE.PlaneGeometry(1, 1);
    geometry.setAttribute('printCell', new THREE.InstancedBufferAttribute(Float32Array.from(group.flatMap(p => [p.tile % 4, 1 - Math.floor(p.tile / 4)])), 2));
    const mesh = new THREE.InstancedMesh(geometry, material, group.length), dummy = new THREE.Object3D();
    mesh.name = `street-print:${key}`; mesh.receiveShadow = true;
    group.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.flat ? -Math.PI / 2 : 0, p.flat ? 0 : p.yaw, p.flat ? p.yaw : 0);
      dummy.scale.set(p.width, p.height, 1); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.computeBoundingSphere(); root.add(mesh);
  }
  return texture;
}

/** Furniture is built on the same footprints used by driving and foot navigation. */
export function dressCityStreets(root: THREE.Group, box: CityBox, details: readonly StreetDetail[],
  register?: (item: StreetDetail, parts: Parameters<CityBox>[]) => void): THREE.Texture {
  const prints: Print[] = [];
  for (const item of details) {
    // Keep every authored board, label and piece of stock with its physical
    // fixture. A broken table must not leave its cups suspended in the air.
    const parts: Parameters<CityBox>[] = [];
    const itemBox: CityBox = (...part) => { parts.push(part); };
    const { x, z, yaw, seed, districtId } = item;
    const [w, d] = STREET_DETAIL_DIMENSIONS[item.detailKind], cs = Math.cos(yaw), sn = Math.sin(yaw);
    const palette = colors[districtId], accent = palette[seed % 3];
    const p = (dx: number, y: number, dz: number, width: number, height: number, depth: number,
      color: number, finish: FinishId = Finish.paint, profile?: RoofProfile, glow = 0, angle = 0) =>
      itemBox(color, x + cs * dx + sn * dz, y, z - sn * dx + cs * dz, width, height, depth, glow, yaw + angle, finish, profile);
    const print = (dx: number, y: number, dz: number, width: number, height: number, tile: number, flat = false) =>
      prints.push({ x: x + cs * dx + sn * dz, y, z: z - sn * dx + cs * dz, width, height, yaw, tile, flat });
    const darkWood = districtId === 'crown-hill' ? 0x76806c : timber;
    const octagon = (dx: number, y: number, dz: number, width: number, height: number, depth: number, c: number, finish: FinishId = Finish.paint) => {
      p(dx, y, dz, width, height, depth * .48, c, finish);
      for (const s of [-1, 1]) p(dx, y, dz + s * depth * .37, width, height, depth * .26, c, finish, [.48, 1, 0, 0, s > 0 ? 'front' : 'back']);
    };

    if (item.detailKind === 'cafe-table' || item.detailKind === 'parasol-table') {
      const umbrella = item.detailKind === 'parasol-table';
      // A cast pedestal supports an edged, six-board top. The open joints and
      // the chair frames carry the silhouette at gameplay scale.
      p(0, .43, 0, .14, .62, .14, iron, Finish.castIron);
      p(0, .115, 0, .82, .09, .14, iron, Finish.castIron);
      p(0, .115, 0, .14, .09, .70, iron, Finish.castIron);
      octagon(0, .77, 0, 1.20, .08, 1.13, iron, Finish.castIron);
      for (let plank = 0; plank < 6; plank++) {
        const edge = Math.abs(plank - 2.5), length = edge > 2 ? .77 : edge > 1 ? 1.01 : 1.07;
        const wood = plank === seed % 6 ? (districtId === 'crown-hill' ? 0x929880 : 0xaf8964) : darkWood;
        p((plank - 2.5) * .18, .83, 0, .166, .04, length, wood, Finish.weatherboard);
      }
      for (const s of [-1, 1]) {
        const seatX = s * .91;
        for (const dx of [-.215, .215]) for (const dz of [-.23, .23])
          p(seatX + dx, .2675, dz, .06, .395, .06, iron, Finish.castIron);
        for (const dz of [-.23, .23]) p(seatX, .455, dz, .55, .045, .06, iron, Finish.castIron);
        for (let slat = 0; slat < 4; slat++) {
          const replacement = slat === 2 && (seed & 7) === 0;
          p(seatX + (slat - 1.5) * .133, .51, 0, .117, .07, .58,
            replacement ? darkWood : accent, replacement ? Finish.weatherboard : Finish.paint);
        }
        for (const dz of [-.255, .255]) p(s * 1.14, .733, dz, .06, .524, .06, iron, Finish.castIron);
        for (const y of [.765, .900]) p(s * 1.14, y, 0, .075, .09, .57, accent);
        p(s * 1.14, .965, 0, .095, .06, .59, darkWood, Finish.weatherboard);
      }
      p(-.21, .8625, .16, .24, .025, .24, cream);
      p(-.21, .945, .16, .14, .14, .14, 0xe0d0ae); p(-.21, 1.019, .16, .10, .008, .10, 0x4c3930);
      p(.25, .856, -.12, .31, .012, .43, 0xc9c2ab, Finish.paint, undefined, 0, .12);
      p(.25, .867, -.11, .23, .01, .04, iron, Finish.paint, undefined, 0, .12);
      if (umbrella) {
        p(0, 1.79, 0, .07, 2.08, .07, cream);
        p(0, 2.67, 0, 3.35, .58, 3.35, accent, Finish.paint, [.045, .045, 0, 0]);
        for (const s of [-1, 1]) {
          p(s * 1.63, 2.38, 0, .12, .15, 3.32, cream);
          p(0, 2.38, s * 1.63, 3.32, .15, .12, cream);
        }
        p(0, 2.99, 0, .13, .16, .13, cream);
      }
    } else if (item.detailKind === 'bench') {
      for (const dx of [-1.02, 1.02]) {
        p(dx, .29, 0, .13, .48, .68, iron);
        p(dx, .79, -.30, .12, .53, .13, iron);
        p(dx, .75, .02, .12, .09, .69, iron);
      }
      for (let i = 0; i < 4; i++) p(0, .53, -.27 + i * .17, 2.91, .10, .13, i === 1 ? 0xac8a63 : darkWood);
      for (let i = 0; i < 3; i++) p(0, .72 + i * .15, -.33, 2.94, .11, .09, i === 2 ? accent : darkWood);
      if (seed % 3 === 0) { p(.72, .59, .02, .45, .035, .35, cream); p(.72, .614, .02, .30, .012, .035, iron); }
    } else if (item.detailKind === 'planter') {
      const polished = districtId === 'crown-hill' || districtId === 'municipal-core';
      const stone = polished ? 0xa7a58d : 0x947b63, coping = polished ? 0xc4b79a : 0xb49a79;
      // A real hollow trough: raised coping surrounds a lower soil bed.
      // The previous solid lid made plants look pasted onto a closed box.
      p(0, .11, 0, w - .08, .08, d - .06, 0x626b5c, Finish.curb);
      for (const s of [-1, 1]) {
        p(0, .4525, s * (d / 2 - .07), w, .605, .14, stone, Finish.curb);
        p(s * (w / 2 - .07), .4525, 0, .14, .605, d - .28, stone, Finish.curb);
        for (let cap = 0; cap < 4; cap++) p((cap - 1.5) * .75, .795, s * (d / 2 - .09),
          .736, .09, .18, cap === (seed & 3) ? stone : coping, Finish.curb);
        p(s * (w / 2 - .09), .795, 0, .18, .09, d - .36, coping, Finish.curb);
      }
      const planting: Part = (u, v, width, depth, bottom, top, color, finish, profile, glow, angle) =>
        p(u, (bottom + top) / 2, v, width, top - bottom, depth, color, finish, profile, glow, angle);
      mulchBed(planting, 0, 0, w - .32, d - .32, .775, seed);
      for (const side of [-1, 1]) p(side * .84, .22, d / 2 - .004,
        .13, .045, .015, 0x4b5146, Finish.paint);
      for (let i = 0; i < 5; i++) {
        const px = (i - 2) * .51, pz = i % 2 ? -.035 : .035, plantSeed = seed + i * 53;
        if ((i + seed) % 3 === 0) {
          sedgeTuft(planting, px, pz, .775, .28, .29, plantSeed);
        } else {
          plantedShrub(planting, px, pz, .775, .27, .29 + (i % 2) * .025, plantSeed, polished);
          if (!polished && i % 2 === seed % 2)
            perennialFlowers(planting, px, pz, .79, .21, .29, plantSeed, accent);
        }
      }
    } else if (item.detailKind === 'bicycle') {
      // Voxel rims, open wheel centers, a triangular stepped frame and a front basket.
      for (const dx of [-.63, .63]) {
        p(dx, .15, 0, .44, .10, .10, 0x273338); p(dx, .71, 0, .44, .10, .10, 0x273338);
        for (const s of [-1, 1]) {
          p(dx + s * .28, .43, 0, .10, .42, .10, 0x273338);
          p(dx + s * .22, .20, 0, .13, .12, .10, 0x273338);
          p(dx + s * .22, .66, 0, .13, .12, .10, 0x273338);
        }
        p(dx, .43, 0, .55, .025, .05, 0xa0aaa0); p(dx, .43, 0, .025, .55, .05, 0xa0aaa0);
        p(dx, .43, 0, .10, .10, .15, iron);
      }
      p(-.18, .74, 0, 1.08, .07, .08, accent); p(-.34, .81, 0, .06, .37, .07, accent);
      for (let j = 0; j < 5; j++) {
        p(-.61 + j * .14, .45 + j * .055, 0, .17, .07, .08, accent);
        p(.04 + j * .12, .45 + j * .081, 0, .15, .07, .08, accent);
      }
      p(.61, .74, 0, .07, .62, .08, cream); p(.61, 1.06, 0, .08, .07, .56, iron);
      p(-.34, 1.00, 0, .36, .09, .27, 0x3b3732);
      p(.77, .92, 0, .38, .27, .43, 0x9c8b67, Finish.paint, [.86, .88, 0, 0]);
      p(.77, 1.065, 0, .30, .025, .34, 0x484d42);
      p(-.06, .30, .22, .065, .50, .045, iron);
    } else if (item.detailKind === 'noticeboard') {
      for (const s of [-1, 1]) p(s * .82, 1.11, 0, .11, 2.16, .16, iron);
      p(0, 1.40, 0, 1.94, 1.30, .18, darkWood);
      p(0, 1.40, .105, 1.78, 1.14, .055, soil);
      p(0, 2.10, 0, 2, .15, .40, accent);
      const tile = districtId === 'low-ward' ? 0 : districtId === 'blackglass' ? 3 : districtId === 'municipal-core' ? 6 : 2;
      print(-.43, 1.43, .145, .67, .97, tile);
      print(.40, 1.47, .151, .62, .88, (tile + 4) % 8);
      p(.30, .92, .17, .39, .12, .03, cream);
      for (const dx of [-.6, .6]) p(dx, 1.99, .15, .10, .07, .12, 0xd7b57b, Finish.paint, undefined, .1);
    } else if (item.detailKind === 'market-crates') {
      for (let n = 0; n < 3; n++) {
        const dx = -.84 + n * .82, dz = n === 1 ? -.29 : .28, stack = n === 1 ? 2 : 1;
        for (let level = 0; level < stack; level++) {
          const bottom = .10 + level * .42;
          p(dx, bottom, dz, .74, .09, .63, timber, Finish.weatherboard);
          // Corner posts and separate slats leave real handle and ventilation
          // openings; the top stock has an uneven, rounded produce silhouette.
          for (const s of [-1, 1]) {
            for (const v of [-1, 1]) p(dx + s * .325, bottom + .19, dz + v * .27, .065, .37, .065, accent);
            for (let slat = 0; slat < 2; slat++) {
              p(dx, bottom + .10 + slat * .16, dz + s * .29, .72, .11, .055, timber, Finish.weatherboard);
              p(dx + s * .34, bottom + .10 + slat * .16, dz, .055, .11, .52, timber, Finish.weatherboard);
            }
            for (const v of [-1, 1]) p(dx + s * .34, bottom + .335, dz + v * .19, .055, .075, .15, accent);
          }
          p(dx, bottom + .16, dz, .59, .07, .49, 0x615c45);
          if (level === stack - 1) {
            const produce = [0xb97846, 0x9eaa62, 0xc2a764][(n + seed) % 3];
            for (const s of [-1, 1]) for (const v of [-1, 1]) {
              octagon(dx + s * .145, bottom + .31 + (s === v ? .018 : 0), dz + v * .12, .225, .22, .22, produce);
            }
            octagon(dx + .025, bottom + .45, dz - .018, .235, .21, .235, produce);
            p(dx + .02, bottom + .562, dz - .018, .045, .025, .05, 0x66714c);
          }
        }
      }
      p(1.12, .32, -.40, .45, .51, .61, 0xb79b73);
      p(1.12, .59, -.40, .48, .06, .63, cream);
    } else if (item.detailKind === 'cable-spool') {
      octagon(0, .17, 0, 1.59, .17, 1.59, 0xb39465);
      octagon(0, .58, 0, 1.18, .66, 1.18, 0x4d605c);
      for (let j = 0; j < 6; j++) octagon(0, .34 + j * .085, 0, 1.23, .034, 1.23, iron);
      octagon(0, 1.00, 0, 1.59, .17, 1.59, timber);
      p(0, 1.092, 0, .25, .025, .25, iron);
      p(0, 1.095, .32, 1.10, .025, .065, 0xbfaa7b);
      for (const s of [-1, 1]) p(s * .44, 1.096, -.26, .10, .026, .10, 0x6c6653);
    } else if (item.detailKind === 'work-stock') {
      for (const dx of [-1.52, 1.52]) for (const dz of [-.59, .59]) p(dx, .61, dz, .12, 1.11, .12, iron);
      p(0, .30, 0, 3.38, .13, 1.40, 0x786b58); p(0, .95, 0, 3.52, .18, 1.53, timber);
      for (let i = 0; i < 4; i++) p(-.32, .54, -.41 + i * .27, 2.55 - i * .17, .21, .21, i % 2 ? 0x8e7155 : 0x78908b);
      p(-.62, 1.14, .06, 1.32, .21, .88, accent, Finish.paint, [.93, .82, .02, 0]);
      p(1.06, 1.14, .19, .42, .32, .44, iron); p(1.06, 1.33, .19, .62, .09, .35, 0x9eaaa0);
      p(.39, 1.065, -.39, .48, .045, .30, cream);
    } else if (item.detailKind === 'refuse-pickup') {
      // Shop sweepings put out for collection. The cartons are tied flat so
      // they stay put in the coastal wind. Two uneven sacks lean against them.
      const sacks = [[-.72,.24,.82,.65],[-.22,-.24,.77,.79]];
      for (const [dx,dz,size,rise] of sacks) {
        const bag = dx<-.5 ? 0x414846 : 0x393e46;
        p(dx,.10+rise*.24,dz,size,rise*.48,size*.84,bag,Finish.paint,[.91,.97,.03,0]);
        p(dx+.03,.10+rise*.65,dz,size*.91,rise*.34,size*.81,bag,Finish.paint,[.17,.21,.13,-.08]);
        p(dx+.09,.10+rise*.87,dz-.04,.17,rise*.11,.17,0x65665b);
      }
      const card = districtId==='blackglass'?0x918061:0xaa8c64;
      for (let n=0; n<4; n++) {
        p(.61,.15+n*.074,.10,.92-n*.025,.074,.88, n%2?card:0x876c51,Finish.paint,undefined,0,n%2?.06:-.05);
      }
      for (const dx of [.32,.89]) p(dx,.416,.10,.038,.021,.86,0xd0c6a2);
      p(.66,.417,.24,.26,.016,.18,cream);
      p(.67,.427,.24,.18,.008,.04,0x65695f);
      if (districtId==='blackglass') {
        // Returnable glass left in the cut-down drinks crate.
        p(.55,.26,-.49,.82,.31,.38,0x725d4c);
        for (const dx of [.31,.56,.78]) {
          p(dx,.48,-.49,.15,.25,.15,0x506c59);
          p(dx,.64,-.49,.069,.095,.069,0x74816b);
        }
      }
    } else {
      p(0, .51, 0, .86, .89, .75, accent, Finish.paint, [.92, .94, 0, 0]);
      for (const s of [-1, 1]) p(s * .34, .12, -.28, .17, .22, .19, iron);
      p(0, 1.02, -.02, .98, .13, .87, iron);
      p(0, 1.105, .06, .44, .05, .12, accent);
      p(0, .70, .383, .43, .27, .025, cream);
      for (const dx of [-.25, .25]) p(dx, .51, .40, .07, .63, .045, accent);
    }
    dressFurnitureGrain(itemBox, item);
    if (register) register(item, parts);
    else for (const part of parts) box(...part);
    // Ground traces are supplied by street-context against the real receiver.
    // A generic .169 m scrap here floated above the .07 m court surface.
  }

  // Ground detail sits on the actual court/lane receiver. Existing service
  // lanes vary in offset and direction; no painted cross is invented at the
  // center of every parcel. A construction transition omits a mark rather
  // than lifting it over a lower surface or drawing it through a building.
  for (const block of CITY_BLOCKS) {
    if (block.width < 50 || block.depth < 50 || block.landmarkId || block.x === -200 && block.z === 40) continue;
    const seed = addressSeed(block.id + ':ground'), industrial = block.districtId === 'breakwater' || block.districtId === 'switchyard';
    const x = block.x, z = block.z, c = block.districtId === 'crown-hill' ? 0x8c9277 : 0x717b73;
    const lanes = blockLanes(block), park = block.districtId === 'crown-hill' && addressSeed(block.id) % 4 !== 0;
    const nearby = WORLD.obstacles.filter(o => Math.abs(o.x - x) < (o.width + block.width) / 2
      && Math.abs(o.z - z) < (o.depth + block.depth) / 2);
    const ground = (color: number, px: number, pz: number, width: number, height: number, depth: number,
      finish: FinishId = Finish.paint, angle = 0, lift = .001): boolean => {
      const cs = Math.abs(Math.cos(angle)), sn = Math.abs(Math.sin(angle));
      const hw = (width * cs + depth * sn) / 2, hd = (width * sn + depth * cs) / 2;
      if (nearby.some(o => Math.abs(px - o.x) < hw + o.width / 2 + .03
        && Math.abs(pz - o.z) < hd + o.depth / 2 + .03
        || o.court && Math.abs(px - o.court.x) < hw + o.court.width / 2
          && Math.abs(pz - o.court.z) < hd + o.court.depth / 2)) return false;
      let receiver = -.1;
      for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) {
        let surface = .07;
        for (const lane of lanes) if (Math.abs(px + sx * hw - lane.x) <= lane.width / 2
          && Math.abs(pz + sz * hd - lane.z) <= lane.depth / 2)
          surface = Math.max(surface, lane.depth === block.depth ? .0955 : .1015);
        if (park && surface === .07 || receiver > 0 && Math.abs(receiver - surface) > .001) return false;
        receiver = surface;
      }
      box(color, px, receiver + lift + height / 2, pz, width, height, depth, 0, angle, finish);
      return true;
    };
    // Flush service channels at the cross-lane edges, with sparse inspection lids.
    for (const lane of lanes.slice(0, 1)) for (const side of [-1, 1]) for (const along of [-11, 11]) {
      const vertical = lane.depth === block.depth;
      const across = side * ((vertical ? lane.width : lane.depth) / 2 - .15);
      ground(industrial ? 0x4d5752 : c, lane.x + (vertical ? across : along), lane.z + (vertical ? along : across),
        vertical ? .16 : 7, .005, vertical ? 7 : .16, Finish.castIron);
    }
    const service = lanes[0];
    if (service) {
      const px = service.x, pz = service.z;
      if (ground(0x4e5b56, px, pz, 1.20, .008, 1.65, Finish.castIron)) {
        ground(0x7f8979, px, pz, 1.04, .006, 1.49, Finish.castIron, 0, .009);
        for (let i = 0; i < 4; i++) ground(0x43534f, px, pz - .52 + i * .34, .84, .004, .055, Finish.castIron, 0, .015);
      }
    }
    if (industrial) {
      for (const side of [-1, 1]) {
        ground(0xa18b60, x + side * 5.2, z + 17, .11, .003, 8, Finish.roadPaint);
        ground(0xa18b60, x + side * 7.2, z + 21, 4, .003, .11, Finish.roadPaint);
      }
      for (let j = 0; j < 5; j++) ground(0xb59c67, x - 1.8 + j * .9, z - 15, .29, .003, 2.15, Finish.roadPaint, -.4);
    } else if (block.districtId === 'low-ward' && seed % 3 === 0) {
      // Worn chalk hopscotch in a shared court, drawn as thin paint, never a prop.
      for (let j = 0; j < 6; j++) {
        const center = x + (j % 3 === 1 ? -.46 : j % 3 === 2 ? .46 : 0), cz = z - 13 + j * .95;
        for (const s of [-1, 1]) {
          ground(0xb4b3a0, center + s * .43, cz, .04, .002, .85, Finish.roadPaint);
          ground(0xb4b3a0, center, cz + s * .43, .85, .002, .04, Finish.roadPaint);
        }
      }
    }
  }

  // Hand-pinned notices on authored mission walls enrich the opening without
  // adding a single obstruction to a delivery bay, contact, or saved vehicle.
  for (const o of WORLD.obstacles.filter(o => ['rook-venn', 'bell-auto', 'dock-office', 'mercer', 'saint-electric'].includes(o.id))) {
    const x = o.x + o.width * .37, z = o.z + o.depth / 2 + .19;
    box(iron, x, 2.05, z, 2.05, 2.0, .13);
    prints.push({ x: x - .48, y: 2.11, z: z + .08, width: .79, height: 1.68, yaw: 0, tile: o.id === 'saint-electric' ? 3 : o.id === 'dock-office' ? 4 : 2 });
    prints.push({ x: x + .43, y: 2.12, z: z + .083, width: .66, height: 1.45, yaw: 0, tile: o.id === 'mercer' ? 1 : 0 });
  }
  return makePrints(root, prints);
}
