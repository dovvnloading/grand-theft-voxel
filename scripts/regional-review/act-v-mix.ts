/** Visible, loopback-only evidence from the same buses the player hears. */
export function installActMix(context:AudioContext,voice:AudioNode,engine:AudioNode,street:AudioNode,scene:()=>string|undefined){
  if(!import.meta.env.DEV||!['act-v','act-vi','finale','early-leads'].includes(new URLSearchParams(location.search).get('mix')??''))return;
  const sources=[voice,engine,street].map(node=>{const a=context.createAnalyser();a.fftSize=2048;node.connect(a);return a;});
  const screen=document.createElement('output');screen.setAttribute('aria-label','Regional in-game audio measurement');
  Object.assign(screen.style,{position:'fixed',bottom:'4px',left:'8px',font:'11px monospace',color:'#ede7e3',background:'#28262e',zIndex:'30',pointerEvents:'none'});
  document.body.appendChild(screen);
  const data=new Float32Array(2048);let take='',rows:number[][]=[];
  function summary(){
    if(!rows.length)return;
    const vals=sources.map((_,i)=>{const v=rows.map(r=>r[i]).sort((a,b)=>a-b);return v[Math.floor(v.length/2)].toFixed(1);});
    screen.textContent=take+' · voiced samples '+rows.length+' · voice '+vals[0]+' / engine '+vals[1]+' / street '+vals[2]+' dBFS';
  }
  window.setInterval(()=>{
    const name=scene();if(!name || !(name.startsWith('av_') || name.startsWith('av6_') || name.startsWith('end_') || name.startsWith('witness_') || name.startsWith('m07_') || name==='friday_phone'))return;
    if(name!==take){take=name;rows=[];}
    const frame=sources.map(node=>{node.getFloatTimeDomainData(data);let p=0;for(const sample of data)p+=sample*sample;return 10*Math.log10(Math.max(1e-12,p/data.length));});
    if(frame[0]>-45){rows.push(frame);if(rows.length===1||rows.length%4===0)summary();}
  },80);
}
