import { ANIMAL_SPECIES } from './core/animal-catalog';
import type { AnimalState } from './core/animals';
import type { Vec2 } from './core/types';
type Cue='chirp'|'gull'|'crow'|'honk'|'quack'|'bark'|'growl'|'howl'|'meow'|'chatter'|'bleat'|'moo'|'grunt'|'croak'|'wing'|'step'|'hurt';
interface Heard {mode:string;health:number;gait:number;next:number;seen:number;}
interface Voice {source:AudioBufferSourceNode;nodes:AudioNode[];priority:boolean;}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));

/** Bounded spatial animal layer. Original synthesis supplies warning/foley;
 * the existing harbor gull recording replaces its fallback when decoded. */
export class AnimalAudio {
  private voices=new Set<Voice>();
  private heard=new Map<string,Heard>();
  private buffers=new Map<string,AudioBuffer>();
  private abort=new AbortController();
  private gullLoading=false;
  private disposed=false;
  private nextAmbient=0;
  private serial=0;
  private listenerY=0;
  constructor(private context:AudioContext,private output:AudioNode){}

  private play(cue:Cue,a:AnimalState,listener:Vec2,level:number,priority:boolean,inVehicle:boolean,dialogue:boolean,pitch=1):void {
    if(this.disposed||this.context.state!=='running')return;
    const distance=Math.hypot(a.x-listener.x,a.z-listener.z,a.y-this.listenerY),reach=priority?52:cue==='howl'?65:34;
    const gain=level*Math.max(0,1-distance/reach)**1.5*(inVehicle?.43:1)*(dialogue?.52:1);if(gain<.002)return;
    if(this.voices.size>=(priority?8:6)){
      if(!priority)return;const replace=[...this.voices].find(v=>!v.priority);if(!replace)return;this.stop(replace);
    }
    const variant=(this.serial++ + a.variant)%3;
    const buffer=cue==='gull'?(this.recordedGull()??this.synthesize(cue,variant)):this.synthesize(cue,variant);
    const source=this.context.createBufferSource(),amp=this.context.createGain(),pan=this.context.createStereoPanner(),filter=this.context.createBiquadFilter();
    source.buffer=buffer;source.playbackRate.value=pitch*(.97+variant*.026);amp.gain.value=gain;pan.pan.value=clamp((a.x-listener.x)/22,-.85,.85);
    filter.type='lowpass';filter.frequency.value=inVehicle?1450:Math.max(1700,9000-distance*95);
    source.connect(filter);filter.connect(amp);amp.connect(pan);pan.connect(this.output);
    const voice:Voice={source,nodes:[filter,amp,pan],priority};this.voices.add(voice);source.onended=()=>this.release(voice);source.start();
  }
  private recordedGull():AudioBuffer|undefined {
    const ready=this.buffers.get('recorded-gull');if(ready||this.gullLoading||this.disposed)return ready;this.gullLoading=true;
    const base=(import.meta.env?.BASE_URL??'./')+'audio/sfx/loc-quay-gulls-1.ogg';
    void fetch(base,{signal:this.abort.signal}).then(r=>{if(!r.ok)throw new Error('Gull recording unavailable');return r.arrayBuffer();})
      .then(bytes=>this.context.decodeAudioData(bytes)).then(buffer=>{if(!this.disposed)this.buffers.set('recorded-gull',buffer);}).catch(()=>undefined);
    return undefined;
  }
  private synthesize(cue:Cue,variant:number):AudioBuffer {
    const key=cue+variant,cached=this.buffers.get(key);if(cached)return cached;
    const duration=cue==='howl'?1.5:cue==='moo'?.9:cue==='meow'?.65:cue==='growl'?.62:cue==='wing'?.32:cue==='step'?.09:cue==='hurt'?.12:.35;
    const rate=this.context.sampleRate,buffer=this.context.createBuffer(1,Math.ceil(duration*rate),rate),data=buffer.getChannelData(0);
    let rng=0x41564f58+variant*7919,phase=0,filtered=0;
    const base=cue==='chirp'?2600:cue==='gull'?1300:cue==='crow'?550:cue==='honk'?285:cue==='quack'?350:cue==='bark'?145:cue==='growl'?82:cue==='howl'?360:cue==='meow'?640:cue==='chatter'?1200:cue==='bleat'?230:cue==='moo'?95:cue==='grunt'?120:cue==='croak'?190:120;
    for(let i=0;i<data.length;i++){
      const t=i/rate,u=t/duration;rng=(Math.imul(rng,1664525)+1013904223)>>>0;const noise=rng/2147483648-1;filtered+=.18*(noise-filtered);
      const attack=Math.min(1,t/(cue==='howl'?.2:.014)),release=Math.min(1,(duration-t)/.06);
      let env=attack*release*Math.sin(Math.PI*u)**.42;
      if(cue==='chirp'||cue==='chatter'||cue==='quack')env*=Math.max(0,Math.sin(u*Math.PI*(cue==='chirp'?5:3)));
      if(cue==='bark')env*=Math.exp(-u*3.4);if(cue==='step'||cue==='hurt')env=Math.exp(-u*7)*Math.min(1,t/.004);
      const sweep=cue==='chirp'?1+.35*Math.sin(u*Math.PI*3):cue==='howl'?.84+.20*Math.sin(u*Math.PI):cue==='meow'?1+.30*Math.sin(u*Math.PI*1.4):1+.035*Math.sin(t*83);
      phase+=Math.PI*2*base*sweep*(1+variant*.018)/rate;
      const harmonic=Math.sin(phase)*.48+Math.sin(phase*2.01)*.22+Math.sin(phase*3)*.09;
      const rough=cue==='growl'||cue==='bark'||cue==='grunt'||cue==='crow'||cue==='quack'||cue==='hurt';
      const signal=cue==='wing'?filtered*Math.max(0,Math.sin(t*39)):cue==='step'||cue==='hurt'?filtered*.65+Math.sin(phase)*.13:harmonic*(rough?.60:.88)+filtered*(rough?.50:.10);
      data[i]=clamp(signal*env,-.85,.85);
    }
    this.buffers.set(key,buffer);return buffer;
  }
  private release(voice:Voice){if(!this.voices.delete(voice))return;voice.source.disconnect();for(const n of voice.nodes)n.disconnect();}
  private stop(voice:Voice){try{voice.source.stop();}catch{}this.release(voice);}
  silence(){for(const voice of this.voices)this.stop(voice);}
  dispose(){this.disposed=true;this.abort.abort();this.silence();this.heard.clear();this.buffers.clear();}

