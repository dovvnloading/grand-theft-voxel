import { COUNTY_SITES, surveyActive, type SurveyStage } from '../county-places';
import { COUNTY_WORK } from '../county-businesses';
import type { GameState, Objective, Vec2 } from './types';

export type NeighborAction = { tag:'sketch'|'stone'|'culvert'|'file'|'minutes'|'lunch'|'menu'|'roster'|'nurse'|'clinic'|'phone'; text:string };
const nearby = (p:Vec2,at:Vec2,reach=2.9) => Math.hypot(p.x-at.x,p.z-at.z)<=reach;
export function neighborAction(s:GameState):NeighborAction|null {
  if(s.player.vehicleId || !s.county.east) return null;
  const survey=s.county.survey, p=s.player;
  if(nearby(p,COUNTY_WORK.clinic,2.65))return p.health<100 && p.cash>=12?
    {tag:'nurse',text:'Visit the district nurse · $12 · restore health'}:{tag:'clinic',text:'Read the surgery door card'};
  if(nearby(p,COUNTY_WORK.phone,1.9))return {tag:'phone',text:'Lift the receiver · county exchange'};
  if(nearby(p,COUNTY_SITES.lunch)) {
    if(p.health<100 && p.cash>=6) return {tag:'lunch',text:'Buy the night-shift supper · $6 · recover 25 health'};
    return {tag:'menu',text:'Read Ada’s night-window menu'};
  }
  if(nearby(p,COUNTY_SITES.roster)) return {tag:'roster',text:'Read the growers’ chalkboard'};
  if(nearby(p,COUNTY_SITES.minutes))
    return survey==='matched' ? {tag:'file',text:'File both rubbings in the Grange minutes'} : {tag:'minutes',text:'Read the Grange meeting minutes'};
  if(survey==='available' && nearby(p,COUNTY_SITES.sketch))return {tag:'sketch',text:'Take Etta’s carbon sketch · The Old Line'};
  if((survey==='sketch'||survey==='culvert') && nearby(p,COUNTY_SITES.stone))return {tag:'stone',text:'Rub the initials on the split gatepost'};
  if((survey==='sketch'||survey==='stone') && nearby(p,COUNTY_SITES.culvert))return {tag:'culvert',text:'Trace the flood line on the culvert gauge'};
  return null;
}
export function useNeighborAction(s:GameState,action:NeighborAction):{key:string;text:string;save:boolean} {
  const c=s.county;
  switch(action.tag) {
    case 'nurse':
      s.player.cash-=12;s.player.health=100;
      return {key:'clinic',text:'District surgery · Dressing changed. Health restored. $12 paid.',save:true};
    case 'clinic':
      return {key:'reading',text:'District surgery · Parish night cover, $12. Ring the side bell for dressings and first aid.',save:false};
    case 'phone':
      return {key:'exchange',text:'County exchange · Apple cases at Wren Packing. Milk collections at Rook Beck. For a roadside call, pull a slip at Motor Service across the square.',save:false};
    case 'sketch':
      c.survey='sketch';return {key:'carbon',text:'Etta’s sketch, October 1989. Go behind the porches. The split stone and the culvert still mark the old flood path.',save:true};
    case 'stone':
    case 'culvert': {
      c.survey=c.survey==='sketch'?action.tag:'matched';
      const print=action.tag==='stone'?'Gatepost rubbing · B.D.B. 1931.':'Culvert gauge · Flood crest, October 1989.';
      const next=c.survey==='matched'?'Both marks match. File the carbon at Latchford Grange.':action.tag==='stone'?'The second mark is east, beside the drain.':'The split gatepost stands west, behind the porches.';
      return {key:'rubbing',text:print+' '+next,save:true};
    }
    case 'file':
      c.survey='filed';s.stats.completedJobs++;return {key:'minutes_filed',text:'Filed under public right of way. The Grange has put the blue flood-path signs back up in Heron Acres.',save:true};
    case 'lunch': {
      const healed=Math.min(25,100-s.player.health);s.player.cash-=6;s.player.health+=healed;
      return {key:'supper',text:'Ada’s night window · Beef stew, two slices and a thermos refill. $6 paid. Health +'+Math.ceil(healed)+'.',save:true};
    }
    case 'menu':
      return {key:'reading',text:'NIGHT WINDOW · Beef stew and two slices, $6. Bring the thermos back. A pencilled tab reads “North Drain, three suppers.”',save:false};
    case 'roster':
      return {key:'reading',text:c.stage==='growers'?'Chalked in Nell’s hand · Public scale first. Both slips travel with every load. The next grower has already signed in.':c.stage==='buyer'?'Dispatch carbon · Buyer’s weights accepted. Priority hauls booked through Vesper Freight. A grower has erased their name.':'On the board · Eggs under the blue tarp. Three Elms grain by wagon. North Drain keeps a public set of scales.',save:false};
    case 'minutes':
      return {key:'reading',text:c.survey==='filed'?'Minute 14, filed · The stone and culvert fix the public flood path behind Heron Acres. Both rubbings bear M. Venn’s initials.':'Minute 14, held open · Bring evidence of the old flood path. Etta left a parcel sketch at the cream porch in Heron Acres.',save:false};
  }
}
export function surveyObjective(stage:SurveyStage):Objective|null {
  if(!surveyActive(stage))return null;
  const matched=stage==='matched',needCulvert=stage==='stone';
  return {title:'The Old Line',county:'survey',detail:matched?'Carry both rubbings to the notice case on the Grange porch, north of Latchford Square.':
    stage==='sketch'?'Go behind the Heron porches. Rub the split gatepost and the brass culvert gauge in either order.':
    needCulvert?'Follow the rear hedge east to the brass flood gauge on the culvert.':'Follow the rear hedge west to the split boundary stone.',
    target:matched?COUNTY_SITES.minutes:needCulvert?COUNTY_SITES.culvert:COUNTY_SITES.stone,
    label:matched?'LATCHFORD GRANGE':needCulvert?'CULVERT GAUGE':'HERON FLOOD PATH',progress:matched?.8:stage==='sketch'?.2:.5};
}
