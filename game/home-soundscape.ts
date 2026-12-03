import { FURNITURE, HOME, type HomeRoom } from './safehouse';
import type { Vec2 } from './core/types';

const folder = (import.meta.env?.BASE_URL ?? './') + 'audio/safehouse/after-hours/';
const records = ['last-ferry-home', 'third-shift', 'channel-nine', 'deposit-slip'] as const;
const titles = ['Last Ferry Home', 'Third Shift', 'Nobody on Channel Nine', 'Deposit Slip'] as const;
const roomTone = { flat: 'fridge', garage: 'ballast' } as const;
const events = {
  radiator: {room:'flat', x:-7.6, z:-2, level:.36, min:14, jitter:22},
  sink: {room:'flat', x:1.64, z:-4.43, level:.23, min:8, jitter:18},
  neighbor: {room:'flat', x:-1.5, z:.3, level:.22, min:34, jitter:43},
  cooling: {room:'garage', x:0, z:-1.4, level:.38, min:6, jitter:13},
  drain: {room:'garage', x:-3.25, z:-2.94, level:.30, min:13, jitter:21},
  relay: {room:'garage', x:-4.7, z:.1, level:.28, min:32, jitter:34},
} as const;
type Cue = keyof typeof events;
type Sample = Cue | 'fridge' | 'ballast';
type Listener = Vec2 & {room: HomeRoom};
export type InteriorFrame = { listener:Listener; music:number; parked:boolean; speaking:boolean };

/** From downstairs the stair opening is the acoustic source of the upstairs radio. */
export function radioPerspective(listener:Listener) {
  const downstairs=listener.room==='garage';
  const source=downstairs ? HOME.garageStairs : FURNITURE.radio;
  const distance=Math.hypot(source.x-listener.x, source.z-listener.z);
  return { pan: Math.tanh((source.x-listener.x)/4)*.76,
    gain:(downstairs?.30:1.36)/(1+.105*distance),
    cutoff:(downstairs?1400:6500)/(1+distance*(downstairs?.08:.06)) };
}

/** One short stereo impulse per room, shared by all the physical sources in that room. */
function reflections(ctx:AudioContext, room:HomeRoom):AudioBuffer {
  const concrete=room==='garage', size=Math.ceil(ctx.sampleRate*(concrete?.65:.24));
  const buffer=ctx.createBuffer(2,size,ctx.sampleRate);
  let seed=1998;
  for(let channel=0;channel<2;channel++) {
    const out=buffer.getChannelData(channel); let damped=0;
    for(let i=0;i<size;i++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      damped=.72*damped+.28*(seed/2147483648-1);
      if(i>ctx.sampleRate*.014) out[i]=damped*Math.exp(-7*i/size)*.08;
    }
    for(const [delay,gain] of [[.009,.65],[.017,.39],[.032,.26]]) {
      out[Math.round(ctx.sampleRate*(delay*(concrete?1.45:1)+channel*.0025))]+=gain;
    }
  }
  return buffer;
}

export class HomeSoundscape {
  private element=new Audio();
  private media:MediaElementAudioSourceNode;
  private radioFilter:BiquadFilterNode;
  private radioGain:GainNode;
  private radioPan:StereoPannerNode;
  private reverbs: Record<HomeRoom, { convolver: ConvolverNode; wet: GainNode; radio: ConvolverNode; radioWet: GainNode }>;
  private samples=new Map<Sample,AudioBuffer>();
  private pending=new Set<Sample>();
  private retry=new Map<Sample,number>();
  private abort=new AbortController();
  private room?:HomeRoom;
  private channels=new Map<Sample,{source:AudioBufferSourceNode;gain:GainNode;pan:StereoPannerNode}>();
  private times=new Map<Cue,number>();
  private coolingUntil=0;
  private parked=false;
  private index=0;
  private nextUpdate=0;
  private nextPlay=0;
  private failures=0;
  private musicOn=false;

  constructor(private ctx:AudioContext, private output:AudioNode, radioOutput: AudioNode) {
    this.element.preload='none';
    this.media=ctx.createMediaElementSource(this.element);
    this.radioFilter=ctx.createBiquadFilter(); this.radioFilter.type='lowpass'; this.radioFilter.Q.value=.59;
    this.radioGain=ctx.createGain(); this.radioGain.gain.value=0;
    this.radioPan=ctx.createStereoPanner();
    this.media.connect(this.radioFilter).connect(this.radioGain).connect(this.radioPan);
    this.radioPan.connect(radioOutput);
    const roomBus=(room:HomeRoom)=>{
      const convolver=ctx.createConvolver(), wet=ctx.createGain();
      const radio=ctx.createConvolver(), radioWet=ctx.createGain();
      radio.buffer=convolver.buffer=reflections(ctx,room);
      radioWet.gain.value=wet.gain.value=0;
      this.radioPan.connect(radio).connect(radioWet).connect(radioOutput);
      convolver.connect(wet).connect(output);
      return {convolver,wet,radio,radioWet};
    };
    this.reverbs={flat:roomBus('flat'),garage:roomBus('garage')};
    this.element.onended=()=>this.advance();
    this.element.onerror=()=>{
      if(!this.room || !this.musicOn) return;
      this.failures++;
      this.advance();
      this.nextPlay=this.ctx.currentTime+(this.failures>=records.length?60:2);
    };
  }

  tune() {
    this.advance();
    return titles[this.index];
  }