  update(animals:readonly AnimalState[],listener:Vec2,quiet:boolean,inVehicle:boolean,dialogue:boolean,listenerAltitude=0):void {
    if(this.disposed)return;
    this.listenerY=listenerAltitude;
    const now=this.context.currentTime;if(quiet)this.silence();
    for(const a of animals){
      const d=ANIMAL_SPECIES[a.speciesId],distance=Math.hypot(a.x-listener.x,a.z-listener.z,a.y-this.listenerY),previous=this.heard.get(a.id);
      const item:Heard=previous??{mode:a.mode,health:a.health,gait:a.gait,next:now+4+a.variant*3.7,seen:now};
      const alive=a.health>0,threat=a.mode==='windup'||a.mode==='attack'||a.mode==='threaten';
      if(!quiet&&distance<48){
        if(previous&&a.health<previous.health){
          this.play('hurt',a,listener,.10+(d.mass>25?.06:0),true,inVehicle,dialogue,d.height<.45?1.7:d.height>1.5?.7:1);
          if(alive&&d.mass>3)this.play(this.cue(a,true),a,listener,.11,true,inVehicle,dialogue,1.18);
          item.next=now+12;
        }else if(alive&&threat&&previous?.mode!==a.mode){
          this.play(this.cue(a,true),a,listener,a.mode==='windup'?.32:.21,true,inVehicle,dialogue);item.next=now+5;
        }else if(alive&&a.mode==='fly'&&previous&&previous.mode!=='fly'&&distance<22){
          this.play('wing',a,listener,.13,false,inVehicle,dialogue,d.height<.5?1.4:.8);
        }else if(alive&&!threat&&now>=item.next&&now>=this.nextAmbient&&distance<34&&!dialogue){
          if(!['fish','snake','mouse','rat','rabbit','squirrel','bat'].includes(a.speciesId)){
            this.play(this.cue(a,false),a,listener,.10,false,inVehicle,dialogue);this.nextAmbient=now+3.5+a.variant*.7;
          }item.next=now+19+a.variant*7;
        }
        if(alive&&a.y<.25&&a.speed>.4&&d.mass>12&&distance<10&&Math.floor(a.gait*2)!==Math.floor(item.gait*2))
          this.play('step',a,listener,.035+Math.min(.07,d.mass*.0001),false,inVehicle,dialogue,d.mass>100?.65:1.2);
      }
      item.mode=a.mode;item.health=a.health;item.gait=a.gait;item.seen=now;this.heard.set(a.id,item);
    }
    if(this.heard.size>350)for(const [id,item]of this.heard)if(now-item.seen>30)this.heard.delete(id);
  }
  private cue(a:AnimalState,threat:boolean):Cue {
    const id=a.speciesId,family=ANIMAL_SPECIES[id].family;
    if(id==='gull')return 'gull';if(id==='crow')return 'crow';if(id==='goose'||id==='swan')return 'honk';if(id==='duck')return 'quack';
    if(id==='wolf')return threat?'growl':'howl';if(id==='dog'||id==='coyote')return threat?'bark':'growl';if(id==='fox')return 'chatter';
    if(id==='cat')return threat?'chatter':'meow';if(id==='cattle')return 'moo';if(id==='sheep'||id==='goat')return 'bleat';
    if(id==='pig'||id==='boar'||id==='horse'||id==='deer')return 'grunt';if(id==='frog')return 'croak';
    if(family==='bird'||family==='wader')return 'chirp';return 'chatter';
  }
}
