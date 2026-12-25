const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});const results=[];
 async function setup(mode){
  const page=await browser.newPage();await page.clock.install();
  await page.addInitScript(mode=>{
   localStorage.setItem('pip.rememberedBle.v1',JSON.stringify({enabled:true,id:'pip-A',name:'BBC micro:bit A'}));
   const stats=window.__s={get:0,chooser:0,connect:[],writes:[],disconnect:0};let rx,disc;
   const tx={uuid:'6e400002-b5a3-f393-e0a9-e50e24dcca9e',properties:{write:true},writeValueWithResponse:async b=>stats.writes.push(new TextDecoder().decode(b))};
   const nt={uuid:'6e400003-b5a3-f393-e0a9-e50e24dcca9e',properties:{notify:true},addEventListener:(_,f)=>rx=f,removeEventListener:()=>{},startNotifications:async()=>{}};
   const server={getPrimaryService:async()=>({getCharacteristics:async()=>[tx,nt]})};
   const d={id:'pip-A',name:'BBC micro:bit A',addEventListener:(_,f)=>disc=f,removeEventListener:()=>disc=null,gatt:{connected:false,connect:async()=>{stats.connect.push('pip-A');d.gatt.connected=true;return server},disconnect:()=>{d.gatt.connected=false;stats.disconnect++;if(disc)disc()}}};
   const other={id:'pip-B',name:'BBC micro:bit B',gatt:{connect:()=>{throw Error('Wrong device selected')}}};
   const api={requestDevice:async()=>{stats.chooser++;return d}};
   if(mode!=='unsupported')api.getDevices=()=>{stats.get++;return mode==='hang'?new Promise(r=>window.__resolveLookup=()=>r([d])):Promise.resolve(mode==='revoked'?[other]:[other,d])};
   Object.defineProperty(navigator,'bluetooth',{value:api});
   window.__emit=()=>{const b=new TextEncoder().encode('T,2726,7,S,64,0,0,50,2\n');rx({target:{value:new DataView(b.buffer)}})};
   window.__drop=()=>d.gatt.disconnect();
  },mode);
  await page.goto('file://'+path.resolve(__dirname,'../index.html'));return page;
 }
 let page=await setup('normal');await page.waitForFunction(()=>window.__s.writes.length>=2);assert.deepEqual(await page.evaluate(()=>window.__s.writes.slice(0,2)),['P1,X\n','P1,H\n']);assert.deepEqual(await page.evaluate(()=>window.__s.connect),['pip-A']);assert.equal(await page.evaluate(()=>window.__s.chooser),0);await page.evaluate(()=>window.__emit());assert(await page.locator('#arm').isDisabled());assert(await page.locator('[data-key=w]').isDisabled());assert.equal(await page.locator('#safe').isChecked(),false);results.push('Saved permission exact-ID connection bypasses chooser, STOP before HELLO, controls remain disarmed');await page.close();
 page=await setup('revoked');await page.waitForFunction(()=>document.querySelector('#rememberStatus').textContent.includes('not authorised'));assert.equal(await page.evaluate(()=>window.__s.connect.length),0);assert.equal(await page.evaluate(()=>window.__s.chooser),0);results.push('Revoked/missing saved permission never auto-selects another authorised board or opens chooser');await page.close();
 page=await setup('hang');await page.waitForFunction(()=>window.__s.get===1);await page.locator('.settings-drawer:not(.diagnostics-drawer) > summary').click();await page.locator('#forgetSaved').click();await page.evaluate(()=>window.__resolveLookup());await page.clock.fastForward(6000);assert.equal(await page.evaluate(()=>window.__s.connect.length),0);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pip.rememberedBle.v1')).enabled),false);results.push('Forgetting while lookup is pending prevents late connect');await page.close();
 page=await setup('normal');await page.waitForFunction(()=>window.__s.writes.includes('P1,H\n'));await page.evaluate(()=>{window.__emit();window.__drop()});await page.clock.fastForward(60000);assert.equal(await page.evaluate(()=>window.__s.connect.length),1);assert.equal(await page.evaluate(()=>window.__s.get),1);assert(!(await page.locator('#connect').isDisabled()));results.push('No reconnect loop or drive resumption after radio disconnect');await page.close();
 page=await setup('unsupported');await page.waitForFunction(()=>document.querySelector('#rememberStatus').textContent.includes('cannot reuse'));assert.equal(await page.evaluate(()=>window.__s.chooser),0);assert.equal(await page.evaluate(()=>window.__s.connect.length),0);results.push('Unsupported remembered-device API gives explicit manual browser-chooser fallback');await page.close();
 await browser.close();fs.writeFileSync(path.resolve(__dirname,'../evidence/remembered_browser_results.json'),JSON.stringify({status:'PASS',count:results.length,results,scope:'Real headless Chromium file-page UI with mocked Bluetooth permission/device/telemetry and controlled timers. No real browser permission persistence or PC pairing/radio validation.'},null,2));console.log('PASS',results.length,'Chromium remembered-connection cases');
})().catch(e=>{console.error(e);process.exitCode=1});
