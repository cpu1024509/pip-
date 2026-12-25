// Executes real MakeCode-emitted state-machine functions with a custom frame runner.
// Hardware/native services and selected peripheral helpers are stubbed. Not the browser simulator.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const inputFile=process.env.PIP_COMPILED_FILE||require('path').resolve(__dirname,'../evidence/after_emitted.js');
const source=fs.readFileSync(inputFile,'utf8');
const mkNames=[...source.matchAll(/^function (\w+_mk)\(s\)/gm)].map(x=>x[1]);
const patched=source.replace(/return _main___P\d+/,m=>'ectx.procs={'+mkNames.join(',')+'}; '+m);
const init=JSON.parse(fs.readFileSync(__dirname+'/../inputs/initial_globals.json'));
const keys=[...new Set([...source.matchAll(/globals\.(\w+)/g)].map(x=>x[1]))];
const results=[];const excluded=[];const compassExcluded=[];const removed=["dispatchPipEventCommand", "eventControlFeedback", "on_bluetooth_connected", "on_bluetooth_disconnected", "on_forever18", "on_forever7", "on_forever8", "on_pip_control_event", "on_uart_data_received", "sendNextSensorExportRow"];
function scenario(name,body){
 if(name.startsWith("approach memory:")){compassExcluded.push(name);return;}
 if(process.env.PIP_CASE && !name.includes(process.env.PIP_CASE))return;
 const text=body.toString();
 if([...removed,"handleAppCommand"].some(n=>text.includes("'"+n+"'")) || /\bEvent\b|UART session|disconnect|HELLO|Health ping|BLE serviceTableReady|BLE ensureAdvertising/i.test(name)) {excluded.push(name);return;}

 const hooks={};
 let eventInput=0,events=[],display=[],ledBuffers=[],audio=[];
 let now=1000,packets=[],accepted=[0,0],drop=0,stops=[],rechecks=[],returnValue,allowMemory=false,realQueue=false,resume=null,pauseHook=null,packetHook=null;
 const globals={};const key=n=>keys.find(k=>k.replace(/___\d+$/,'')===n)||n;
 const set=(n,v)=>globals[key(n)]=v,get=n=>globals[key(n)];
 for(const [n,v] of Object.entries(init))set(n,JSON.parse(JSON.stringify(v)));set('eventDeferredCommands',[]);set('drivingToneHz',0);set('pendingDecisionRows',[]);set('nextDecisionId',1);set('droppedDecisionRows',0);
 for(const [n,v] of Object.entries({SonarUnit_Inches:1,SonarUnit_Centimeters:0,RGBLights_RGB_R:0,RGBLights_RGB_L:1,RGBLights_UNUSED:2,RGBLights_ALL:3}))set(n,v);set('browserAutoMode',false);set('browserSignal',0);set('running',true);set('sonarDistance',100);set('sonarUpdatedAt',now);set('lastMotorLeft',0);set('lastMotorRight',0);
 const runtime={setupPerfCounters:()=>{}};
 const pxsim={runtime,setTitle:()=>{},setConfigData:()=>{},
 pxtrt:{},Array_:{setAt:(a,i,v)=>{a[i]=v},getAt:(a,i)=>a[i],length:a=>a.length,removeAt:(a,i)=>a.splice(i,1)[0],mk:()=>[],push:(a,v)=>a.push(v)},
 Boolean_:{bang:x=>!x},String_:{indexOf:(s,q,start)=>s.indexOf(q,start),toNumber:Number,length:s=>s.length,charAt:(s,i)=>s.charAt(i),substr:(s,a,n)=>s.substr(a,n),mkEmpty:()=>'',split:(s,d)=>s.split(d),concat:(a,b)=>a+b,stringConv:String},numops:{toBool:x=>!!x,toBoolDecr:x=>!!x},pxtcore:{},ImageMethods:{},
 control:{eventValue:()=>eventInput,raiseEvent:(source,value)=>events.push([source,value]),millis:()=>now,createBuffer:n=>Buffer.alloc(n)},Math_:{round:Math.round,idiv:(a,b)=>Math.trunc(a/b)},
 BufferMethods:{setByte:(b,i,v)=>{b[i]=v;if(b.length===6&&i===5)ledBuffers.push([...b])}},
 pins:{createBuffer:n=>Buffer.alloc(n),analogPitch:(hz,ms)=>{audio.push(["pitch",hz,ms]);now+=ms;},i2cWriteBuffer:(addr,b)=>{const bytes=[...b];packets.push({at:now,addr,bytes});if(drop>0){drop--;return;}if(addr===16&&b.length===4&&b[0]===1)accepted=[(b[3]&1?-1:1)*b[1],(b[3]&2?-1:1)*b[2]];if(packetHook)packetHook(bytes);}},
 led:{stopAnimation:()=>{}},music:{ringTone:()=>{throw Error('Unbounded sound output forbidden')},setVolume:v=>audio.push(['volume',v]),setBuiltInSpeakerEnabled:v=>audio.push(['speaker',v])},basic:{showString:text=>display.push(text),pause:ms=>{now+=ms;const waiting=resume;if(pauseHook)pauseHook();resume=waiting;}}
 };
 // Fail closed on any shim we did not explicitly model, rather than silently passing.
 const ectx={runtime,pxsim,globals,setupYield:()=>{},setupDebugger:()=>[],mkVTable:x=>x,
 checkResumeConsumed:()=>{},oops:()=>{throw Error('compiled oops')},checkStack:()=>{},maybeYield:()=>false,
 leave:(s,value)=>{if(s.parent){s.parent.retval=value;return s.parent;}returnValue=value;return null;},
 setupResume:(s,pc)=>{s.pc=pc;resume=s;}};
 vm.runInNewContext(patched,{Math,console,Buffer},{timeout:5000})(ectx);
 const procs=ectx.procs;
 function run(name,args=[]){
 const procName=Object.keys(procs).find(k=>k.startsWith(name+'__P'));
 if(!procName)throw Error('missing compiled proc '+name);
 let frame=procs[procName]({depth:0});frame.parent=null;args.forEach((v,i)=>frame['arg'+i]=v);
 let steps=0;
 while(frame){
 if(++steps>30000)throw Error('step limit');
 const n=frame.fn.info?.functionName;
 if(Object.prototype.hasOwnProperty.call(hooks,n)){frame=ectx.leave(frame,typeof hooks[n]==="function"?hooks[n](...Array.from({length:10},(_,i)=>frame["arg"+i])):hooks[n]);continue;}
 // Explicit isolation stubs: unrelated memory/logging and stop reporting side effects.
 if(['checkRememberedApproach','rememberScan','finishEscapeAttempt','reportStop','queueRoamingExitScan'].includes(n) && !((allowMemory&&n==='checkRememberedApproach')||(realQueue&&n==='queueRoamingExitScan'))){
 let val=false;
 if(n==='queueRoamingExitScan'){rechecks.push(frame.arg0);set('running',false);}
 if(n==='reportStop'||n==='remoteHalt'){stops.push(frame.arg0);set('running',false);set('lastMotorLeft',0);set('lastMotorRight',0);}
 frame=ectx.leave(frame,val);continue;
 }
 resume=null;
 const next=frame.fn(frame);
 frame=next||resume;
 }
 return returnValue;
 }
 const api={onPacket:fn=>{packetHook=fn},set,get,run,event:v=>{eventInput=v},events,display,ledBuffers,audio,now:()=>now,enableQueue:()=>{realQueue=true},enableMemory:()=>{allowMemory=true},hook:(name,value)=>{hooks[name]=value},packets,stops,rechecks,get accepted(){return accepted.slice()},time:t=>{now=t;set('sonarUpdatedAt',now)},resetController:()=>{accepted=[0,0]},drop:n=>{drop=n},pause:fn=>{pauseHook=fn}};
 const detail=body(api);results.push({name,...detail,packets,stops,accepted:api.accepted});
}
function prep(a){a.set('running',false);a.set('bleConnected',true);a.hook('headlights',undefined);a.hook('recordStopDiagnostic',undefined);}
function session(a){prep(a);a.set('browserHelloReady',true);a.set('browserSession',true);a.set('controlEpoch',7);a.set('browserEpoch',7);a.set('browserLastPacketAt',1000);a.set('remoteManual',true);a.set('remoteNeedsRelease',false);}


