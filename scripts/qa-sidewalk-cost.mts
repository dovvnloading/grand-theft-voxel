import {createGame,FIXED_STEP} from '../game/core/simulation';
import {stepCrowd} from '../game/core/crowd';
import {WORLD} from '../game/world';
import {districtAt} from '../game/city-content';
for(const site of ['low-ward','market']){
  const s=createGame(WORLD,1998);
  const at=site==='low-ward' ? s.crowd.find(p=>!p.post && districtAt(p.x,p.z)?.id==='low-ward')! : {x:-40,z:-200};
  Object.assign(s.player,{x:at.x,z:at.z,vehicleId:null});
  const samples:number[]=[];
  for(let i=0;i<900;i++){
    s.tick++;s.time+=FIXED_STEP;
    const start=performance.now();
    stepCrowd(s,FIXED_STEP,WORLD,()=>{});
    if(i>=240)samples.push(performance.now()-start);
  }
  samples.sort((a,b)=>a-b);
  console.log(process.argv[2],site,s.crowd.length,'residents / crowd step ms',JSON.stringify({median:samples[330],p95:samples[627]}));
}
