import { clearIndexedRouteSegment, findStreetRoute, NAVIGATION_CLEARANCE, worldCollisionIndex } from '../navigation';
import type { Vec2, WorldDefinition } from './types';

/** Mission markers can be people or furniture. End the dashboard line in driving space. */
export function missionCurbRoute(from: Vec2, marker: Vec2, world: WorldDefinition) {
  const direct = findStreetRoute(from,marker,world);
  if (direct.length) return direct;
  const index=worldCollisionIndex(world);
  const nearby = [
    ...world.roads.horizontal.map(z=>({x:marker.x,z})),
    ...world.roads.vertical.map(x=>({x,z:marker.z}))
  ].filter(p=>Math.hypot(p.x-marker.x,p.z-marker.z)<=8)
   .sort((a,b)=>Math.hypot(a.x-marker.x,a.z-marker.z)-Math.hypot(b.x-marker.x,b.z-marker.z));
  // At an apron or regional road the street grid may not supply a centerline.
  for (const r of [4,7.5]) for (let i=0;i<8;i++) {
    const angle=i*Math.PI/4;
    nearby.push({x:marker.x+r*Math.sin(angle),z:marker.z+r*Math.cos(angle)});
  }
  for (const curb of nearby) {
    if (!clearIndexedRouteSegment(curb,curb,world,index,NAVIGATION_CLEARANCE)) continue;
    const route=findStreetRoute(from,curb,world);
    if (route.length) return route;
  }
  return [];
}
