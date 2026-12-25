const {JSDOM}=require('jsdom'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{let clock=10000,notify,events={},timers=[],writes=[];const pad={id:'DualSense Wireless Controller',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))};let pads=[pad];
const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://localhost/',beforeParse(w){w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.Date.now=()=>clock;Object.defineProperty(w,'isSecureContext',{value:true});w.document.hasFocus=()=>true;w.setInterval=(fn,ms)=>{timers.push({fn,ms});return timers.length};w.setTimeout=()=>1;Object.defineProperty(w.navigator,'getGamepads',{value:()=>pads});const tx={uuid:'6e400002-b5a3-f393-e0a9-e50e24dcca9e',properties:{write:true},writeValueWithResponse:async b=>writes.push(new TextDecoder().decode(b))};const nt={uuid:'6e400003-b5a3-f393-e0a9-e50e24dcca9e',properties:{notify:true},addEventListener:(e,f)=>notify=f,removeEventListener:()=>{},startNotifications:async()=>{}};const dev={name:'BBC micro:bit',addEventListener:(e,f)=>events[e]=f,removeEventListener:e=>delete events[e],gatt:{connected:true,connect:async()=>({getPrimaryService:async()=>({getCharacteristics:async()=>[tx,nt]})}),disconnect:()=>{dev.gatt.connected=false;if(events.gattserverdisconnected)events.gattserverdisconnected()}}};Object.defineProperty(w.navigator,'bluetooth',{value:{requestDevice:async()=>dev}});}});const w=dom.window,$=id=>w.document.getElementById(id),flush=()=>new Promise(r=>setImmediate(r)),poll=()=>timers.filter(t=>t.ms===50).forEach(t=>t.fn()),press=(i,on=true)=>pad.buttons[i]={pressed:on,value:on?1:0},rx=(epoch,mode,speed=50,packed=2)=>{const b=new TextEncoder().encode(`T,2726,${epoch},${mode},64,0,0,${speed},${packed}\n`);notify({target:{value:new DataView(b.buffer)}})};let count=0;function check(name,fn){fn();count++;console.log('PASS',name)}
const beat=()=>timers.filter(t=>t.ms===100).forEach(t=>t.fn());
const click=async i=>{press(i);poll();await flush();press(i,false);poll();await flush()};

const isRC=true;
$('connect').click();await flush();await flush();check('Handshake never arms',()=>assert.deepEqual(writes,['P1,H\n']));
rx(7,'S');$('gamepadEnable').click();await flush();rx(8,'S');poll();
$('arm').click();await flush();check('Safe-area confirmation required',()=>assert(!writes.some(x=>/^P1,[AQ]\n$/.test(x))));
$('safe').checked=true;$('safe').dispatchEvent(new w.Event('change'));poll();await click(0);check('X arms only this firmware profile',()=>assert.equal(writes.at(-1),isRC?'P1,A\n':'P1,Q\n'));
rx(9,'C');beat();await flush();check('Countdown heartbeat stays live',()=>assert(writes.includes('P1,K,9\n')));
rx(9,isRC?'R':'A');poll();press(7);poll();beat();await flush();
check('Only RC trigger requests drive',()=>{if(isRC)assert(writes.includes('P1,F,9,100\n'));else assert(!writes.some(x=>/^P1,[FBLR],/.test(x)))});
await click(17);check('Touchpad STOP never switches project',()=>{assert.equal(writes.at(-1),'P1,X\n');assert($('driveSelection').textContent.startsWith(isRC?'RC only':'Pet only'))});
rx(9,'R');press(7,false);poll();press(7);poll();beat();await flush();
check('Old driving telemetry cannot release STOP latch',()=>{assert.equal(writes.at(-1),'P1,X\n');assert($('arm').disabled)});
check('Theme defaults dark',()=>assert.equal(w.document.documentElement.dataset.theme,'dark'));
$('theme').click();check('Light theme persists',()=>{assert.equal(w.document.documentElement.dataset.theme,'light');assert.equal(w.localStorage.getItem('pip.rc.theme.v1'),'light')});
$('theme').click();check('Dark mode can be restored',()=>assert.equal(w.document.documentElement.dataset.theme,'dark'));
press(7,false);poll();rx(10,'S');await click(0);check('Rearming remains fixed-profile',()=>assert.equal(writes.at(-1),isRC?'P1,A\n':'P1,Q\n'));
rx(11,'C');rx(11,isRC?'R':'A');poll();await click(14);check('Indicators stay independent of driving',()=>assert(writes.includes('P1,I,11,1\n')));
await click(1);check('Circle disarms',()=>assert.equal(writes.at(-1),'P1,X\n'));
rx(12,'S');await click(0);rx(13,'C');rx(13,isRC?'R':'A');poll();w.dispatchEvent(new w.Event('blur'));await flush();check('Focus loss disarms',()=>assert.equal(writes.at(-1),'P1,X\n'));
rx(14,'S');poll();await click(0);rx(15,'C');rx(15,isRC?'R':'A');poll();pads=[];poll();await flush();check('Controller loss disarms',()=>assert.equal(writes.at(-1),'P1,X\n'));
check('Wrong arm command was never sent',()=>assert(!writes.includes(isRC?'P1,Q\n':'P1,A\n')));
if(!isRC){w.dispatchEvent(new w.KeyboardEvent('keydown',{key:'w'}));await flush();check('Pet keyboard cannot drive',()=>assert(!writes.some(x=>/^P1,[FBLR],/.test(x))))}
dom.window.close();fs.writeFileSync(path.resolve(__dirname,'../evidence/split_page_results.json'),JSON.stringify({profile:isRC?'RC':'Pet',status:'PASS',count,scope:'jsdom with mocked Bluetooth/Gamepad; no physical test'},null,2));console.log('PASS',count,'split page cases');})().catch(e=>{console.error(e);process.exitCode=1});
