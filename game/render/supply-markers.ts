import * as THREE from 'three';
import { AMMO, type AmmoId } from '../arsenal';
import type { GameState, Vec2 } from '../core/types';
import { offerName, siteOffer, SUPPLY_SITES, supplyAmmo, type SupplySite } from '../supplies';
import { createWeaponModel, disposeWeaponModel } from './weapon-models';

const bands: Record<AmmoId, number> = {
  light: 0xc79954, shells: 0xa75342, cells: 0x80b9ad, discs: 0x95a0aa,
  rockets: 0xbeb398, charges: 0xb29b72, cores: 0xb0a9c4,
};
type Piece = [number, number, number, number, number, number, number];
function hardware(site: SupplySite): Piece[] {
  const stripe = bands[supplyAmmo(site)];
  if (site.kind === 'locker') {
    const crown = site.weapon === 'eventide', bonded = site.weapon === 'roman-candle';
    const enamel = crown ? 0x384349 : bonded ? 0x73624c : 0x51665b;
    const edge = crown ? 0xabb6b4 : bonded ? 0xbba37d : 0x8d9a89;
    const body: Piece[] = [
      [0,.19,0, 2.05,.24,1.13,0x303536], [0,1.03,0, 1.89,1.61,.99,enamel],
      [0,1.9,0, 2.03,.15,1.12,edge], [0,1.99,0, 1.7,.035,.75,enamel],
      [0,1.21,.534, 1.79,.072,.032,stripe], [.55,1.1,.59, .09,.26,.11,0xb7b6a7],
      [-.54,1.52,.52, .48,.17,.044,0xd0c4a0],
    ];
    for (const x of [-.47,.47]) body.push([x,1.04,.50,.89,1.48,.05,enamel], [x,.56,.535,.56,.05,.025,0x232c2d]);
    if (crown) {
      body.push([-.42,2.03,0,.56,.07,.5,0x9c9c88], [.38,2.04,0,.49,.10,.44,0x252f34],
        [.38,2.1,-.07,.31,.035,.14,0x98c0bb]);
    } else if (bonded) {
      for (const x of [-.62,.62]) body.push([x,2.04,0,.12,.09,1.1,edge], [x,1.15,.55,.12,1.48,.07,edge]);
      body.push([.05,2.02,.04,.45,.035,.29,0xe2d0a8]);
      for (const piece of body) { piece[0] *= 1.27; piece[3] *= 1.27; piece[1] *= .72; piece[4] *= .72; }
    } else {
      for (const x of [-.68,.68]) body.push([x,2.05,0,.15,.09,.73,0xbea353]);
      body.push([0,2.07,0,.60,.15,.11,0x35403b]);
    }
    return body;
  }
  if (site.kind === 'ammo') return [
    [0,.14,0, 1.13,.19,.7,0x303a37], [0,.38,0, 1.2,.39,.77,0x65705d],
    [0,.60,0, 1.28,.095,.82,0x84917a], [.26,.655,0, .25,.026,.8,stripe],
    [-.21,.69,0, .42,.065,.10,0x333937], [-.43,.51,.41, .12,.22,.05,0xc9b88e],
    [.42,.51,.41, .12,.22,.05,0xc9b88e], [-.21,.666,-.22, .38,.025,.16,0xc3c4ac],
  ];
  const tray: Piece[] = [
    [0,.22,0, 2.16,.32,1.10,0x404a4b], [0,.4,0, 2.01,.09,.95,0x595d55],
    [0,.41,-.54, 2.13,.22,.08,0x75807a], [0,.65,-.56, 2.12,.51,.08,0x515d5a],
    [0,.66,-.50, 1.94,.34,.06,0x343a38], [0,.39,.52, 2.16,.12,.09,0x707b73],
    [-1.04,.39,0,.075,.16,1.06,0x707b73], [1.04,.39,0,.075,.16,1.06,0x707b73],
    [-.70,.30,.56,.13,.13,.07,0xc8b58b], [.70,.30,.56,.13,.13,.07,0xc8b58b],
    [0,.21,.61,.48,.07,.09,0x222b2a],
  ];
  const height = caseHeight(site);
  if (!height) return tray;
  for (const piece of tray) piece[1] += height;
  if (site.weapon === 'dead-letter') {
    tray.push([0,height,0, 2.72,.15,1.42,0x9b8163], [0,.27,0, 2.42,.11,1.14,0x52584f]);
    for (const x of [-1.17,1.17]) for (const z of [-.52,.52]) tray.push([x,height / 2,z,.12,height,.12,0x464f4d]);
  } else {
    const paint = site.weapon === 'switchback' ? 0x573f43 : 0x5b6e68;
    tray.push([0,height / 2,0, 2.25,height,1.22,paint], [0,height-.055,0, 2.33,.085,1.3,0x929791]);
    for (const x of [-1.1,1.1]) tray.push([x,height / 2,0,.075,height,1.26,0x9a9b90]);
  }
  return tray;
}
function caseHeight(site: SupplySite): number {
  return site.kind !== 'case' ? 0 : site.weapon === 'dead-letter' ? .82 : site.weapon === 'relay' || site.weapon === 'switchback' ? .53 : 0;
}
function makeLabel(text: string, ammo: boolean): THREE.SpriteMaterial {
  const canvas = document.createElement('canvas');
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;
  const caption = text.toUpperCase(), font = 'bold 36px Arial';
  ctx.font = font; canvas.width = Math.ceil(ctx.measureText(caption).width) + 42;
  ctx.fillStyle = 'rgba(17,17,18,.92)'; ctx.fillRect(0, 0, canvas.width, 72);
  ctx.fillStyle = ammo ? '#e6bc83' : '#f4e9cd'; ctx.fillRect(0, 0, 5, 72);
  ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(caption, canvas.width / 2 + 2, 38);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
}
export function createSupplyMarkers(scene: THREE.Scene) {
  const root = new THREE.Group(); root.name = 'city-supplies'; scene.add(root);
  const unit = new THREE.BoxGeometry(), metal = new THREE.MeshStandardMaterial({ roughness: .72, metalness: .28 });
  const transform = new THREE.Object3D(), color = new THREE.Color();
  const labels = new Map<string, THREE.SpriteMaterial>();
  const blank = new THREE.SpriteMaterial();
  const props: THREE.Group[] = [];
  const markers = SUPPLY_SITES.map(site => {
    const group = new THREE.Group(); group.position.set(site.x, .16, site.z); group.visible = false; root.add(group);
    const pieces = hardware(site), shell = new THREE.InstancedMesh(unit, metal, pieces.length);
    pieces.forEach(([x,y,z,w,h,d,tint], index) => {
      transform.position.set(x,y,z); transform.scale.set(w,h,d); transform.updateMatrix();
      shell.setMatrixAt(index, transform.matrix); shell.setColorAt(index, color.setHex(tint));
    });
    shell.castShadow = shell.receiveShadow = true; group.add(shell);
    const label = new THREE.Sprite(blank); label.center.set(.5,0);
    label.position.set(0,site.kind === 'locker' ? 2.55 : caseHeight(site) + 1.05,-.86); group.add(label);
    return { site, group, shell, label, labelKey: '', hasProp: false };
  });
  return {
    update(s: GameState, focus: Vec2, title: boolean) {
      root.visible = !title; if (title) return;
      for (const marker of markers) {
        const { site, group, label } = marker;
        const distance = Math.hypot(site.x - focus.x, site.z - focus.z);
        if (distance > 65) { group.visible = false; continue; }
        const offer = siteOffer(s, site);
        group.visible = !!offer || site.kind === 'locker';
        if (!group.visible) continue;
        if (site.kind === 'case' && !marker.hasProp) {
          const model = createWeaponModel(site.weapon);
          model.rotation.x = -Math.PI / 2;
          const bounds = new THREE.Box3().setFromObject(model), size = bounds.getSize(new THREE.Vector3());
          const scale = Math.min(1.82 / size.x, .85 / size.z), center = bounds.getCenter(new THREE.Vector3());
          model.scale.setScalar(scale);
          model.position.set(-center.x * scale, caseHeight(site) + .45 - bounds.min.y * scale, -center.z * scale);
          group.add(model); props.push(model); marker.hasProp = true;
        }
        label.visible = distance < (offer ? 24 : 7);
        if (!label.visible) continue;
        const full = offer === 'ammo' && s.arsenal.reserve[supplyAmmo(site)] >= AMMO[supplyAmmo(site)].cap;
        const name = offer ? full ? 'Reserve full' : offerName(s, site) : s.arsenal.restockAt[site.id] !== undefined ? 'Issued' : 'Sealed';
        if (marker.labelKey === name) continue;
        if (!labels.has(name)) labels.set(name, makeLabel(name, offer === 'ammo'));
        label.material = labels.get(name)!;
        label.scale.set(label.material.map!.image.width / 72 * 1.05,1.05,1); marker.labelKey = name;
      }
    },
    dispose() {
      props.forEach(disposeWeaponModel);
      for (const marker of markers) marker.shell.dispose();
      for (const mat of labels.values()) { mat.map?.dispose(); mat.dispose(); }
      blank.dispose(); unit.dispose(); metal.dispose(); root.removeFromParent();
    },
  };
}
