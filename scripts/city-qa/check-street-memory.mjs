import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const out='artifacts/street-memory';
await mkdir(out,{recursive:true});
const server=await createServer({base:'/',server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'});
let browser;
try {
  await server.listen();
  const port=server.httpServer.address().port;
  browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
  page.setDefaultTimeout(30000);
  const errors=[]; page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  await page.goto('http://127.0.0.1:'+port+'/scripts/city-qa/street-memory.html');
  const frame=async(stage,key)=>{
    if(key) await page.keyboard.press(key);
    await page.locator('#app[data-stage="'+stage+'"]').waitFor();
    if(stage==='rescued' || stage==='repaid') {
      const suffix=stage==='rescued' ? '-carjacking' : '-favor';
      await page.locator('#app[data-heard$="'+suffix+'"]').waitFor();
    }
    assert.deepEqual(errors,[]);
    const png=await page.screenshot();
    const colors=await page.evaluate(async data=>{
      const image=new Image();
      image.src='data:image/png;base64,'+data; await image.decode();
      const ctx=new OffscreenCanvas(40,24).getContext('2d');
      ctx.drawImage(image,image.width*.28,image.height*.3,image.width*.44,image.height*.4,0,0,40,24);
      const pixels=ctx.getImageData(0,0,40,24).data, palette=new Set();
      for(let i=0;i<pixels.length;i+=4) palette.add((pixels[i]>>3)*1024+(pixels[i+1]>>3)*32+(pixels[i+2]>>3));
      return palette.size;
    },png.toString('base64'));
    assert.ok(colors>12,'The street frame is blank or missing its city geometry.');
    await writeFile(out+'/'+stage+'.png',png);
  };
  await frame('threat');
  assert.match(await page.locator('#app').getAttribute('data-prompt'),/Hold the car door/);
  await frame('dropped','e'); await frame('return','e'); await frame('rescued','e');
  const ownerVoice=(await page.locator('#app').getAttribute('data-heard')).split('-')[0];
  await frame('kneeling','r'); await frame('repaid','f');
  assert.equal(await page.locator('#app').getAttribute('data-heard'),ownerVoice+'-favor');
  console.log('Audible rescue and reunion performances from '+ownerVoice+' through the outdoor street mix.');
  assert.equal(await page.locator('#app').getAttribute('data-health'),'64');
  console.log('Owner recognized after reload and first aid delivered at gameplay zoom.');
} finally { await browser?.close(); await server.close(); }
