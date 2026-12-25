const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const results=[];
 try {
 async function setup(mode){
  const page=await browser.newPage();await page.clock.install();
  await page.addInitScript(mode=>{
   window.__stats={connect:0,service:0,disconnect:0,writes:[],notify:0};
   const stats=window.__stats;let onDisconnect;
   const tx={uuid:'6e400002-b5a3-f393-e0a9-e50e24dcca9e',properties:{write:true},writeValueWithResponse:async b=>stats.writes.push(new TextDecoder().decode(b))};
   const nt={uuid:'6e400003-b5a3-f393-e0a9-e50e24dcca9e',properties:{notify:true},addEventListener:()=>{},removeEventListener:()=>{},startNotifications:()=>{stats.notify++;return mode==='notificationsHang'?new Promise(()=>{}):Promise.resolve();}};
   const server={getPrimaryService:async()=>{stats.service++;if(mode==='serviceError')throw new Error('UART service unavailable');return {getCharacteristics:async()=>[tx,nt]};}};
   const d={name:'BBC micro:bit [Test]',addEventListener:(e,fn)=>onDisconnect=fn,removeEventListener:()=>onDisconnect=null,gatt:{connected:false,connect:()=>{stats.connect++;if(mode==='linkHang'||mode==='late')return new Promise(r=>window.__resolve=()=>{d.gatt.connected=true;r(server);});d.gatt.connected=true;return Promise.resolve(server);},disconnect:()=>{stats.disconnect++;d.gatt.connected=false;if(onDisconnect)onDisconnect();}}};
   window.__gattDevice=d;
   Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async()=>d}});
  },mode);
  await page.goto('file://'+(process.env.PIP_TEST_HTML||path.resolve(__dirname,'../index.html')));await page.locator('#connect').click();
  return page;
 }
 let page=await setup('linkHang');await page.waitForFunction(()=>window.__stats.connect===1);await page.clock.fastForward(12010);
 await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('timed out'));
 assert(!(await page.locator('#connect').isDisabled()));assert(await page.locator('#arm').isDisabled());
 assert.equal(await page.evaluate(()=>window.__stats.connect),1);assert.equal(await page.evaluate(()=>window.__stats.writes.length),0);
 await page.clock.fastForward(60000);assert.equal(await page.evaluate(()=>window.__stats.connect),1);
 results.push('Hung GATT connect times out, disconnects, enables manual retry; no automatic retry/arm');await page.close();
 page=await setup('serviceError');await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('UART service unavailable'));
 assert(!(await page.locator('#connect').isDisabled()));assert.equal(await page.evaluate(()=>window.__stats.writes.length),0);
 results.push('Service discovery errors retain specific message, reset UI and do not arm');await page.close();
 page=await setup('notificationsHang');await page.waitForFunction(()=>window.__stats.notify===1);await page.clock.fastForward(12010);
 await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Enabling live telemetry timed out'));
 assert.equal(await page.evaluate(()=>window.__stats.writes.length),0);results.push('Notification enable timeout cannot start handshake or control');await page.close();
 page=await setup('late');await page.waitForFunction(()=>window.__stats.connect===1);assert.equal(await page.locator('#disconnect').innerText(),'Cancel');await page.locator('#disconnect').click();
 await page.evaluate(()=>window.__resolve());await page.clock.fastForward(13000);
 assert.equal(await page.evaluate(()=>window.__stats.service),0);assert.equal(await page.evaluate(()=>window.__stats.writes.length),0);assert(!(await page.locator('#connect').isDisabled()));assert((await page.locator('#notice').innerText()).includes('cancelled by you'));
 assert.equal(await page.evaluate(()=>window.__gattDevice.gatt.connected),false);
 assert.equal(await page.evaluate(()=>window.__stats.disconnect),2);
 results.push('Cancel closes late-opened GATT and invalidates attempt; late GATT completion cannot discover service, handshake, arm or overwrite cancellation');await page.close();
 page=await setup('normal');await page.waitForFunction(()=>window.__stats.writes.includes('P1,H\n'));await page.clock.fastForward(5010);
 await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('did not reply within 5 seconds'));
 assert(!(await page.locator('#connect').isDisabled()));assert(await page.locator('#arm').isDisabled());
 results.push('Missing firmware reply times out separately and leaves controls disarmed');await page.close();
 fs.writeFileSync(path.resolve(__dirname,'../evidence/connection_failure_results.json'),JSON.stringify({status:'PASS',count:results.length,results,scope:'Headless Chromium with mocked Bluetooth and controlled timers. Not real OS/pairing/radio validation.'},null,2));console.log('PASS',results.length,'connection-failure scenarios');
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