  private advance() {
    this.element.pause();
    this.index=(this.index+1)%records.length;
    this.element.removeAttribute('src');
    this.nextPlay=this.ctx.currentTime+.6;
  }

  private request(name:Sample) {
    if(this.samples.has(name)||this.pending.has(name)||this.ctx.currentTime<(this.retry.get(name)??0)) return;
    this.pending.add(name);
    void fetch(folder+name+'.ogg',{signal:this.abort.signal}).then(async r=>{
      if(!r.ok) throw Error(String(r.status));
      const decoded=await this.ctx.decodeAudioData(await r.arrayBuffer());
      if(!this.abort.signal.aborted) this.samples.set(name,decoded);
    }).catch(()=>this.retry.set(name,this.ctx.currentTime+30)).finally(()=>this.pending.delete(name));
  }

  private start(name:Sample, loop:boolean) {
    const buffer=this.samples.get(name);
    if(!buffer||this.channels.has(name)) return;
    const source=this.ctx.createBufferSource(),gain=this.ctx.createGain(),pan=this.ctx.createStereoPanner();
    source.buffer=buffer; source.loop=loop; gain.gain.value=0;
    source.connect(gain).connect(pan); pan.connect(this.output); pan.connect(this.reverbs[this.room!].convolver);
    this.channels.set(name,{source,gain,pan});
    source.onended=()=>{
      if(this.channels.get(name)?.source===source) this.channels.delete(name);
      source.disconnect();gain.disconnect();pan.disconnect();
    };
    if(!loop) source.playbackRate.value=.96+.08*Math.random();
    source.start(0,loop?Math.random()*buffer.duration:0);
  }

  private stopRoom() {
    const now=this.ctx.currentTime;
    for(const {source,gain} of this.channels.values()) {
      gain.gain.setTargetAtTime(0,now,.012); source.stop(now+.06);
    }
    this.channels.clear(); this.times.clear(); this.room=undefined;
  }

  pause() {
    if(!this.room && !this.musicOn) return;
    if(this.room) this.stopRoom();
    this.musicOn=false; this.element.pause(); this.radioGain.gain.value=0; this.nextUpdate=0;
  }

  update(frame:InteriorFrame) {
    const {listener,music,parked,speaking}=frame,now=this.ctx.currentTime;
    if(this.room===listener.room && now<this.nextUpdate) return;
    this.nextUpdate=now+.065;
    if(this.room!==listener.room) {
      this.stopRoom(); this.room=listener.room;
      const flat = this.room === 'flat' ? .12 : 0;
      const garage = this.room === 'garage' ? .28 : 0;
      this.reverbs.flat.wet.gain.setTargetAtTime(flat, now, .04);
      this.reverbs.flat.radioWet.gain.setTargetAtTime(flat, now, .04);
      this.reverbs.garage.wet.gain.setTargetAtTime(garage, now, .04);
      this.reverbs.garage.radioWet.gain.setTargetAtTime(garage, now, .04);
      for(const name of Object.keys(events) as Cue[]) if(events[name].room===this.room){
        this.times.set(name,now+1+Math.random()*events[name].min*.65);
      }
    }
    if(parked && !this.parked) this.coolingUntil=now+95;
    this.parked=parked;
    const tone=roomTone[this.room];
    this.request(tone); this.start(tone,true);
    for(const [name,due] of this.times) {
      if(name==='cooling' && (!parked||now>this.coolingUntil)) continue;
      if(now+.8>=due) this.request(name);
      if(now>=due && this.samples.has(name)) {
        this.start(name,false);
        this.times.set(name,now+events[name].min+Math.random()*events[name].jitter);
      }
    }
    for(const [name,voice] of this.channels) {
      const at=name==='fridge'?FURNITURE.fridge:name==='ballast'?FURNITURE.bench:events[name];
      const level=name==='fridge'?.115:name==='ballast'?.082:events[name].level;
      const distance=Math.hypot(at.x-listener.x,at.z-listener.z);
      voice.gain.gain.setTargetAtTime(level/(1+.16*distance),now,.045);
      voice.pan.pan.setTargetAtTime(.76*Math.tanh((at.x-listener.x)/4),now,.055);
    }
    const sound=radioPerspective(listener);
    this.musicOn=music>0;
    this.radioGain.gain.setTargetAtTime(sound.gain*music*(speaking?.35:1),now,.14);
    this.radioPan.pan.setTargetAtTime(sound.pan,now,.10);
    this.radioFilter.frequency.setTargetAtTime(sound.cutoff,now,.14);
    if(!this.musicOn){ if(!this.element.paused) this.element.pause(); return; }
    if(this.element.paused && now>=this.nextPlay) {
      this.nextPlay=now+2;
      if(!this.element.hasAttribute('src')) this.element.src=folder+records[this.index]+'.ogg';
      void this.element.play().then(()=>{this.failures=0}).catch(()=>{});
    }
  }

  dispose() {
    this.pause(); this.abort.abort(); this.element.onerror=null; this.element.onended=null;
    this.element.removeAttribute('src'); this.element.load();
    for(const node of [this.media,this.radioGain,this.radioFilter,this.radioPan]) node.disconnect();
    for(const {convolver,wet,radio,radioWet} of Object.values(this.reverbs)){
      convolver.disconnect(); wet.disconnect(); radio.disconnect(); radioWet.disconnect();
    }
    this.samples.clear();
  }
}
