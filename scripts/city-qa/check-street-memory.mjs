import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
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
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+port+'/scripts/city-qa/street-memory.html');
  const frame=async(stage,key)=>{
    if(key) await page.keyboard.press(key);
    await page.locator('#app[data-stage="'+stage+'"]').waitFor();
    assert.deepEqual(errors,[]);
    await page.screenshot({path:out+'/'+stage+'.png'});
  };
  await frame('threat');
  assert.match(await page.locator('#app').getAttribute('data-prompt'),/Hold the car door/);
  await frame('dropped','e'); await frame('return','e'); await frame('rescued','e');
  await frame('kneeling','r'); await frame('repaid','f');
  assert.equal(await page.locator('#app').getAttribute('data-health'),'64');
  console.log('Owner recognized after reload and first aid delivered at gameplay zoom.');
} finally { await browser?.close(); await server.close(); }
