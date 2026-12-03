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
        const review=window.streetReview={heard:[],peak:0,finished:false,captions:[],checkpoint:mark};
        const {PedestrianVoices}=await import('/game/pedestrian-voices.ts');
        const update=PedestrianVoices.prototype.update;
        let nextDiagnostic=0;
        PedestrianVoices.prototype.update=function(frame){
          if(performance.now()>=nextDiagnostic){
            nextDiagnostic=performance.now()+1000;
            const person=frame.crowd?.find(p=>p.id===id);
            review.frame={listener:frame.listener,rain:frame.rain,snow:frame.snowCover,inside:frame.inVehicle,
              speaking:frame.speaking,busy:frame.dialogueBusy,panic:!!frame.panic,pursuit:frame.pursuit,
              person:person&&[person.x,person.z,person.mode,person.post?.activity,person.encounter?.until]};
          }
          return update.call(this,frame);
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
        let stream, meter;
        const connect=AudioNode.prototype.connect;
        AudioNode.prototype.connect=function(dest,...args){
          const result=connect.call(this,dest,...args);
          if(!stream && dest===this.context.destination){
            stream=this.context.createMediaStreamDestination();meter=this.context.createAnalyser();
            connect.call(this,stream);connect.call(this,meter);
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
              const canvas=document.querySelector('canvas[aria-label="Live overhead view of Vesper Bay"]');
              const picture=canvas.captureStream(12);
              const tracks=new MediaStream([...picture.getVideoTracks(),...stream.stream.getAudioTracks()]);
              const recorder=new MediaRecorder(tracks,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:1100000});
              const parts=[];
              recorder.ondataavailable=e=>parts.push(e.data);
              recorder.onstop=async()=>{
                picture.getVideoTracks().forEach(track=>track.stop());
                const reader=new FileReader();reader.onload=()=>{review.mix=reader.result.split(',')[1];review.finished=true;};
                reader.readAsDataURL(new Blob(parts,{type:recorder.mimeType}));
              };
              const samples=new Float32Array(meter.fftSize);
              const measure=setInterval(()=>{
                meter.getFloatTimeDomainData(samples);
                for(const x of samples)review.peak=Math.max(review.peak,Math.abs(x));
                const caption=document.querySelector('#subtitle:not([hidden]) #subtitle-text')?.textContent;
                if(caption&&!review.captions.includes(caption))review.captions.push(caption);
              },40);
              recorder.start();
              this.addEventListener('ended',()=>{clearInterval(measure);recorder.stop();},{once:true});
            }
          }
          return start.apply(this,args);
        };
        await import('/game/main.ts');
      },{id:speaker.pedestrian,weather,vehicle});
      await page.getByRole('button',{name:/CONTINUE.*LAST CHECKPOINT/i}).click();
      await page.waitForFunction(()=>window.streetReview.recording,null,{polling:80});
      const heardKey=await page.evaluate(()=>window.streetReview.recording.split('/').at(-1));
      const heard=book.find(r=>r.key===heardKey);
      assert.equal(heardKey,key,'Expected '+key+' but heard '+heardKey+' in '+weather);
      await page.locator('#subtitle:not([hidden]) #subtitle-text').filter({hasText:expected.text}).waitFor();
      const jpg=await page.screenshot({type:'jpeg',quality:85});
      const palette=await page.evaluate(async b64=>{
        const image=new Image();image.src='data:image/jpeg;base64,'+b64;await image.decode();
        const ctx=new OffscreenCanvas(64,40).getContext('2d');
        ctx.drawImage(image,image.width*.2,image.height*.2,image.width*.6,image.height*.55,0,0,64,40);
        const pixels=ctx.getImageData(0,0,64,40).data,colors=new Set();
        for(let i=0;i<pixels.length;i+=4)colors.add((pixels[i]>>3)*1024+(pixels[i+1]>>3)*32+(pixels[i+2]>>3));
        return colors.size;
      },jpg.toString('base64'));
      assert.ok(palette>18,'Blank gameplay frame for '+key);
      await page.waitForFunction(()=>window.streetReview.finished,null,{polling:100});
      const {mix,peak,captions}=await page.evaluate(()=>window.streetReview);
      assert.ok(peak>.007 && peak<=1.001,key+' master peak '+peak);
      assert.ok(captions.includes(heard.text),key+' subtitle did not overlap the mix');
      assert.deepEqual(errors,[]);
      const movie=Buffer.from(mix,'base64');
      const rgb=execFileSync('ffmpeg',['-nostdin','-v','error','-i','pipe:0','-an','-t','2','-vf','fps=3,scale=48:30',
        '-f','rawvideo','-pix_fmt','rgb24','pipe:1'],{input:movie});
      let colors=0;
      for(let offset=0;offset+4320<=rgb.length;offset+=4320){
        const unique=new Set();
        for(let i=offset;i<offset+4320;i+=3)unique.add((rgb[i]>>3)*1024+(rgb[i+1]>>3)*32+(rgb[i+2]>>3));
        colors=Math.max(colors,unique.size);
      }
      assert.ok(colors>18,'Captured gameplay video has no readable street frame: '+key);
      await writeFile(out+'/'+key+'.jpg',jpg);
      await writeFile(out+'/'+key+'.webm',movie);
      results.push({key,when:heard.when,district:speaker.district,text:heard.text,voice:speaker.voice,peak,palette});
      console.log(key,heard.when,heard.text,'peak',peak);
    } catch(e) {
      console.error(key,await page.evaluate(()=>({heard:window.streetReview?.heard,recording:window.streetReview?.recording,
        captions:window.streetReview?.captions,frame:window.streetReview?.frame,checkpoint:window.streetReview?.checkpoint,menu:document.querySelector('#continue-btn')?.textContent})).catch(()=>({})));
      failures.push(String(e));
    } finally {await page.close();}
  }
  await writeFile(out+'/review.json',JSON.stringify(results,null,2));
  assert.deepEqual(failures,[]);
  await writeFile(out+'/index.html',sidewalkSheet(results,cast,book));
} finally {await browser?.close();await server.close();}
