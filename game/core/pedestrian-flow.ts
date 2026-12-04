import type { GameState, NpcState, Vec2, WorldDefinition } from './types';
import type { CrowdPedestrian } from './crowd';

interface Body { person: CrowdPedestrian | NpcState; vx: number; vz: number }
const cellSize = 5, reach = 144;
const idleCells: Body[] = [];
const grids = new WeakMap<GameState, PedestrianFlow>();

/** Local broad phase shared by pedestrians and mission actors during a physics step. */
export class PedestrianFlow {
  private planned=false;
  canPlan(p: Vec2) {
    if (this.planned || !this.isLocal(p)) return false;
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
    const add = (person: Body['person'], previous: Vec2, walking: boolean) => {
      if (!this.isLocal(person)) return;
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
  isLocal(p: Vec2) {
    return p.x >= this.minX && p.x < this.minX + 2*reach && p.z >= this.minZ && p.z < this.minZ + 2*reach;
  }
  private cell(p: Vec2) {
    return Math.floor((p.x-this.minX)/cellSize) + 80*Math.floor((p.z-this.minZ)/cellSize);
  }
  /** Scratch list, consumed before the next lookup. Positions remain live as bodies move. */
  around(p: Vec2): readonly Body[] {
    if (!this.isLocal(p)) return idleCells;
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
const escapeChoices = [...choices, ...[2.10, -2.10, 2.65, -2.65, Math.PI].map(a=>[Math.cos(a),Math.sin(a)])];
interface Pass { x: number; z: number; side: number; remaining: number }
const passes = new WeakMap<Vec2, Pass>();

/** A body has angular inertia. Small alternating corrections in its footsteps
 * should not make its shoulders swivel. The rate is in radians per second. */
export function turnBody(current: number, goal: number, dt: number, rate: number) {
  if (current === goal) return current;
  const error = Math.atan2(Math.sin(goal-current), Math.cos(goal-current));
  if (Math.abs(error) < .003) return goal;
  const turn = Math.min(rate*dt, Math.abs(error)*(1-Math.exp(-7*dt)));
  return current + Math.sign(error)*turn;
}

/** Candidate velocities must leave shoulder room both now and at closest approach. */
export function steerStep(p: Vec2, dx: number, dz: number, speed: number, bodies: Neighbors,
  clear: (x: number,z: number, divert: boolean) => boolean, horizon = 1.05, spacing = 1.08, canBacktrack = false): Vec2 | undefined {
  const stride = Math.hypot(dx,dz);
  if (!stride) return {x:0,z:0};
  const ux=dx/stride, uz=dz/stride;
  const safe = (x: number,z: number,pace: number, clearance: number) => {
    for (const b of bodies) {
      const rx=b.person.x-p.x, rz=b.person.z-p.z, current=rx*rx+rz*rz;
      const endX=rx-x*stride*pace, endZ=rz-z*stride*pace;
      if (endX*endX+endZ*endZ < Math.min((clearance-.10)**2,current)-1e-7) return false;
      const vx=x*speed*pace-b.vx, vz=z*speed*pace-b.vz;
      const t=Math.max(0,Math.min(horizon,(rx*vx+rz*vz)/(vx*vx+vz*vz || 1)));
      if ((rx-vx*t)**2+(rz-vz*t)**2 < Math.min(clearance*clearance,current)-1e-6) return false;
    }
    return true;
  };
  const pass = passes.get(p);
  // Carry a safe passing velocity across steps. Otherwise walkers alternate
  // between the first free slot and the direct line at the edge of a conflict.
  if (pass && pass.remaining > 0 && pass.x*ux + pass.z*uz > .05 &&
      safe(pass.x,pass.z,1,spacing) && clear(p.x+pass.x*stride,p.z+pass.z*stride,true)) {
    pass.remaining -= stride;
    return { x:pass.x*stride, z:pass.z*stride };
  }
  const preferred=pass?.side ?? 1;
  // A scripted arrival can begin inside an occupied sidewalk mark. Only after
  // every forward option fails may it step back through the same clearance checks.
  for (const [c,s] of canBacktrack ? escapeChoices : choices) {
    const turn=s*preferred, x=ux*c-uz*turn, z=uz*c+ux*turn;
    // A straight follower can match the front walker's pace without stopping.
    for (const pace of (s===0 ? straightPaces : turnPaces)) {
      if (!safe(x,z,pace,spacing)) continue;
      const probe = s===0 ? stride*pace : Math.max(stride*pace,Math.min(.7,speed*horizon));
      if (!clear(p.x+x*probe,p.z+z*probe,s!==0)) continue;
      if (s!==0) passes.set(p,{x,z,side:turn>0 ? 1 : -1,remaining:Math.min(.72,speed*horizon*.55)});
      else if (pass) pass.remaining=0;
      return {x:x*stride*pace,z:z*stride*pace};
    }
  }
}
const straightPaces=[1,.65], turnPaces=[1];

/** A diversion off a sidewalk cannot borrow a live traffic lane. */
export function entersRoad(p: Vec2, x: number, z: number, w: WorldDefinition) {
  const edge=w.roads.width/2+.48;
  return w.roads.vertical.some(road=>Math.abs(p.x-road)>=edge && Math.abs(x-road)<edge-.001)
    || w.roads.horizontal.some(road=>Math.abs(p.z-road)>=edge && Math.abs(z-road)<edge-.001);
}
