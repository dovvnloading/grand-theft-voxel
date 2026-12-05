import { findStreetRoute, routeDistance, worldCollisionIndex } from '../../game/navigation';
import { buildTrafficPath, sampleTrafficPath, trafficAngle, type TrafficPath } from '../../game/core/traffic-routing';
import { vehicleBounds, vehicleObstacleContact } from '../../game/core/vehicle-footprint';
import { vehicleSpec } from '../../game/vehicle-catalog';
import type { GameInput, GameState, Vec2, VehicleState, WorldDefinition } from '../../game/core/types';

const gap=(a:Vec2,b:Vec2)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(n:number,low:number,high:number)=>Math.max(low,Math.min(n,high));
export class ActRoadDrive {
  private path:TrafficPath;
  private cursor?:number;
  private last:Vec2;
  private still=0;
  private reversing=0;
  travelled=0;
  readonly length:number;
  arrived=false;
  constructor(readonly car:VehicleState,readonly target:Vec2,readonly world:WorldDefinition) {
    const road=findStreetRoute(car,target,world);
    if(road.length<2)throw new Error('There is no dashboard route to this curb.');
    this.length=routeDistance(road);
    // Use the driving side of longer roads and merge into the original loading apron.
    const lane:Vec2[]=[road[0]],index=worldCollisionIndex(world);
    for(let i=1;i<road.length;i++){
      const a=road[i-1],b=road[i],d=gap(a,b),heading=Math.atan2(b.x-a.x,a.z-b.z);
      if(d>16){
        const inset=Math.min(5,d*.2), side=1.45;
        const ux=(b.x-a.x)/d,uz=(b.z-a.z)/d;
        const entry={x:a.x+inset*ux-side*uz,z:a.z+inset*uz+side*ux};
        const exit={x:b.x-inset*ux-side*uz,z:b.z-inset*uz+side*ux};
        const count=Math.ceil(d/3);
        let clear=true;
        for(let j=0;j<=count&&clear;j++){
          const p={...car,x:entry.x+(exit.x-entry.x)*j/count,z:entry.z+(exit.z-entry.z)*j/count,heading};
          const bounds=vehicleBounds(p);
          clear=!index.query(bounds.minX,bounds.minZ,bounds.maxX,bounds.maxZ).some(solid=>vehicleObstacleContact(p,solid,.2));
        }
        if(clear)lane.push(entry,exit);
      }
      lane.push(b);
    }
    this.path=buildTrafficPath(car,lane,false,world);
    this.last={x:car.x,z:car.z};
  }
  controls(s:GameState,base:GameInput,dt:number):GameInput {
    const car=this.car;
    const travelled=gap(car,this.last);this.travelled+=travelled;this.last={x:car.x,z:car.z};
    const input={...base,throttle:0,steer:0,brake:0};
    const distance=gap(car,this.target),speed=Math.abs(car.speed);
    if(distance<3.5||this.arrived){
      input.brake=1;this.arrived=speed<.7;return input;
    }
    const look=clamp(4+speed*.46,4,11);
    const sample=sampleTrafficPath(this.path,car,this.cursor,look,1);
    if(!sample)throw new Error('The driving line ended before the curb.');
    this.cursor=sample.cursor;
    const aim=sample.aim;
    const ux=Math.sin(car.heading),uz=-Math.cos(car.heading);
    const angle=trafficAngle(Math.atan2(aim.x-car.x,car.z-aim.z),car.heading);
    let desired=Math.min(vehicleSpec(car).topSpeed*.66,sample.cornerSpeed*.82,Math.sqrt(3*Math.max(0,distance-2)));
    desired*=clamp(1-Math.abs(angle)*.35,.29,1);
    const ahead=s.vehicles.find(v=>{
      if(v.id===car.id||v.health<=0)return false;
      const dx=v.x-car.x,dz=v.z-car.z,forward=dx*ux+dz*uz;
      return forward>0&&forward<Math.min(14,3+speed*.65)&&Math.abs(dx*(-uz)+dz*ux)<1.8;
    });
    if(ahead&&gap(car,ahead)<6)desired=Math.min(desired,Math.abs(ahead.speed)+.75);
    this.still=travelled<dt*.65?this.still+dt:0;
    if(this.still>2.4&&this.reversing<=0){this.reversing=1.25;this.still=0;}
    if(this.reversing>0){
      this.reversing-=dt;input.throttle=-.56;input.steer=-Math.sign(angle||1);return input;
    }
    input.steer=clamp(angle*2.05,-1,1);
    input.throttle=speed<desired-.15?clamp((desired-speed)*.24,.24,1):0;
    input.brake=speed>desired+.4?clamp((speed-desired)*.28,.12,1):0;
    return input;
  }
}
