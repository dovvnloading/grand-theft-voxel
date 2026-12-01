import { CAMPAIGN_CONTACTS } from './campaign-content';
import type { DialogueLine } from './content';
import type { GameState, Objective } from './core/types';

export const TEST_CAR = 'm04-bell';
export const APRON = { x: -114, z: 72 };
export const RELAY = { x: 250, z: -79 };
export const CIRCUIT = [
  { x: -182, z: 61 }, { x: -208, z: 62 }, { x: -222, z: 54 }, { x: -222, z: 25 },
  { x: -214, z: 18 }, { x: -189, z: 18 }, { x: -178, z: 28 }, { x: -178, z: 48 }, { x: -182, z: 61 },
];
export const PUMP_STOP = CIRCUIT.length, SHOP_RETURN = PUMP_STOP + 1, TEST_DONE = SHOP_RETURN + 1;
export const SIREN_DIALOGUE: Record<string, readonly DialogueLine[]> = {
  m04_started: [
    {speaker:'TESS',text:'Take the blue coupe. I want one clean lap on the old weighbridge. I’ll ride right seat.'},
    {speaker:'MARA',text:'What am I listening for?'},
    {speaker:'TESS',text:'The back end. If you have to catch it, tell me where.'},
  ],
  m04_line: [{speaker:'TESS',text:'Clock’s running. Wide on the loading bend.'},{speaker:'MARA',text:'I feel it.'}],
  m04_siren: [{speaker:'EAST ELECTRIC',text:'[A flood siren sounds two rising notes.]'},
    {speaker:'TESS',text:'Mara? Keep your hands where they are. That’s the flood test.'},
    {speaker:'MARA',text:'That second note. I remember that.'},
    {speaker:'TESS',text:'East Electric missed the reset. Spare relay’s in the boot. Get me to their service entrance.'}],
  m04_relay: [{speaker:'TESS',text:'Hold it there. Old relay out. Spare in.'},{speaker:'MARA',text:'There. Green light.'},{speaker:'TESS',text:'Good. Take us back to Bell.'}],
  m04_completed: [{speaker:'TESS',text:'You felt the rear step out before I did. Keep the coupe. I marked both setups on the rack.'},
    {speaker:'MARA',text:'You heard that siren before, too.'},{speaker:'TESS',text:'Yeah. Bring it round again when you want the clock.'}],
};

export function sirenObjective(s: GameState): Objective | null {
  const c=s.campaign, i=c.testGate;
  if (!c.m03Complete || i===TEST_DONE || s.sideJob.active || s.city.active) return null;
  const task=(title:string, detail:string, target:{x:number;z:number}, label:string, progress:number)=>({title,detail,target,label,progress});
  if(i<0) return task('Meet Tess at Bell Auto','Speak to Tess beside the workshop on foot.',CAMPAIGN_CONTACTS.tess,'TESS · BELL AUTO',0);
  if(s.player.vehicleId!==TEST_CAR) return task('Take Tess’s tuned coupe','Tess is riding along. Enter the blue Vandal GT.',s.vehicles.find(v=>v.id===TEST_CAR)??APRON,'BELL TEST CAR',.1);
  if(i===PUMP_STOP) return task('Bring the spare relay to East Electric','Leave the circuit. Stop at the east service entrance and press E so Tess can fit the relay.',RELAY,'EAST ELECTRIC',.75);
  if(i===SHOP_RETURN) return task('Return to Bell Auto','Park the coupe on the workshop apron and press E.',APRON,'BELL AUTO',.9);
  return task(i===0?'Cross the timing stripe':`Pass gate ${i} of ${CIRCUIT.length-1}`,i===0?'Enter the closed weighbridge circuit from the east.':`Lap clock · ${c.testTime.toFixed(1)} s`,CIRCUIT[i],'BELL PROVING LOOP',.15+i*.055);
}
