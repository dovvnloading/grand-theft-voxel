import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const out='artifacts/sidewalk-flow';
await mkdir(out,{recursive:true});
const server=await createServer({base:'/',server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>console.error(e.message));
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/scripts/city-qa/sidewalk-flow.html');
  const app=page.locator('#app[data-tick]');
  await app.waitFor();
  const first=Number(await app.getAttribute('data-tick'));
  for(let i=0;i<=5;i++) {
    if(i) await page.keyboard.press('n');
    await page.locator('#app[data-tick="'+(first+i*240)+'"]').waitFor();
    if(i===0 || i===1 || i===2 || i===5){
      const frame=await page.screenshot();
      const variety=await page.evaluate(async bytes=>{
        const img=new Image(); img.src='data:image/png;base64,'+bytes; await img.decode();
        const ctx=new OffscreenCanvas(48,32).getContext('2d');
        ctx.drawImage(img,380,210,520,300,0,0,48,32);
        const rgba=ctx.getImageData(0,0,48,32).data, colors=new Set();
        for(let k=0;k<rgba.length;k+=4) colors.add((rgba[k]>>3)*1024+(rgba[k+1]>>3)*32+(rgba[k+2]>>3));
        return colors.size;
      },frame.toString('base64'));
      assert.ok(variety>12,'blank city frame');
      await writeFile(out+'/'+(i*4)+'s.png',frame);
    }
  }
  const passed=Number(await app.getAttribute('data-passed')), nearest=Number(await app.getAttribute('data-nearest'));
  const wait=Number(await app.getAttribute('data-wait'));
  console.log('Longest continuous standstill: '+wait.toFixed(2)+' s.');
  console.log('Low Ward, 20 seconds: '+passed+'/8 cleared the stationary resident; minimum center spacing '+nearest.toFixed(2)+' m.');
  assert.equal(passed,8); assert.ok(nearest>1.22); assert.ok(wait<1.8);
} finally { await browser?.close(); await server.close(); }
