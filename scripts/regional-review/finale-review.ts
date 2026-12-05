import {stormReviewState} from './act-vi-state';
import {END_BEATS,END_SITES as L,isDecember,type EndBeat} from '../../game/regions/finale';
import {beginFinale} from '../../game/core/finale';
import {WORLD} from '../../game/world';
import {captureCheckpoint,stepGame,FIXED_STEP,EMPTY_INPUT} from '../../game/core/simulation';
import {storeFerrySnapshot,saveFinaleChange,leaveFerrySandbox,REGIONAL_REVIEW_PREFIX} from '../../game/storage';
import {F} from '../../game/regions/act-vi';
if(!import.meta.env.DEV||!['localhost','127.0.0.1'].includes(location.hostname))throw Error('Local review only.');
const form=document.querySelector('form')!;
form.onsubmit=e=>{
  e.preventDefault();const data=new FormData(form),crew=data.get('lease')==='Crew',help=String(data.get('support')).startsWith('Short');
  const key=REGIONAL_REVIEW_PREFIX+'endings:',choice=String(data.get('beat')),bridge=choice==='works-regroup';
  const b=bridge?'bConvoy':choice as EndBeat|'terminal';
  const s=stormReviewState(crew,false,help,'window',help),r=s.regional!,storm=r.storm!;
  storm.beat='terminal';storm.sealed=true;storm.id='finale-review-'+(crew?'crew':'finance')+'-'+(help?'help':'base');
  r.tenants=help?'quiet':'public';r.act!.denny=help?'accepted':'declined';r.act!.bairdPublic=help;
  Object.assign(s.player,F.window);captureCheckpoint(s,WORLD);storeFerrySnapshot(localStorage,s,WORLD,key);leaveFerrySandbox(localStorage,key);
  if(b!=='terminal'){
    const d=END_BEATS[b];beginFinale(s,d.route);const f=r.finale!;
    Object.assign(f,{beat:b});s.protagonists.active=d.owner;
    if(d.owner==='kian')Object.assign(s.protagonists.poses.mara,d.route==='city'?L.cross:d.route==='books'?L.radio:L.waiting,{vehicleId:null});
    else if(isDecember(f))Object.assign(s.protagonists.poses.kian,d.route==='city'?L.shutter:d.route==='books'?L.relayDoor:L.shelter,{vehicleId:null});
    if(d.route==='books'){
      if(b!=='aFile')f.papers='studio';
      if(b==='aRelease'||isDecember(f)){f.first='staff';f.delivered=['staff','equipment'];}
      if(isDecember(f)){f.papers='counsel';f.authorized=true;}
    }
    if(d.route==='city'&&['bSign','bWindow'].includes(b)){f.booking=crew?(help?'crew':'declined'):'exclusive';if(b==='bWindow')f.papers='cross';}
    if(d.route==='dawn'&&(b==='cRail'||isDecember(f))){f.outboundSafe=f.stayersSafe=true;if(isDecember(f))f.papers='gone';}
    if(b==='cFerry')f.searchStarted=true;
    const point=b==='bConvoy'?L.ferryCar:b==='cFerry'?L.clinicBay:b==='bOrder'&&crew?L.refer:L[d.place];
    Object.assign(s.player,point,{vehicleId:null});
    if(b==='bConvoy'||b==='cFerry'){
      stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
      const isConvoy=b==='bConvoy',at=bridge?{x:401,z:-808}:isConvoy?{x:1007,z:-2461}:{x:L.ferryBay.x-3,z:L.ferryBay.z},id=isConvoy?'end-runner':'end-family';
      const car=s.vehicles.find(v=>v.id===id)!;Object.assign(car,at,{heading:bridge?0:Math.PI/2,driver:'player'});Object.assign(car.previous,at,{heading:car.heading});
      Object.assign(s.player,at,{vehicleId:id,heading:car.heading});
      if(isConvoy){const escort=s.vehicles.find(v=>v.id==='end-escort')!;Object.assign(escort,bridge?{x:402,z:-733,heading:0}:{x:at.x-15,z:at.z,heading:car.heading});Object.assign(escort.previous,{x:escort.x,z:escort.z,heading:escort.heading});f.convoyCheckpoint=bridge?0:2;}
      else{r.ride=id;r.cargo='Ferry departures';}
    }
  }
  saveFinaleChange(localStorage,s,WORLD,key);
  location.assign('/?review=regional&finaleReview=1&roadReview=1&mix=finale&limitFps=24');
};
