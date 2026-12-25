const assert=require('assert'),G=require('../web/gamepad.js');let n=0;const test=(name,fn)=>{fn();console.log('PASS',name);n++};const pad=()=>({index:0,id:'DualSense mock',connected:true,mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))});const ctx={ready:true,focused:true};const rig=()=>{let p=pad(),c=new G.Controller();c.enable(p);c.update([p],ctx);return {p,c,tick:()=>c.update([p],ctx).find(a=>a.type==='direction')}};
test('Rejects unsupported mapping',()=>{let p=pad();p.mapping='';assert(!G.supported(p))});
test('R2 pressure and no L1 required',()=>{let a=rig();a.p.buttons[7].value=.5;assert.deepEqual(a.tick(),{type:'direction',direction:'F',power:50})});
test('L2 reverse pressure',()=>{let a=rig();a.p.buttons[6].value=.75;assert.equal(a.tick().direction,'B')});
test('Stick alone turns right',()=>{let a=rig();a.p.axes[0]=1;assert.equal(a.tick().direction,'R')});
test('Steering also works with held trigger',()=>{let a=rig();a.p.axes[0]=-1;a.p.buttons[7].value=.4;assert.equal(a.tick().direction,'F')});
test('Both triggers latch zero until both released',()=>{let a=rig();a.p.buttons[7].value=.9;a.tick();a.p.buttons[6].value=.1;assert.equal(a.tick().direction,'');a.p.buttons[6].value=0;assert.equal(a.tick().direction,'');a.p.buttons[7].value=0;a.tick();a.p.buttons[7].value=.9;assert.equal(a.tick().direction,'F')});
test('Neutral release required after arming',()=>{let p=pad(),c=new G.Controller();p.buttons[7].value=1;c.enable(p);assert.equal(c.update([p],ctx).at(-1).direction,'')});
test('Invalid trigger fails closed',()=>{let a=rig();a.p.buttons[7].value=NaN;assert.equal(a.c.update([a.p],ctx)[0].type,'stop');assert(!a.c.enabled)});
test('Controller loss stops and disables',()=>{let a=rig();assert.equal(a.c.update([],ctx)[0].type,'stop');assert(!a.c.enabled)});
test('Focus loss stops',()=>{let a=rig();assert.equal(a.c.update([a.p],{...ctx,focused:false})[0].type,'stop')});
test('Circle stop has priority',()=>{let a=rig();a.p.buttons[1].pressed=true;a.p.buttons[7].value=1;assert.equal(a.c.update([a.p],ctx)[0].type,'stop')});
test('Power quantisation bounded',()=>{for(let i=0;i<=100;i++){let r=G.command(0,i/100,0);assert(r.power>=0&&r.power<=100)}});
test('Stick left power and centre stop',()=>{let a=rig();a.p.axes[0]=-.5;assert.deepEqual(a.tick(),{type:'direction',direction:'L',power:50});a.p.axes[0]=0;assert.equal(a.tick().direction,'')});
test('Both triggers override deflected stick',()=>{let a=rig();a.p.axes[0]=1;a.p.buttons[7].value=.7;a.p.buttons[6].value=.7;assert.equal(a.tick().direction,'');a.p.buttons[7].value=0;a.p.buttons[6].value=0;assert.equal(a.tick().direction,'');a.p.axes[0]=0;a.tick();a.p.axes[0]=1;assert.equal(a.tick().direction,'R')});
test('Deflected stick at enable requires centring',()=>{let p=pad(),c=new G.Controller();p.axes[0]=1;c.enable(p);assert.equal(c.update([p],ctx).at(-1).direction,'');p.axes[0]=0;c.update([p],ctx);p.axes[0]=-1;assert.equal(c.update([p],ctx).at(-1).direction,'L')});
test('Square is stationary lighting edge, never drive',()=>{let a=rig();a.p.buttons[2].pressed=true;assert(a.c.update([a.p],ctx).some(x=>x.type==='light'&&x.control==='headlights'));assert(!a.c.update([a.p],ctx).some(x=>x.type==='light'))});
test('Triangle suppressed with a held trigger',()=>{let a=rig();a.p.buttons[7].value=1;a.p.buttons[3].pressed=true;assert(!a.c.update([a.p],ctx).some(x=>x.type==='light'))});

