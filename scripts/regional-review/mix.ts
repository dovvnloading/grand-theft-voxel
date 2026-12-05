/** Passively sample the real post-gain signals in the loopback regional review. */
type Channel={node:AudioNode;meter:AnalyserNode;asset?:()=>string};
const contexts=new WeakMap<AudioContext,Map<string,Channel>>();
export function observeRegionalMix(ctx:AudioContext,key:string,node:AudioNode,asset?:()=>string){
  if(!['localhost','127.0.0.1'].includes(location.hostname)||new URLSearchParams(location.search).get('review')!=='regional')return;
  let channels=contexts.get(ctx);
  if(!channels){
    channels=new Map();contexts.set(ctx,channels);
    const active=channels,buffer=new Float32Array(2048);
    const read=()=>{
      const levels:Record<string,number>={};
      for(const [key,{meter,asset}] of active){
        meter.getFloatTimeDomainData(buffer);
        let sum=0;for(const sample of buffer)sum+=sample*sample;
        const label=asset?.().split('/').pop()?.split('?')[0];
        levels[label?key+'/'+label:key]=Math.round(10*Math.log10(Math.max(1e-12,sum/buffer.length))*10)/10;
      }
      return levels;
    };
    Object.assign(window,{__REGIONAL_MIX__:{read,async sample(duration=8000){
      const period=80,frames:ReturnType<typeof read>[]=[];
      const until=performance.now()+Math.min(18000,Math.max(period,duration));
      do{frames.push(read());await new Promise(done=>setTimeout(done,period));}while(performance.now()<until);
      return frames;
    }}});
  }
  const previous=channels.get(key);if(previous){previous.node.disconnect(previous.meter);previous.meter.disconnect();}
  const meter=ctx.createAnalyser();meter.fftSize=2048;node.connect(meter);channels.set(key,{node,meter,asset});
}
