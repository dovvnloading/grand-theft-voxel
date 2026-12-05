import { districtAt, HARBOR_STREET_FURNITURE, HARBOR_STREET_TREES } from './city-content';
import { railwayAt } from './rail-network';
import { drivewayAt } from './street-plan';
import { SUPPLY_SITES } from './supplies';
import type { Collider, WorldDefinition } from './core/types';

type StreetProp = 'bin' | 'hydrant' | 'phone';
const clearSite = (x: number, z: number, radius: number) => !drivewayAt(x,z,radius) && !railwayAt(x,z,radius);

// Leave space for the supply prop and the player to approach its address.
const clearsSupplySites = (x: number, z: number, halfWidth: number) =>
  SUPPLY_SITES.every(site => Math.abs(site.x-x) > 1.3+halfWidth || Math.abs(site.z-z) > 1.3+halfWidth);

/** The baked street meshes, vehicles and walkers share these ground footprints. */
export function sidewalkFixtures(roads: WorldDefinition['roads']) {
  const lamps: {x:number; z:number; side:number; cool:boolean}[] = [];
  const props: {x:number; z:number; kind:StreetProp}[] = [];
  const bases: Collider[] = [];
  function base(kind: string, x:number, z:number, width:number, depth:number, height:number) {
    bases.push(Object.freeze({id:`foot-${kind}-${x}-${z}`,x,z,width,depth,height}));
  }
  // Check both authored pieces and fixtures already placed on this sidewalk.
  const unoccupied = (x: number, z: number, width: number) => bases.every(other =>
    Math.abs(other.x - x) >= (other.width + width) / 2 + .12
    || Math.abs(other.z - z) >= (other.depth + width) / 2 + .12);
  function lamp(x:number, z:number, side:number, cool=false) {
    const available = (at: number) => clearSite(x,at,.65) && clearsSupplySites(x,at,.45) && unoccupied(x,at,.9);
    if (!available(z)) {
      const shifted = Array.from({length:32},(_,i)=>z+(Math.floor(i/2)+1)*(i%2 ? -1 : 1))
        .find(at=>available(at) && roads.horizontal.every(road=>Math.abs(road-at)>14));
      if (shifted===undefined) return;
      z=shifted;
    }
    lamps.push({x,z,side,cool}); base('lamp',x,z,.9,.9,.6);
  }
  function prop(kind:StreetProp,x:number,z:number,radius:number,width:number,height:number) {
    if (!clearSite(x,z,radius) || !clearsSupplySites(x,z,width/2) || !unoccupied(x,z,width)) return;
    props.push({x,z,kind}); base(kind,x,z,width,width,height);
  }
  for (const [x,z] of HARBOR_STREET_FURNITURE) {
    base('phone',x,z,.75,.75,2.8); base('paper',x+1.1,z,.7,.65,1.2);
    base('bin',x-1.6,z,.85,.85,1.26); base('hydrant',x-3.1,z+.1,.85,.36,1.1);
  }
  for (const [x,z] of HARBOR_STREET_TREES) base('trunk',x,z,.56,.54,3.4);
  for (const x of roads.vertical) {
    for (const z of [-111,-53,-18,22,57,101]) lamp(x+8.5,z,-1,x>=0 && z<0);
    for (const z of [-95,-34,40,93]) lamp(x-8.5,z,1);
    for (let z=-680; z<=-200; z+=80) {
      const district=districtAt(x,z)?.id, cool=district==='blackglass' || district==='municipal-core';
      lamp(x+8.6,z-17,-1,cool); lamp(x-8.6,z+17,1,cool);
      prop('bin',x+9.1,z+7,.4,.78,1.48);
      prop('hydrant',x-9.1,z-8,.2,.4,1.1);
      if (Math.abs(Math.round(x/80) + Math.round((z+680)/80))%3===0) prop('phone',x-9.1,z+10,.4,.75,2.8);
    }
    // Breakwater payphones outside the original campaign blocks, so the pager network
    // reaches the ferry, union hall and shipyard ends of the harbor as well as the center.
    if (x <= -152 || x >= 312) prop('phone', x-9.1, Math.round(x/80)%2 ? -40 : -120, .4, .75, 2.8);
  }
  return {lamps,props,bases};
}
