import assert from 'node:assert/strict';
import { createGame, FIXED_STEP } from '../../game/core/simulation';
import { stepCrowd, type CrowdPedestrian } from '../../game/core/crowd';
import { WORLD } from '../../game/world';

const sites = [
  ['Breakwater', -43, 44], ['Low Ward', -40, -200], ['Municipal', -120, -440],
  ['Blackglass', 520, -680], ['Switchyard', 280, -280], ['Crown', -120, -600],
] as const;
const angle = (a: number, b: number) => Math.atan2(Math.sin(a-b), Math.cos(a-b));
const enforce = process.argv.includes('--verify');
let total = 0, snapTotal = 0, stuckTotal = 0, flipTotal = 0;
for (const [site, x, z] of sites) {
  const s = createGame(WORLD, 1998);
  Object.assign(s.player, { x, z, vehicleId: null });
  const tracked = new Map<CrowdPedestrian, {x: number; z: number; frames: number; turn: number; previousTurn: number}>();
  let snaps = 0, flips = 0, peak = 0;
  const stalled = new Set<string>(), examples: object[] = [];
  for (let frame = 0; frame < 60 * 40; frame++) {
    s.time += FIXED_STEP; s.tick++;
    stepCrowd(s, FIXED_STEP, WORLD, () => {}, undefined, undefined, undefined, true);
    for (const p of s.crowd) {
      if (Math.hypot(p.x-x,p.z-z)>46) continue;
      let t=tracked.get(p);
      if (!t) { t={x:p.x,z:p.z,frames:0,turn:0,previousTurn:0}; tracked.set(p,t); }
      const intended = !p.post && !p.engaged && !p.activity && !p.glance && (p.mode==='walk' || p.mode==='idle');
      if (!intended) { t.frames=0; t.turn=0; t.previousTurn=0; continue; }
      const yaw=angle(p.heading,p.previous.heading);
      peak=Math.max(peak,Math.abs(yaw));
      if (Math.abs(yaw)>.22) snaps++;
      t.turn+=yaw;
      if (frame%12===11) {
        if (Math.abs(t.turn)>.20 && Math.abs(t.previousTurn)>.20 && t.turn*t.previousTurn<0) flips++;
        t.previousTurn=t.turn; t.turn=0;
      }
      if (!t.frames) { t.x=p.x; t.z=p.z; }
      if (++t.frames===360) {
        if (Math.hypot(p.x-t.x,p.z-t.z)<.65 && !stalled.has(p.id)) {
          stalled.add(p.id);
          if(examples.length<8) examples.push({id:p.id,x:+p.x.toFixed(2),z:+p.z.toFixed(2),leg:p.leg,length:+p.route.length.toFixed(1),path:p.returnPath?.length,mode:p.mode});
        }
        t.frames=0;
      }
    }
  }
  total+=tracked.size; snapTotal+=snaps; stuckTotal+=stalled.size; flipTotal+=flips;
  console.log(JSON.stringify({site,people:tracked.size,snaps,flips,stalled:stalled.size,peakDegrees:+(peak*180/Math.PI).toFixed(1),examples}));
}
console.log(JSON.stringify({total,snapTotal,flipTotal,stuckTotal}));
if (enforce) { assert.ok(total>100); assert.equal(snapTotal,0,'abrupt body rotations on ordinary city routes'); }
