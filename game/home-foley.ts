const sections = { keys: [0,1.45], latch: [1.65,1.05], shutter: [2.90,2.42], cabinet: [5.55,.91] } as const;
export type HomeFoleyCue = keyof typeof sections;

/** One small decoded reel feeds the same effects bus as footsteps and engine handling. */
export class HomeFoley {
  private buffer?: AudioBuffer;
  private abort = new AbortController();
  private active = new Set<AudioBufferSourceNode>();
  constructor(private context: AudioContext, private output: AudioNode, private menu: AudioNode) {
    if (!context.decodeAudioData) return;
    void fetch((import.meta.env?.BASE_URL ?? './')+'audio/safehouse/foley.ogg', {signal:this.abort.signal})
      .then(async r=>{ if(r.ok) { const b=await context.decodeAudioData(await r.arrayBuffer()); if(!this.abort.signal.aborted) this.buffer=b; } }).catch(()=>{});
  }
  play(cue:HomeFoleyCue) {
    if(!this.buffer) return;
    const [start,length]=sections[cue], node=this.context.createBufferSource();
    node.buffer=this.buffer; node.connect(cue === 'cabinet' ? this.menu : this.output); this.active.add(node);
    node.onended=()=>{ this.active.delete(node); node.disconnect(); };
    node.start(0,start,length);
  }
  silence(){ for(const n of this.active) n.stop(); this.active.clear(); }
  dispose(){ this.abort.abort(); this.silence(); this.buffer=undefined; }
}
