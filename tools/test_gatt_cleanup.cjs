const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const results=[];
 try {
 async function setup(mode='same'){
  const page=await browser.newPage();await page.clock.install();
  await page.addInitScript(mode=>{
   window.__pending=[];window.__writes=[];window.__stats=[];
   function make(id){
    const stats={id,connect:0,disconnect:0,service:0,connected:false};window.__stats.push(stats);
    let listener=null;
    const tx={uuid:'6e400002-b5a3-f393-e0a9-e50e24dcca9e',properties:{write:true},writeValueWithResponse:async b=>window.__writes.push({id,line:new TextDecoder().decode(b)})};
    const nt={uuid:'6e400003-b5a3-f393-e0a9-e50e24dcca9e',properties:{notify:true},addEventListener:()=>{},removeEventListener:()=>{},startNotifications:async()=>{}};
    const server={getPrimaryService:async()=>{stats.service++;return {getCharacteristics:async()=>[tx,nt]}}};
    const d={id,name:'BBC micro:bit '+id,addEventListener:(_,fn)=>{listener=fn},removeEventListener:()=>{listener=null},gatt:{get connected(){return stats.connected},connect:()=>{stats.connect++;return new Promise((resolve,reject)=>window.__pending.push({resolve:()=>{stats.connected=true;resolve(server)},reject:()=>reject(Error('Late native failure'))}))},disconnect:()=>{stats.disconnect++;stats.connected=false;if(listener)listener()}}};
    return d;
   }
   const a=make('pip-a'),b=mode==='different'?make('pip-b'):a;let chosen=0;
   Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async()=>++chosen===1?a:b}});
  },mode);
  await page.goto('file://'+path.resolve(__dirname,'../index.html'));await page.locator('#connect').click();await page.waitForFunction(()=>window.__pending.length===1);return page;
 }
 async function resolve(page,index,reject=false){await page.evaluate(async({index,reject})=>{window.__pending[index][reject?'reject':'resolve']();for(let i=0;i<20;i++)await Promise.resolve()},{index,reject})}
 async function retry(page){await page.locator('#connect').click();await page.waitForFunction(()=>window.__pending.length===2)}
 let page=await setup();await page.locator('#disconnect').click();await resolve(page,0);
 assert.deepEqual(await page.evaluate(()=>window.__stats.map(s=>[s.connected,s.disconnect,s.service])),[[false,2,0]]);assert.equal(await page.evaluate(()=>window.__writes.length),0);assert.match(await page.locator('#notice').innerText(),/cancelled by you/);results.push('Cancel then late success closes abandoned link, does not handshake or overwrite cancellation');await page.close();
 page=await setup();await page.clock.fastForward(12010);await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('timed out'));await resolve(page,0);
 assert.deepEqual(await page.evaluate(()=>window.__stats.map(s=>[s.connected,s.disconnect,s.service])),[[false,2,0]]);assert.equal(await page.evaluate(()=>window.__writes.length),0);assert.match(await page.locator('#notice').innerText(),/timed out/);results.push('Timeout then late success closes abandoned link without retry or arm');await page.close();
 page=await setup();await page.locator('#disconnect').click();await retry(page);await resolve(page,0);
 assert.equal(await page.evaluate(()=>window.__stats[0].disconnect),1);assert.equal(await page.evaluate(()=>window.__stats[0].service),0);await resolve(page,1);await page.waitForFunction(()=>window.__writes.some(x=>x.line==='P1,H\n'));
 assert.equal(await page.evaluate(()=>window.__stats[0].connected),true);assert.equal(await page.evaluate(()=>window.__stats[0].disconnect),1);assert.equal(await page.evaluate(()=>window.__stats[0].service),1);results.push('Old completion while newer same-device attempt is pending cannot disconnect the new owner');await page.close();
 page=await setup();await page.locator('#disconnect').click();await retry(page);await resolve(page,1);await page.waitForFunction(()=>window.__writes.some(x=>x.line==='P1,H\n'));await resolve(page,0);
 assert.equal(await page.evaluate(()=>window.__stats[0].disconnect),1);assert.equal(await page.evaluate(()=>window.__stats[0].connected),true);assert.equal(await page.evaluate(()=>window.__stats[0].service),1);assert.equal(await page.evaluate(()=>window.__writes.filter(x=>x.line==='P1,H\n').length),1);results.push('Old completion after newer same-device success cannot disconnect it or start a second handshake');await page.close();
 page=await setup();await page.locator('#disconnect').click();await retry(page);await page.locator('#disconnect').click();await resolve(page,0);await resolve(page,1);
 assert.deepEqual(await page.evaluate(()=>window.__stats.map(s=>[s.connected,s.disconnect,s.service])),[[false,4,0]]);assert.equal(await page.evaluate(()=>window.__writes.length),0);results.push('If both attempts are cancelled, both late completions are cleaned up');await page.close();
 page=await setup('different');await page.locator('#disconnect').click();await retry(page);await resolve(page,1);await page.waitForFunction(()=>window.__writes.some(x=>x.line==='P1,H\n'));await resolve(page,0);
 assert.deepEqual(await page.evaluate(()=>window.__stats.map(s=>[s.connected,s.disconnect,s.service])),[[false,2,0],[true,0,1]]);results.push('Old-device late completion closes only the old link while a different device stays connected');await page.close();
 page=await setup();await page.locator('#disconnect').click();await resolve(page,0,true);
 assert.equal(await page.evaluate(()=>window.__stats[0].disconnect),1);assert.equal(await page.evaluate(()=>window.__writes.length),0);assert.match(await page.locator('#notice').innerText(),/cancelled by you/);results.push('Late native rejection after Cancel stays handled and cannot restart control');await page.close();
 fs.writeFileSync(path.resolve(__dirname,'../evidence/gatt_cleanup_results.json'),JSON.stringify({status:'PASS',count:results.length,results,scope:'Chromium with mocked Bluetooth, native promise timing and controlled clock. Not real radio/OS validation.'},null,2));console.log('PASS',results.length,'GATT ownership cleanup cases');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
