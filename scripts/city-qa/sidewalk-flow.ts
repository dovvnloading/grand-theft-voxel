import '../../game/style.css';
import { GameRenderer } from '../../game/render/renderer';
import { GameUI, DEFAULT_SETTINGS } from '../../game/ui';
import { WORLD } from '../../game/world';
import { districtAt } from '../../game/city-content';
import { createGame, EMPTY_INPUT, FIXED_STEP } from '../../game/core/simulation';
import { stepCrowd } from '../../game/core/crowd';
import { clearFootSegment } from '../../game/core/foot-navigation';
import { climateAt } from '../../game/climate';

const root=document.querySelector<HTMLElement>('#app')!;
const s=createGame(WORLD);
const locals=s.crowd.filter(p=>!p.post && !p.friend && districtAt(p.x,p.z)?.id==='low-ward');
function street(p: typeof locals[number]) {
  const route=p.route, ux=(route.b.x-route.a.x)/route.length, uz=(route.b.z-route.a.z)/route.length;
  const at=(along:number,side=0)=>({x:p.x+ux*along-uz*side,z:p.z+uz*along+ux*side});
  for (let d=-23;d<=23;d+=2) {
    const spot=at(d);
    if (WORLD.roads.vertical.some(x=>Math.abs(x-spot.x)<WORLD.roads.width/2) ||
        WORLD.roads.horizontal.some(z=>Math.abs(z-spot.z)<WORLD.roads.width/2)) return;
  }
  if (![-1.8,0,1.8].every(side=>clearFootSegment(at(-23,side),at(23,side),WORLD,.55))) return;
  const camera=[at(0,4.5),at(0,-4.5)].find(point=>clearFootSegment(at(0),point,WORLD,.55));
  if (camera) return {ux,uz,at,camera};
}
let lane: ReturnType<typeof street>;
for (const p of locals) { lane=street(p); if(lane) break; }
if (!lane) throw new Error('Missing clear Low Ward frontage');
const {ux,uz,at,camera}=lane;
const center=at(0);
const route={a:at(-24),b:at(24),length:48};
locals.sort((a,b)=>Math.hypot(a.x-center.x,a.z-center.z)-Math.hypot(b.x-center.x,b.z-center.z));
const [reader,...walkers]=locals.slice(0,9);
const cast=new Set([reader,...walkers]);
s.crowd=s.crowd.filter(p=>cast.has(p) || (Math.hypot(p.x-center.x,p.z-center.z)>27 && Math.hypot(p.x-center.x,p.z-center.z)<65));
s.vehicles=s.vehicles.filter(v=>Math.hypot(v.x-center.x,v.z-center.z)>22);
Object.assign(s.player,camera,{vehicleId:null}); s.peds=[];
Object.assign(reader,center,{post:{...center,heading:.8,activity:'browse'},mode:'idle'});
for(const [i,p] of walkers.entries()){
  const direction=i<4 ? 1 : -1;
  Object.assign(p,at(-direction*(3+(i%4)*1.65)),{direction,route,itinerary:{legs:[route],slots:8,closed:false},
    leg:0,heading:Math.atan2(ux*direction,-uz*direction),mode:'walk',walkSpeed:1.3+i%4*.05,routineAfter:10000});
}
for(const p of cast) p.previous={x:p.x,z:p.z,heading:p.heading};
const ui=new GameUI(root,structuredClone(DEFAULT_SETTINGS),false);
const renderer=new GameRenderer(ui.viewport);
renderer.setQuality('high'); ui.ready();ui.setScreen('game');
let nearest=Infinity, longestWait=0;
const waits=new Map(walkers.map(p=>[p,0]));
function draw() {
  const weather=climateAt(s.time,false);
  renderer.snapToPlayer(s);renderer.capturePrevious(s);
  renderer.render(s,EMPTY_INPUT,FIXED_STEP,1,false,false,weather);
  ui.update(s,FIXED_STEP,(x,z,y)=>renderer.project(x,z,y),false,weather);
  root.dataset.wait=String(longestWait); root.dataset.tick=String(s.tick); root.dataset.nearest=String(nearest);
  root.dataset.passed=String(walkers.filter((p,i)=>((p.x-center.x)*ux+(p.z-center.z)*uz)*(i<4?1:-1)>4).length);
}
addEventListener('keydown',e=>{
  if(e.key!=='n' || e.repeat) return;
  for(let i=0;i<240;i++){
    s.time+=FIXED_STEP; s.tick++;
    stepCrowd(s,FIXED_STEP,WORLD,()=>{});
    for(const a of walkers) {
      for(const b of cast) if(a!==b) nearest=Math.min(nearest,Math.hypot(a.x-b.x,a.z-b.z));
      const wait=Math.hypot(a.x-a.previous.x,a.z-a.previous.z)<.1*FIXED_STEP ? waits.get(a)!+FIXED_STEP : 0;
      waits.set(a,wait);longestWait=Math.max(longestWait,wait);
    }
  }
  draw();
});
addEventListener('pagehide',()=>renderer.dispose(),{once:true});
draw();
