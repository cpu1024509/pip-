// Functional equivalence against the pinned official V1 wheel encoder.
// No real I2C controller, wheels, radio, or acknowledgments are involved.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const root=path.resolve(__dirname,'..');
function extract(src,name){const a=src.indexOf('export function '+name+'(');assert(a>=0);const brace=src.indexOf('{',a);let depth=1,i=brace+1;for(;depth&&i<src.length;i++){if(src[i]==='{')depth++;if(src[i]==='}')depth--}return src.slice(a,i).replace('export ','').replace(/:\s*number/g,'').replace(/:\s*void/g,'')}
function encoder(src,name){let last=null;const ctx={Math,pins:{createBuffer:n=>Buffer.alloc(n),i2cWriteBuffer:(address,b)=>last={address,bytes:[...b]}},Buff:Buffer.alloc(4),TPBotAdd:16};vm.runInNewContext(extract(src,name),ctx,{timeout:1000});return (l,r)=>{ctx[name](l,r);return last}}
const official=encoder(fs.readFileSync(path.join(root,'reference/tpbot-official/V1.ts'),'utf8'),'setWheels');const local=encoder(fs.readFileSync(path.join(root,'project/official_motors.ts'),'utf8'),'motors');let vectors=0;
for(let l=-100;l<=100;l++)for(let r=-100;r<=100;r++){assert.deepEqual(local(l,r),official(l,r));vectors++}
for(const [l,r] of [[-150,150],[150,-150],[-200,-200],[200,200]]){assert.deepEqual(local(l,r),official(l,r));vectors++}
fs.writeFileSync(path.join(root,'evidence/tpbot_protocol_equivalence.json'),JSON.stringify({status:'PASS',vectors,reference:'reference/tpbot-official/V1.ts',scope:'All integer power pairs -100..100 plus saturation; raw frames only, no hardware validation. Local request buffers replace upstream shared buffer; inputs are rounded before encoding.'},null,2));console.log('PASS',vectors,'TPBot V1 encoder equivalence vectors');
