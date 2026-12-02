import oldShift from '../fixtures/dispatch-save-v1/siren-test-in-progress.json';
import { COUNTY } from '../../game/bellwether';
import { NIGHT_JOBS } from '../../game/night-work';
import { TEST_DONE } from '../../game/siren-test';
import { captureCheckpoint, EMPTY_INPUT, FIXED_STEP, stepGame } from '../../game/core/simulation';
import { restoreSave, serializeSave } from '../../game/core/save';
import type { GameState, GameInput, Vec2 } from '../../game/core/types';
import { WORLD } from '../../game/world';

/** Old, real chapter schema. The fixture begins after the six stories and named shifts have paid. */
export function bellwetherShift(stories = 10, openingDone = true): GameState {
  const s = restoreSave(JSON.stringify(oldShift), WORLD);
  Object.assign(s.campaign, { testBest: 71.3, testTime: 71.3, testGate: TEST_DONE, courtesy: openingDone ? 'done' : 'locked' });
  for (const job of NIGHT_JOBS.slice(0, stories)) {
    s.night.completed[job.id] = { ...job.pay };
    s.rewardLedger.push('night_pay_' + job.id);
    s.player.cash += job.pay.payout;
  }
  s.night.offer = null;
  const car = s.vehicles.find(v => v.id === s.player.vehicleId)!;
  Object.assign(car,{ x:COUNTY.switchyard.x+2, z:-317, heading:Math.PI/2, driver:null, speed:0, vx:0, vz:0 });
  Object.assign(s.player, COUNTY.switchyard, { vehicleId:null, heading:Math.PI/2 });
  captureCheckpoint(s,WORLD);
  return restoreSave(serializeSave(s),WORLD);
}
export function tick(s:GameState,input:Partial<GameInput>={}) {
  stepGame(s,{...EMPTY_INPUT,...input},FIXED_STEP,WORLD);
}
export function press(s:GameState) { tick(s,{interact:true}); tick(s); }
export const metres=(a:Vec2,b:Vec2)=>Math.hypot(a.x-b.x,a.z-b.z);