test('Steering curve is monotonic, bounded and symmetric with R2',()=>{let previous=0;for(let i=0;i<=100;i++){const right=G.command(i/100,.5,0),left=G.command(-i/100,.5,0);assert.equal(right.direction,'F');assert.equal(right.power,50);assert((right.steering||0)>=previous);assert((right.steering||0)<=65);assert.equal(left.steering||0,-(right.steering||0));previous=right.steering||0}});
test('Reverse trigger retains analog pressure while steering',()=>{const r=G.command(1,0,.4);assert.equal(r.direction,'B');assert.equal(r.power,40);assert.equal(r.steering,65)});
test('Trigger steering deadzone prevents centre jitter',()=>{assert(!G.command(.15,.5,0).steering);assert(!G.command(-.15,.5,0).steering)});
test('Changing stick at fixed throttle changes steering not pressure',()=>{const a=G.command(.5,.75,0),b=G.command(1,.75,0);assert.equal(a.power,b.power);assert(a.steering<b.steering)});
test('Curve wire formatter rejects invalid or pivot steering',()=>{const P=require('../web/core.js');for(const args of [[7,'F',100,91],[7,'F',100,NaN],[7,'R',100,45],[7,'B',100,Infinity]])assert.throws(()=>P.pressureCommand(...args));assert.equal(P.pressureCommand(7,'F',50,-45),'P1,F,7,50,-45')});

test('CAR full throttle with left and right stick never becomes a pivot or loses throttle',()=>{const a=rig();a.p.buttons[7].value=1;for(const x of [0,-.5,-1,0,.5,1,0]){a.p.axes[0]=x;const action=a.tick();assert.equal(action.direction,'F');assert.equal(action.power,100);assert(!a.c.requireNeutral)}a.p.buttons[7].value=0;assert.equal(a.tick().direction,'')});

test('D-pad left is edge-only indicator, not steering',()=>{const a=rig();a.p.buttons[14].pressed=true;let actions=a.c.update([a.p],ctx);assert.deepEqual(actions.find(x=>x.type==='indicator'),{type:'indicator',side:1});assert.equal(actions.at(-1).direction,'');assert(!a.c.update([a.p],ctx).some(x=>x.type==='indicator'))});
test('D-pad right indicator remains independent while driving',()=>{const a=rig();a.p.buttons[7].value=.5;a.p.buttons[15].pressed=true;const actions=a.c.update([a.p],ctx);assert.equal(actions.find(x=>x.type==='indicator').side,2);assert.equal(actions.at(-1).direction,'F');assert.equal(actions.at(-1).power,50)});
test('Opposite D-pad directions together do not toggle either signal',()=>{const a=rig();a.p.buttons[14].pressed=true;a.p.buttons[15].pressed=true;assert(!a.c.update([a.p],ctx).some(x=>x.type==='indicator'))});
test('Touchpad click overrides held throttle and resets neutral latch',()=>{const a=rig();a.p.buttons.push({pressed:false,value:0});a.p.buttons[7].value=1;a.tick();a.p.buttons[17].pressed=true;assert.deepEqual(a.c.update([a.p],ctx),[{type:'mode'}]);assert(a.c.requireNeutral);assert(!a.c.update([a.p],ctx).some(x=>x.type==='mode'));assert.equal(a.tick().direction,'')});
test('Circle overrides simultaneous touchpad and indicator',()=>{const a=rig();a.p.buttons[17]={pressed:true,value:1};a.p.buttons[14].pressed=true;a.p.buttons[1].pressed=true;assert.equal(a.c.update([a.p],ctx)[0].type,'stop')});
test('Touchpad mode switch works while AUTO rejects manual direction',()=>{const a=rig();a.p.buttons[17]={pressed:true,value:1};assert.deepEqual(a.c.update([a.p],{...ctx,ready:false}),[{type:'mode'}])});
test('Controller without touchpad button remains supported',()=>{const a=rig();assert(G.supported(a.p));assert(!a.c.update([a.p],ctx).some(x=>x.type==='mode'))});
console.log('TOTAL',n,'gamepad cases PASS');
