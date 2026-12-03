import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { sidewalkSheet } from './sidewalk-sheet.mjs';
import { createServer } from 'vite';

const book = JSON.parse(await readFile('game/sidewalk-dialogue.json','utf8'));
const cast = JSON.parse(await readFile('game/pedestrian-dialogue.json','utf8'));
const scenes = [
  ['boots','clear','car'], ['groceries','rain'], ['muffler','clear'],
  ['quarter','fog'], ['poodle','snow'], ['band','clear'],
];
const out = 'artifacts/sidewalk-review';
await mkdir(out,{recursive:true});
const server = await createServer({base:'/',server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'});
let browser;
const results = [], failures = [];
try {
  await server.listen();
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  browser = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
  for (const [key,weather,vehicle] of scenes) {
    const speaker = cast.find(row=>row.key===key), expected = book.find(row=>row.key===key);
    const page = await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
    page.setDefaultTimeout(65000);
    const errors=[];
    page.on('console',msg=>{if(msg.type()==='error')console.error(key,msg.text().slice(0,240));});
    page.on('pageerror',e=>{errors.push(String(e));console.error(key,String(e));});
    try {
      await page.goto(origin+'/scripts/city-qa/sidewalk-review.html');
      await page.evaluate(async ({id,weather,vehicle})=>{
        const {WORLD}=await import('/game/world.ts');
        const {createGame,captureCheckpoint}=await import('/game/core/simulation.ts');
        const {serializeSave}=await import('/game/core/save.ts');
        const {clearFootSegment}=await import('/game/core/foot-navigation.ts');
        const {streetLineOfSight}=await import('/game/core/street-senses.ts');
        const {pointVehicleContact,vehicleContact,vehicleObstacleContact}=await import('/game/core/vehicle-footprint.ts');
        const state=createGame(WORLD), target=state.crowd.find(p=>p.id===id);
        const car=state.vehicles.find(item=>item.id==='starter');
        car.driver=vehicle?'player':null;
        state.player.vehicleId=vehicle?car.id:null;
        state.city.freeRoam=true;
        // Stage only a save and the selected weather. The normal game decides who speaks.
        let mark;
        for (const radius of (vehicle?[5.5,7.5,9.5]:[2.7,3.8,5])) {
          for (let i=0;i<16;i++) {
            const point={x:target.x+Math.sin(i*Math.PI/8)*radius,z:target.z+Math.cos(i*Math.PI/8)*radius};
            Object.assign(car,vehicle?point:{});
            if (!clearFootSegment(point,target,WORLD,.46) || !streetLineOfSight(state,target,vehicle?car:point,WORLD)) continue;
            if (vehicle && (WORLD.obstacles.some(o=>vehicleObstacleContact(car,o,.2)) ||
              state.crowd.some(p=>pointVehicleContact(p,.7,car)) || state.vehicles.some(v=>v!==car&&vehicleContact(v,car,.2)))) continue;
            if (!vehicle && state.crowd.some(p=>Math.hypot(p.x-point.x,p.z-point.z)<1.3)) continue;
            mark=point;break;
          }
          if(mark)break;
        }
        if (!mark) throw Error('No clear checkpoint by '+id);
        Object.assign(state.player,mark);
        if(vehicle)Object.assign(car,mark,{health:31,speed:0,vx:0,vz:0});
        captureCheckpoint(state,WORLD);
        localStorage.setItem('low-water:checkpoint:0',serializeSave(state));
        localStorage.setItem('low-water:settings:v1',JSON.stringify({weather,season:weather==='snow'?'winter':'autumn'}));

        // Passively observe buffers and tee the real game output after the master compressor.
        const labels=new WeakMap(), buffers=new WeakMap();
        const review=window.streetReview={heard:[],captions:[],checkpoint:mark};
        const {GameRenderer}=await import('/game/render/renderer.ts');
        const render=GameRenderer.prototype.render;
        GameRenderer.prototype.render=function(state,input,dt,alpha,attract,...rest){
          const result=render.call(this,state,input,dt,alpha,attract,...rest);
          if(attract || review.poster || Math.hypot(state.player.x-mark.x,state.player.z-mark.z)>25) return result;
          // Read the actual world canvas before WebGL discards the drawing buffer.
          const frame=document.createElement('canvas');
          frame.width=this.canvas.width;frame.height=this.canvas.height;
          frame.getContext('2d').drawImage(this.canvas,0,0);
          const sample=new OffscreenCanvas(64,40).getContext('2d');
          sample.drawImage(frame,frame.width*.2,frame.height*.2,frame.width*.6,frame.height*.55,0,0,64,40);
          const pixels=sample.getImageData(0,0,64,40).data,colors=new Set();
          for(let i=0;i<pixels.length;i+=4)colors.add((pixels[i]>>3)*1024+(pixels[i+1]>>3)*32+(pixels[i+2]>>3));
          review.palette=colors.size;
          if(colors.size>18) review.poster=frame.toDataURL('image/jpeg',.87).split(',')[1];
          return result;
        };
        const array=Response.prototype.arrayBuffer;
        Response.prototype.arrayBuffer=async function(...args){
          const data=await array.apply(this,args);
          const label=this.url.match(/\/audio\/pedestrians\/(sidewalk\/)?([^/]+)\.ogg/);
          if(label) labels.set(data,(label[1]??'')+label[2]);
          return data;
        };
        const decode=BaseAudioContext.prototype.decodeAudioData;
        BaseAudioContext.prototype.decodeAudioData=async function(data,...args){
          const buf=await decode.call(this,data,...args);
          if(labels.has(data))buffers.set(buf,labels.get(data));
          return buf;
        };
        let stream;
        const connect=AudioNode.prototype.connect;
        AudioNode.prototype.connect=function(dest,...args){
          const result=connect.call(this,dest,...args);
          if(!stream && dest===this.context.destination){
            stream=this.context.createMediaStreamDestination();
            connect.call(this,stream);
          }
          return result;
        };
        const start=AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start=function(...args){
          const label=buffers.get(this.buffer);
          if(label){
            review.heard.push(label);
            if(label.startsWith('sidewalk/') && !review.recording && stream){
              review.recording=label;
              review.duration=this.buffer.duration;
              const recorder=new MediaRecorder(stream.stream,{mimeType:'audio/webm;codecs=opus'});
              const parts=[];
              recorder.ondataavailable=e=>parts.push(e.data);
              recorder.onstop=async()=>{
                const reader=new FileReader();reader.onload=()=>{review.mix=reader.result.split(',')[1];};
                reader.readAsDataURL(new Blob(parts,{type:recorder.mimeType}));
              };
              recorder.start();
              this.addEventListener('ended',()=>{review.ended=true;recorder.stop();},{once:true});
            }
          }
          return start.apply(this,args);
        };
        await import('/game/main.ts');
        const subtitle=document.querySelector('#subtitle');
        new MutationObserver(()=>{
          if(!review.recording || review.ended || subtitle.hidden) return;
          const caption=subtitle.querySelector('#subtitle-text').textContent;
          if(caption && !review.captions.includes(caption)) review.captions.push(caption);
        }).observe(subtitle,{attributes:true,childList:true,characterData:true,subtree:true});
      },{id:speaker.pedestrian,weather,vehicle});
      await page.getByRole('button',{name:/CONTINUE.*LAST CHECKPOINT/i}).click();
      await page.waitForFunction(()=>window.streetReview.mix && window.streetReview.poster,null,{polling:100,timeout:85000});
      const {recording,mix,poster,duration,captions,palette}=await page.evaluate(()=>window.streetReview);
      const heardKey=recording.split('/').at(-1);
      assert.equal(heardKey,key,'Expected '+key+' but heard '+heardKey+' in '+weather);
      assert.ok(captions.includes(expected.text),key+' subtitle did not overlap the mix');
      assert.deepEqual(errors,[]);
      const recorded=Buffer.from(mix,'base64');
      const input=['-nostdin','-v','error','-i','pipe:0','-t',String(duration+.12)];
      const pcm=execFileSync('ffmpeg',[...input,'-ac','1','-ar','16000','-f','s16le','pipe:1'],{input:recorded});
      assert.ok(pcm.length/32000>=duration-.18,key+' truncated game mix');
      let peak=0;
      for(let i=0;i<pcm.length;i+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(i))/32768);
      assert.ok(peak>.007,key+' silent game mix');
      const audio=execFileSync('ffmpeg',[...input,'-c:a','libopus','-b:a','96k','-f','ogg','pipe:1'],{input:recorded});
      await writeFile(out+'/'+key+'.jpg',Buffer.from(poster,'base64'));
      await writeFile(out+'/'+key+'-mix.ogg',audio);
      results.push({key,when:expected.when,district:speaker.district,text:expected.text,voice:speaker.voice,peak,palette});
      console.log(key,expected.when,expected.text,'peak',peak);
    } catch(e) {
      console.error(key,await page.evaluate(()=>({heard:window.streetReview?.heard,recording:window.streetReview?.recording,
        captions:window.streetReview?.captions,palette:window.streetReview?.palette,ended:window.streetReview?.ended,
        mixBytes:window.streetReview?.mix?.length,checkpoint:window.streetReview?.checkpoint})).catch(()=>({})));
      failures.push(String(e));
    } finally {await page.close();}
  }
  await writeFile(out+'/review.json',JSON.stringify(results,null,2));
  assert.deepEqual(failures,[]);
  await writeFile(out+'/index.html',sidewalkSheet(results,cast,book));
} finally {await browser?.close();await server.close();}