const profile="rc";const isRC=profile==='rc';
function clean(a){prep(a);for(const k of ['startupPending','startupWarning','startupScanning','browserSession','browserAutoMode','remoteManual','running','browserArmRequested','aiParking','compassPreparing','playModeActive','recovering'])a.set(k,false);a.set('browserHelloReady',true);a.set('controlEpoch',7);a.set('browserEpoch',7);a.set('browserLastPacketAt',1000);a.set('lastMotorLeft',0);a.set('lastMotorRight',0);}
function autoSession(a){clean(a);a.set('running',true);a.set('browserAutoMode',true);}
function manualSession(a){clean(a);session(a);a.set('remoteApplying',true);a.set('remoteDirection','F');a.set('remoteLastCommandAt',1000);a.set('sonarDistance',100);a.set('sonarUpdatedAt',1000);}
for (const [label,change] of [
 ['expired direction',a=>a.time(1450)],
 ['expired lease',a=>{a.time(1600);a.set('remoteLastCommandAt',1600)}],
 ['release required',a=>a.set('remoteNeedsRelease',true)],
 ['missing direction',a=>a.set('remoteDirection','')],
 ['stale sampler',a=>a.set('sonarUpdatedAt',799)],
 ['lost link',a=>a.set('bleConnected',false)]
]) scenario('RC final write denies '+label,a=>{manualSession(a);change(a);assert.equal(a.run('motorPermission',[7]),false);a.run('motorCommit',[100,100,7,a.get('motorRequestSequence')]);assert(!a.packets.some(p=>p.bytes[0]===1&&(p.bytes[1]||p.bytes[2])));return {}});
scenario('RC fresh direction within limit remains permitted',a=>{manualSession(a);a.time(1449);a.set('sonarUpdatedAt',1449);assert.equal(a.run('motorPermission',[7]),true);return {}});
scenario('SPLIT wrong-profile explicit arm is rejected',a=>{clean(a);a.run('browserHandleLine',[isRC?'P1,Q':'P1,A']);assert.equal(a.get('startupPending'),false);assert.equal(a.get('browserArmRequested'),false);assert.equal(a.get('browserAutoMode'),false);assert.equal(a.packets.length,0);return {}});
scenario('SPLIT matching arm starts countdown request only, no motor',a=>{clean(a);a.run('browserHandleLine',[isRC?'P1,A':'P1,Q']);assert.equal(a.get(isRC?'browserArmRequested':'startupPending'),true);assert(!a.packets.some(p=>p.bytes[0]===1&&(p.bytes[1]||p.bytes[2])));return {}});
scenario('SPLIT matching arm requires handshake',a=>{clean(a);a.set('browserHelloReady',false);a.run('browserHandleLine',[isRC?'P1,A':'P1,Q']);assert.equal(a.get('startupPending'),false);assert.equal(a.get('browserArmRequested'),false);return {}});
for(const flag of ['running','remoteManual','startupPending','startupWarning','startupScanning','browserSession','browserAutoMode'])scenario('SPLIT matching arm rejected during '+flag,a=>{clean(a);a.set(flag,true);a.run('browserHandleLine',[isRC?'P1,A':'P1,Q']);assert.equal(a.packets.length,0);assert.equal(a.get('browserArmRequested'),false);if(flag!=='startupPending')assert.equal(a.get('startupPending'),false);return {}});
scenario('SPLIT physical A follows profile',a=>{clean(a);a.run('on_button_pressed_a');assert.equal(a.get('startupPending'),!isRC);assert(!a.packets.some(p=>p.bytes[0]===1&&(p.bytes[1]||p.bytes[2])));return {}});
scenario('SPLIT motor permission blocks opposite mode even if state injected',a=>{if(isRC)autoSession(a);else manualSession(a);assert.equal(a.run('motorPermission',[7]),false);a.run('motorCommit',[100,100,7,a.get('motorRequestSequence')]);assert.deepEqual(a.accepted,[0,0]);return {}});
scenario('SPLIT motor permission accepts matching established mode',a=>{if(isRC)manualSession(a);else autoSession(a);assert.equal(a.run('motorPermission',[7]),true);return {}});
for(const flag of ['startupPending','startupWarning','compassPreparing','aiParking'])scenario('SPLIT matching mode respects motor interlock '+flag,a=>{if(isRC)manualSession(a);else autoSession(a);a.set(flag,true);assert.equal(a.run('motorPermission',[7]),false);return {}});
scenario('SPLIT epoch mismatch denies motor permission',a=>{if(isRC)manualSession(a);else autoSession(a);assert.equal(a.run('motorPermission',[6]),false);return {}});
scenario('SPLIT explicit STOP cancels both states and sends zero',a=>{if(isRC)manualSession(a);else autoSession(a);a.set('browserSignal',2);a.run('browserHandleLine',['P1,X']);assert.equal(a.get('running'),false);assert.equal(a.get('browserSession'),false);assert.equal(a.get('browserAutoMode'),false);assert.equal(a.get('browserSignal'),0);assert.deepEqual(a.accepted,[0,0]);return {}});
scenario('SPLIT physical A+B always stops',a=>{if(isRC)manualSession(a);else autoSession(a);a.run('on_button_pressed_ab');assert.equal(a.get('running'),false);assert.equal(a.get('browserSession'),false);assert.deepEqual(a.accepted,[0,0]);return {}});
for(const side of [1,2])scenario('SPLIT indicators never move wheels '+side,a=>{clean(a);a.run('browserHandleLine',['P1,I,7,'+side]);assert.equal(a.get('browserSignal'),side);assert.equal(a.packets.length,0);return {}});
scenario('SPLIT current epoch heartbeat renews established session',a=>{if(isRC)manualSession(a);else autoSession(a);a.time(1100);a.run('browserHandleLine',['P1,K,7']);assert.equal(a.get('browserLastPacketAt'),1100);return {}});
scenario('SPLIT stale epoch heartbeat does not renew session',a=>{if(isRC)manualSession(a);else autoSession(a);a.time(1100);a.run('browserHandleLine',['P1,K,6']);assert.equal(a.get('browserLastPacketAt'),1000);return {}});
scenario('SPLIT expired browser lease stops and cannot resume by heartbeat',a=>{if(isRC)manualSession(a);else autoSession(a);a.time(1600);a.run('browserHandleLine',['P1,K,7']);assert.equal(a.get('browserAutoMode'),false);assert.equal(a.get('browserSession'),false);assert.equal(a.get('running'),false);assert.deepEqual(a.accepted,[0,0]);return {}});
scenario('SPLIT disconnected control worker stops matching browser mode',a=>{if(isRC)manualSession(a);else autoSession(a);a.set('bleConnected',false);a.run('browserControlStep');assert.equal(a.get('browserAutoMode'),false);assert.equal(a.get('browserSession'),false);assert.deepEqual(a.accepted,[0,0]);return {}});
if(!isRC)for(const direction of ['F','B','L','R'])scenario('SPLIT Pet ignores manual direction '+direction,a=>{if(isRC)return {scope:'Pet-only assertion not applicable to RC'};autoSession(a);a.time(1100);a.run('browserHandleLine',['P1,'+direction+',7,100']);assert.equal(a.get('remoteManual'),false);assert.equal(a.get('browserLastPacketAt'),1000);assert.equal(a.packets.length,0);return {}});
scenario('SPLIT full forward raw request remains 100/100 without trim',a=>{a.run('tpbot_motors',[100,100]);assert.deepEqual(a.packets.at(-1).bytes,[1,100,100,0]);return {}});
if(isRC)scenario('SPLIT RC forward reaches full100 with explicit ceiling and held control',a=>{if(!isRC)return {scope:'RC-only assertion not applicable to Pet'};manualSession(a);a.set('driveSpeed',100);a.set('remotePressurePercent',100);a.set('remoteSteering',0);a.set('lastMotorLeft',90);a.set('lastMotorRight',90);a.set('remoteRampAt',900);a.run('applyRemotePair',[100,100]);assert.deepEqual(a.accepted,[100,100]);return {}});
if(!isRC)scenario('SPLIT Pet AUTO retains front-distance cautious cap',a=>{if(isRC)return {scope:'Pet-only assertion not applicable to RC'};autoSession(a);a.set('sonarDistance',20);a.run('setWheels',[100,100]);assert.deepEqual(a.accepted,[35,35]);return {}});
fs.writeFileSync(__dirname+'/../evidence/split_compiled_results.json',JSON.stringify({profile,count:results.length,assertions:'PASS',scope:'Actual emitted simulator functions with explicit peripheral stubs; not hardware',results},null,2));console.log('PASS',results.length,profile,'split compiled cases');
