import * as THREE from 'three';
import type { GameState, Vec2 } from '../core/types';
import { SLACK_ACTOR_PREFIX, type SlackProp, type SlackPropKind } from '../slack-types';

/* Street presentation for Slack Water (docs/54): Nettie's payphone and junction box, the drain
 * camera rig, charges, bags, fires, and the people the jobs leave on the ground. */

const ROSE = 0xee6f82, BLOOD = 0x5a0f1a, WET = 0x7c1524, STEEL = 0x3b3f44, DARK = 0x17191c, CANVAS = 0x6c5f4c, SKIN = 0xc8a086;
const SHOW_WITHIN = 150;
/** Coats for the bodies, by `tone`: a stranger, Milo, the man in the box, Nettie, Iggy. */
const COATS = [0x5c5f66, 0x3f5f8f, 0x77756f, 0x6b5a6e, 0x7a6248];

export interface SlackLook { color: number; outfit: 'guard' | 'worker' | 'civilian'; skin?: number }
const CAST: Record<string, SlackLook> = {
  nettie: { color: 0x6b5a6e, outfit: 'civilian', skin: 0xd9b8a3 }, milo: { color: 0x3f5f8f, outfit: 'civilian', skin: 0xb98a68 },
  iggy: { color: 0x7a6248, outfit: 'worker', skin: 0xc9a183 }, dale: { color: 0x77756f, outfit: 'civilian', skin: 0xd2ad94 },
  foreman: { color: 0xb5652f, outfit: 'worker' }, courier: { color: 0x4b5563, outfit: 'worker' },
};
/** How one of the line's people is dressed. Anyone not named is one of Crown's or Dunn's men. */
export function slackLook(id: string): SlackLook | undefined {
  if (!id.startsWith(SLACK_ACTOR_PREFIX)) return undefined;
  return CAST[id.slice(id.lastIndexOf('-') + 1)] ?? { color: 0x3a4450, outfit: 'guard' };
}

interface View { kind: SlackPropKind; group: THREE.Group; lamp?: THREE.MeshBasicMaterial; flames?: THREE.Mesh[]; chest?: THREE.Mesh; coat?: THREE.MeshStandardMaterial; sway?: THREE.Group }

export class SlackStreetSet {
  private readonly root = new THREE.Group();
  private readonly unit = new THREE.BoxGeometry();
  private readonly disc = new THREE.CircleGeometry(1, 20);
  private readonly materials: THREE.Material[] = [];
  private readonly views = new Map<string, View>();

  constructor(scene: THREE.Scene) { this.root.name = 'slack-water'; scene.add(this.root); }

