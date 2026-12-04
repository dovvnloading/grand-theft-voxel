import type { Vec2 } from './types';
import { YARD } from '../m11-yard';

type Pose = Vec2 & { heading: number };
export function forkSocket(lift:Pose):Pose {
  return {x:lift.x+Math.sin(lift.heading)*YARD.forkReach,z:lift.z-Math.cos(lift.heading)*YARD.forkReach,heading:lift.heading};
}
export function pocketAlignment(lift:Pose,pallet:Pose){
  const dx=pallet.x-lift.x,dz=pallet.z-lift.z,sin=Math.sin(lift.heading),cos=Math.cos(lift.heading);
  const along=dx*sin-dz*cos;
  const square=Math.abs(Math.cos(lift.heading-pallet.heading))>.973 && Math.abs(dx*cos+dz*sin)<.31 && along>0;
  return {square,seated:square&&Math.abs(along-YARD.forkReach)<.26};
}
