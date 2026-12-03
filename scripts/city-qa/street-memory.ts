import '../../game/style.css';
import { GameRenderer } from '../../game/render/renderer';
import { GameUI, DEFAULT_SETTINGS } from '../../game/ui';
import { WORLD } from '../../game/world';
import { createGame, EMPTY_INPUT, FIXED_STEP, interactionPrompt, stepGame } from '../../game/core/simulation';
import { restoreSave, serializeSave } from '../../game/core/save';
import { residentName } from '../../game/core/street-memory';
import { streetLineOfSight } from '../../game/core/street-senses';
import { vehicleExitPositions } from '../../game/core/vehicle-footprint';
import { climateAt } from '../../game/climate';
import type { GameInput } from '../../game/core/types';
import { neighborPerformance } from '../../game/neighbor-voice';
import { CitySoundBank } from '../../game/city-audio';

// CI stages a close encounter and a later health emergency. Every interaction, favor and frame uses the game.
const root = document.querySelector<HTMLElement>('#app')!;
const ui = new GameUI(root,structuredClone(DEFAULT_SETTINGS),false);
const renderer = new GameRenderer(ui.viewport);
renderer.setQuality('high'); ui.ready(); ui.setScreen('game');
let s = createGame(WORLD);
const car = s.vehicles.find(v=>v.id==='city-parked-22')!;
const door = vehicleExitPositions(car,1.8).slice(0,2).sort((a,b)=>b.x-a.x)[0];
const locals = s.crowd.filter(p=>!p.post && p.id.startsWith('resident-'))
  .sort((a,b)=>Math.hypot(a.x-door.x,a.z-door.z)-Math.hypot(b.x-door.x,b.z-door.z));
const [owner,thief] = locals;
const ownerMark={x:door.x+1.0,z:door.z+1.5}, maraMark={x:door.x+1.6,z:door.z-.8};
Object.assign(owner,ownerMark,{mode:'idle',activity:undefined,heading:0});
Object.assign(thief,{x:door.x+.4,z:door.z-1.4,mode:'idle',activity:undefined,heading:Math.PI});
s.vehicles[0].driver=null; Object.assign(s.player,maraMark,{vehicleId:null});
s.street.history.nextScene=1000;
s.street.scene={kind:'carjacking',phase:'threat',victim:owner,offender:thief,car,door,until:90};
let last=0;
let mix: { context: AudioContext; bank: CitySoundBank; meter: AnalyserNode } | undefined;
function startMix() {
  if (mix) return;
  const context = new AudioContext();
  const bus = context.createGain(), meter = context.createAnalyser();
  bus.gain.value = .7; // Default outdoor ambience bus.
  bus.connect(meter); meter.connect(context.destination);
  mix = { context, meter, bank: new CitySoundBank(context,{ambience:bus,vehicle:bus,effects:bus}) };
  void context.resume();
}
function tick(input:Partial<GameInput>={}) {stepGame(s,{...EMPTY_INPUT,...input},FIXED_STEP,WORLD);}
function draw() {
  renderer.snapToPlayer(s); renderer.capturePrevious(s);
  const weather=climateAt(s.time,true);
  renderer.render(s,EMPTY_INPUT,FIXED_STEP,1,false,false,weather);
  for(const e of s.events) {
    if(e.id<=last || !e.key.startsWith('neighbor_') || !e.text) continue;
    ui.notify(e.text,e.speaker,5);
    const take=neighborPerformance(s,e);
    if(!take || !mix) continue;
    const {bank,meter}=mix;
    const samples=new Float32Array(meter.fftSize);
    bank.streetVoices.update({
      crowd:[take.ped],listener:s.player,dialogueBusy:true,inVehicle:false,vehicleHealth:100,
      speed:0,throttle:0,handbrake:false,rain:0,wind:0,wet:0,pursuit:'clear',traffic:[],radioOn:false,speaking:false,
    });
    let speaking=false;
    const measure=()=>{
      if(!speaking) return;
      meter.getFloatTimeDomainData(samples);
      if(samples.some(v=>Math.abs(v)>.012)) root.dataset.heard=take.line.file;
      else requestAnimationFrame(measure);
    };
    void bank.streetVoices.react(take.ped,take.line,active=>{
      speaking=active;
      ui.streetCaption(active ? take.line.text : undefined,e.speaker);
      ui.update(s,0,(x,z,y)=>renderer.project(x,z,y),false,weather);
      if(active) measure();
    });
  }
  last=s.eventSerial;
  ui.update(s,FIXED_STEP,(x,z,y)=>renderer.project(x,z,y),false,weather);
  const memory=s.street.history.people[owner.id];
  root.dataset.stage=s.street.aid ? s.street.aid.settled>0 ? 'kneeling' : 'approaching' :
    s.street.scene?.phase ?? (memory?.repaid ? 'repaid' : memory?.deed === 'carjacking' ? 'rescued' : 'idle');
  root.dataset.health=String(s.player.health); root.dataset.person=residentName(owner);
  root.dataset.prompt=interactionPrompt(s,WORLD) ?? '';
}
function meetAgain() {
  s=restoreSave(serializeSave(s),WORLD); last=s.eventSerial;
  const same=s.crowd.find(p=>p.id===owner.id)!;
  if(residentName(same)!==residentName(owner)) throw Error('The owner changed after loading the shift.');
  Object.assign(same,ownerMark,{mode:'idle',activity:undefined,routineAfter:1000,heading:Math.PI/2});
  s.vehicles[0].driver=null; Object.assign(s.player,{x:door.x+45,z:door.z,vehicleId:null,health:40});
  s.time+=90; s.street.history.rng=1972; tick();
  // Return to the same clear strip of pavement where Mara just handed the keys back.
  // The shop wall is close behind it. A position farther east can put Mara inside the shop.
  Object.assign(s.player,maraMark,{vehicleId:null});
  s.time+=1;
  for(let i=0;i<140 && !(s.street.aid && s.street.aid.settled>0);i++) tick();
  if (!s.street.aid?.settled) throw Error('Reunion did not reach first aid: '+JSON.stringify({
    memory:s.street.history.people[same.id],rng:s.street.history.rng,time:s.time,helper:same.mode,
    resident:[same.x,same.z],mara:[s.player.x,s.player.z,s.player.health],lineOfSight:streetLineOfSight(s,same,s.player,WORLD)
  }));
}
addEventListener('keydown',e=>{
  if (e.repeat) return;
  if(e.key==='e') {startMix();tick({interact:true});tick();}
  if(e.key==='r') meetAgain();
  if(e.key==='f') for(let i=0;i<62;i++) tick();
  draw();
});
addEventListener('pagehide',()=>renderer.dispose(),{once:true});
tick(); draw();
