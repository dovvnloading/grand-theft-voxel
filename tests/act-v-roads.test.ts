import test from 'node:test';
import assert from 'node:assert/strict';
import { createRetaliationChapter } from '../game/core/chapter';
import { WORLD } from '../game/world';
import { playableWorld, nearestCountyLane } from '../game/bellwether';
import { vehicleBounds, vehicleObstacleContact } from '../game/core/vehicle-footprint';
import { buildTrafficPath } from '../game/core/traffic-routing';
import { worldCollisionIndex, findStreetRoute, routeDistance } from '../game/navigation';
import { freshRegional } from '../game/regions/chapter';
import { A } from '../game/regions/act-v';
import { freshHighWater } from '../game/high-water';
import { rateCollisionWorld } from '../game/core/retaliation-rate';
import { gap } from '../game/regions/atlas';
import { ACT_DRIVES } from '../scripts/regional-review/act-v-drives';
import { ACT_OWNER, ACT_STEPS, freshAct } from '../game/regions/act-v';

test('the dashboard routes fit the actual van or car between every Act V curb',()=>{
  const state=createRetaliationChapter(WORLD);
  Object.assign(state.retaliation!,{stage:'done',gate:'south',lane:'wide',share:'wages',handedBack:true});
  state.rewardLedger.push('m11_pay');state.highWater={...freshHighWater(),beat:'done',answer:'challenged'};
  state.regional={...freshRegional(),beat:'done',copies:true,saleStarted:true,sale:'shutter',pass:'invited'};
  const start=state.vehicles.find(v=>v.id==='starter')!;
  const failures:string[]=[];
  for(const {label:name,from,to,beat} of ACT_DRIVES){
    state.protagonists.active=ACT_OWNER[ACT_STEPS[beat].mission];
    state.regional.act={...freshAct(),beat};
    const w=rateCollisionWorld(state,playableWorld(state,WORLD)),index=worldCollisionIndex(w);
    const freight=ACT_OWNER[ACT_STEPS[beat].mission]==='kian';
    const car={...start,kind:freight?'van' as const:'sedan' as const,modelId:freight?'union-window':'crown-regent'};
    const route=findStreetRoute(from,to,w);
    if(route.length<2||gap(route[0],from)>.5||gap(route.at(-1)!,to)>.5){failures.push(name+' has no connected route');continue;}
    const {points}=buildTrafficPath(car,route,false,w);
    let issue='';
    for(let i=1;i<points.length&&!issue;i++){
      const a=points[i-1],b=points[i],length=gap(a,b),heading=Math.atan2(b.x-a.x,a.z-b.z);
      const samples=Math.ceil(length/1.5);
      for(let j=0;j<=samples;j++){
        const ratio=samples?j/samples:0;
        const pose={...car,x:a.x+(b.x-a.x)*ratio,z:a.z+(b.z-a.z)*ratio,heading};
        const bounds=vehicleBounds(pose);
        const solid=index.query(bounds.minX,bounds.minZ,bounds.maxX,bounds.maxZ).find(box=>vehicleObstacleContact(pose,box));
        if(solid){issue=name+' intersects '+solid.id+' near '+Math.round(pose.x)+', '+Math.round(pose.z);break;}
      }
    }
    if(issue)failures.push(issue);
    else assert.ok(routeDistance(route)>=gap(from,to)-.01);
  }
  assert.deepEqual(failures,[]);
  const lane=nearestCountyLane(A.millCurb);
  assert.equal(lane.segment.r.name,'Mill Road');
  assert.ok(gap(A.millCurb,lane.point)<lane.segment.r.width/2);
});
