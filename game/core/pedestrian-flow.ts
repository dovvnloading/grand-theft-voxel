import type { GameState, Vec2, WorldDefinition } from './types';

interface Body { person: Vec2; vx: number; vz: number }
const cellSize = 5, reach = 144;
const idleCells: Body[] = [];
const grids = new WeakMap<GameState, PedestrianFlow>();

/** Local broad phase shared by pedestrians and mission actors during a physics step. */
export class PedestrianFlow {
  private planned=false;
  canPlan(p: Vec2) {
    if (this.planned || !this.inside(p)) return false;
    this.planned=true;
    return true;
  }
  private cells = new Map<number, Body[]>();
  private nearby: Body[] = [];
  private minX: number;
  private minZ: number;
  constructor(state: GameState, dt: number) {
    this.minX = state.player.x - reach;
    this.minZ = state.player.z - reach;
    const add = (person: Vec2, previous: Vec2, walking: boolean) => {
      if (!this.inside(person)) return;
      const key = this.cell(person);
      let bucket = this.cells.get(key);
      if (!bucket) this.cells.set(key, bucket = []);
      const vx = walking ? (person.x - previous.x) / dt : 0;
      const vz = walking ? (person.z - previous.z) / dt : 0;
      const scale = Math.min(1, 5 / (Math.hypot(vx, vz) || 1));
      bucket.push({ person, vx: vx * scale, vz: vz * scale });
    };
    for (const p of state.crowd) add(p, p.previous, p.moving && p.health > 0);
    for (const p of state.peds) if (p.mode !== 'riding' && p.mode !== 'safe') add(p, p.previous, p.moving);
    grids.set(state,this);
  }
  static current(state: GameState) { return grids.get(state); }
  private inside(p: Vec2) {
    return p.x >= this.minX && p.x < this.minX + 2*reach && p.z >= this.minZ && p.z < this.minZ + 2*reach;
  }
  private cell(p: Vec2) {
    return Math.floor((p.x-this.minX)/cellSize) + 80*Math.floor((p.z-this.minZ)/cellSize);
  }
  /** Scratch list, consumed before the next lookup. Positions remain live as bodies move. */
  around(p: Vec2): readonly Body[] {
    if (!this.inside(p)) return idleCells;
    this.nearby.length = 0;
    const key = this.cell(p);
    for (let row=-1; row<=1; row++) for (let col=-1; col<=1; col++) {
      const bucket = this.cells.get(key+row*80+col);
      if (bucket) for (const b of bucket) {
        const dx=b.person.x-p.x, dz=b.person.z-p.z;
        if (b.person!==p && dx*dx+dz*dz<21) this.nearby.push(b);
      }
    }
    return this.nearby;
  }
}

export type Neighbors = readonly Body[];
const choices = [0, .48, -.48, .88, -.88, 1.28, -1.28, 1.62, -1.62].map(a=>[Math.cos(a),Math.sin(a)]);
const passingSide = new WeakMap<Vec2, number>();

/** Candidate velocities must leave shoulder room both now and at closest approach. */
export function steerStep(p: Vec2, dx: number, dz: number, speed: number, bodies: Neighbors,
  clear: (x: number,z: number, divert: boolean) => boolean, horizon = 1.05, spacing = 1.08): Vec2 | undefined {
  const stride = Math.hypot(dx,dz);
  if (!stride) return {x:0,z:0};
  const ux=dx/stride, uz=dz/stride;
  const safe = (x: number,z: number,pace: number, clearance: number) => {
    for (const b of bodies) {
      const rx=b.person.x-p.x, rz=b.person.z-p.z, current=rx*rx+rz*rz;
      const endX=rx-x*stride*pace, endZ=rz-z*stride*pace;
      if (endX*endX+endZ*endZ < Math.min(.98**2,current)-1e-7) return false;
      const vx=x*speed*pace-b.vx, vz=z*speed*pace-b.vz;
      const t=Math.max(0,Math.min(horizon,(rx*vx+rz*vz)/(vx*vx+vz*vz || 1)));
      if ((rx-vx*t)**2+(rz-vz*t)**2 < Math.min(clearance*clearance,current)-1e-6) return false;
    }
    return true;
  };
  const preferred=passingSide.get(p) ?? 1;
  const pick=(clearance:number) => {
    for (const [c,s] of choices) {
      const turn=s*preferred, x=ux*c-uz*turn, z=uz*c+ux*turn;
      // A straight follower can match the front walker's pace without stopping.
      for (const pace of (clearance < spacing ? squeezePaces : s===0 ? straightPaces : turnPaces)) {
        if (!safe(x,z,pace,clearance)) continue;
        const probe = s===0 ? stride*pace : Math.max(stride*pace,Math.min(.7,speed*horizon));
        if (!clear(p.x+x*probe,p.z+z*probe,s!==0)) continue;
        if (s!==0) passingSide.set(p, turn>0 ? 1 : -1);
        return {x:x*stride*pace,z:z*stride*pace};
      }
    }
  };
  // Wide pavement permits a comfortable passing distance. At a pinch point
  // slow down and try shoulder clearance before asking the pedestrian to wait.
  return pick(spacing) ?? (spacing>1.08 ? pick(1.08) : undefined);
}
const straightPaces=[1,.65], turnPaces=[1], squeezePaces=[.65];

/** A diversion off a sidewalk cannot borrow a live traffic lane. */
export function entersRoad(p: Vec2, x: number, z: number, w: WorldDefinition) {
  const edge=w.roads.width/2+.48;
  return w.roads.vertical.some(road=>Math.abs(p.x-road)>=edge && Math.abs(x-road)<edge-.001)
    || w.roads.horizontal.some(road=>Math.abs(p.z-road)>=edge && Math.abs(z-road)<edge-.001);
}
