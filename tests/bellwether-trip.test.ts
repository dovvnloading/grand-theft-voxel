import test from 'node:test';
import assert from 'node:assert/strict';
import { bellwetherShift, press } from './helpers/bellwether-shift';
import { playCountyTrip, giveGrowersTicket, returnByRoad, sellByCoach } from './helpers/bellwether-trip';
import { restoreSave, serializeSave } from '../game/core/save';
import { WORLD } from '../game/world';

test('drive Switchyard to Latchford, work both scales in the sealed truck and complete either county ending and return',()=>{
  const s=bellwetherShift(), start=s.player.cash;
  playCountyTrip(s,(_name,state)=>{restoreSave(serializeSave(state),WORLD);});
  const alternative=restoreSave(serializeSave(s),WORLD);
  giveGrowersTicket(s);assert.ok(s.vehicles.some(v=>v.id==='growers-pickup'));assert.equal(s.player.cash,start+250+(s.county.cleanLoad?50:0));
  returnByRoad(s);assert.equal(restoreSave(serializeSave(s),WORLD).county.stage,'growers');
  sellByCoach(alternative);assert.equal(alternative.player.cash,start+550+(alternative.county.cleanLoad?50:0));
  press(alternative);const loaded=restoreSave(serializeSave(alternative),WORLD);
  assert.equal(loaded.county.stage,'buyer');assert.equal(loaded.rewardLedger.filter(id=>id==='county_short_weight').length,1);
});