  private standard(color: number, roughness = .85, metalness = .05): THREE.MeshStandardMaterial {
    const item = new THREE.MeshStandardMaterial({ color, roughness, metalness }); this.materials.push(item); return item;
  }
  private glow(color: number, opacity = 1): THREE.MeshBasicMaterial {
    const item = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }); this.materials.push(item); return item;
  }
  private block(parent: THREE.Object3D, finish: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number): THREE.Mesh {
    const mesh = new THREE.Mesh(this.unit, finish); mesh.position.set(x, y, z); mesh.scale.set(w, h, d);
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  private pool(parent: THREE.Object3D, radius: number, x = 0, z = 0, color = BLOOD): void {
    const mesh = new THREE.Mesh(this.disc, this.glow(color, .86)); mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, .045, z);
    mesh.scale.set(radius, radius * .8, 1); mesh.renderOrder = 2; parent.add(mesh);
  }
  /** A person lying where they fell. */
  private figure(parent: THREE.Object3D, coat: THREE.MeshStandardMaterial): THREE.Mesh {
    const skin = this.standard(SKIN), legs = this.standard(0x2b2d33);
    const chest = this.block(parent, coat, 0, .22, 0, .62, .3, .9);
    this.block(parent, skin, 0, .2, -.66, .34, .3, .34);
    this.block(parent, legs, -.16, .16, .95, .22, .22, .95); this.block(parent, legs, .17, .16, .9, .22, .22, .85);
    this.block(parent, coat, -.5, .14, -.1, .2, .18, .7); this.block(parent, coat, .52, .14, .1, .2, .18, .7);
    return chest;
  }

  private build(kind: SlackPropKind): View {
    const group = new THREE.Group(); this.root.add(group);
    const view: View = { kind, group };
    const steel = this.standard(STEEL, .5, .5), dark = this.standard(DARK, .9, 0);
    switch (kind) {
      case 'phone': {
        this.block(group, steel, 0, 1.1, 0, .12, 2.2, .12); this.block(group, dark, 0, 1.55, .12, .5, .7, .26);
        this.block(group, this.standard(0xd8d6da, .6), 0, 1.62, .27, .3, .3, .03);
        view.lamp = this.glow(ROSE); this.block(group, view.lamp, 0, 2.02, .12, .5, .08, .26);
        break;
      }
      case 'box': {
        this.block(group, this.standard(0x4a3b2e), 0, 3.2, 0, .26, 6.4, .26); this.block(group, steel, 0, 1.35, .22, .7, .9, .2);
        this.block(group, dark, .1, 1.35, .34, .4, .7, .04);
        view.lamp = this.glow(0x8dff8a); this.block(group, view.lamp, -.24, 1.66, .33, .07, .07, .04);
        break;
      }
      case 'bag': this.block(group, this.standard(CANVAS), 0, .22, 0, .7, .4, .42); this.block(group, dark, 0, .46, 0, .34, .06, .1); break;
      case 'charge': {
        this.block(group, this.standard(0x4f5a44), 0, .09, 0, .34, .16, .22);
        view.lamp = this.glow(ROSE); this.block(group, view.lamp, .1, .19, 0, .06, .05, .06);
        break;
      }
      case 'crawler': {
        // The tracked camera, its spool and the tube it reports to, on an upturned crate.
        this.block(group, dark, 0, .14, 0, .5, .2, .7); this.block(group, steel, 0, .3, -.22, .22, .16, .2);
        view.lamp = this.glow(0x8dff8a); this.block(group, view.lamp, 0, .3, -.34, .12, .1, .03);
        this.block(group, this.standard(0x6a5a44), 1.3, .3, .2, .7, .6, .7); this.block(group, dark, 1.3, .86, .2, .56, .5, .5);
        this.block(group, view.lamp, 1.3, .88, .46, .42, .34, .02);
        this.block(group, steel, 1.3, .2, 1.1, .5, .4, .18);
        break;
      }
      case 'crate': this.block(group, this.standard(0x5b2a36, .7, .2), 0, 1.3, 0, 2.4, 2.6, 6); break;
      case 'blood': this.pool(group, 1.1); this.pool(group, .5, .9, .5, WET); this.pool(group, .28, -.8, .9, WET); break;
      case 'body': {
        view.coat = this.standard(COATS[0]); view.chest = this.figure(group, view.coat);
        this.pool(group, .95, .15, .1); this.pool(group, .4, .7, -.5, WET);
        break;
      }
      case 'hung': {
        // A hoist frame, a hook through the shoulder, and what it holds up.
        this.block(group, steel, -1.1, 1.7, 0, .16, 3.4, .16); this.block(group, steel, 1.1, 1.7, 0, .16, 3.4, .16);
        this.block(group, steel, 0, 3.4, 0, 2.5, .16, .16);
        const sway = new THREE.Group(); sway.position.set(0, 3.3, 0); group.add(sway); view.sway = sway;
        this.block(sway, dark, 0, -.55, 0, .05, 1.1, .05); this.block(sway, this.standard(0x9ea3a8, .3, .8), .06, -1.12, 0, .2, .08, .06);
        view.coat = this.standard(COATS[4]);
        this.block(sway, view.coat, 0, -1.62, 0, .62, .9, .32); this.block(sway, this.standard(SKIN), .12, -1.02, .02, .32, .32, .32);
        const legs = this.standard(0x2b2d33); this.block(sway, legs, -.16, -2.5, 0, .22, .9, .22); this.block(sway, legs, .17, -2.5, 0, .22, .9, .22);
        this.block(sway, view.coat, -.44, -1.75, 0, .18, .8, .2); this.block(sway, this.standard(WET, .4), .22, -1.3, .17, .28, .5, .03);
        this.pool(group, 1, 0, .1); this.pool(group, .35, .6, -.4, WET);
        break;
      }
      case 'fire': {
        view.flames = [0xd0463a, 0xe8743a, 0xf2f1f3].map((color, i) => {
          const flame = this.block(group, this.glow(color, .9 - i * .1), (i - 1) * .35, .5, (i % 2) * .3, .7 - i * .15, 1.1 - i * .2, .7 - i * .15);
          flame.castShadow = false; return flame;
        });
        this.block(group, dark, 0, .06, 0, 1.6, .1, 1.6);
        break;
      }
      case 'ring': {
        const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.8, 28), this.glow(ROSE, .7)); ring.rotation.x = -Math.PI / 2; ring.position.y = .06; group.add(ring);
        break;
      }
    }
    return view;
  }

  update(state: GameState, focus: Vec2, hidden: boolean, reducedMotion: boolean): void {
    const props: readonly SlackProp[] = state.slack?.props ?? [];
    this.root.visible = !hidden && !state.venue && !state.safehouse.inside && props.length > 0;
    for (const [id, view] of this.views) {
      if (props.some(item => item.id === id && item.kind === view.kind)) continue;
      this.root.remove(view.group); this.views.delete(id);
    }
    if (!this.root.visible) return;
    const t = state.time;
    for (const item of props) {
      let view = this.views.get(item.id);
      if (!view) { view = this.build(item.kind); this.views.set(item.id, view); }
      view.group.visible = Math.hypot(item.x - focus.x, item.z - focus.z) < SHOW_WITHIN;
      if (!view.group.visible) continue;
      view.group.position.set(item.x, 0, item.z); view.group.rotation.y = item.heading ?? (item.kind === 'body' ? 1.1 : 0);
      if (view.coat) view.coat.color.setHex(COATS[item.tone ?? 0] ?? COATS[0]);
      if (view.lamp) view.lamp.color.setHex(view.kind === 'phone' || view.kind === 'charge' ? (Math.floor(t * 2) % 2 || reducedMotion ? ROSE : 0x3a1a20) : 0x8dff8a);
      // Still breathing: the chest moves. Not breathing: it does not.
      if (view.chest) view.chest.scale.y = .3 + (item.live && !reducedMotion ? Math.sin(t * 2.4) * .035 : 0);
      if (view.sway) view.sway.rotation.z = item.live && !reducedMotion ? Math.sin(t * 1.1) * .05 : 0;
      if (view.flames) view.flames.forEach((flame, i) => {
        const lick = reducedMotion ? 1 : 1 + Math.sin(t * (9 + i * 3) + i) * .25;
        flame.scale.y = (1.1 - i * .2) * lick; flame.position.y = flame.scale.y / 2;
      });
    }
  }

  dispose(): void {
    this.root.removeFromParent(); this.unit.dispose(); this.disc.dispose();
    for (const item of this.materials) item.dispose();
    this.views.clear();
  }
}
