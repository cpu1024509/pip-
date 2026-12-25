const fs=require('fs'),path=require('path');const {NodeLanguageService}=require(process.env.PIP_MAKECODE_SERVICE || 'makecode/built/languageService');
const cache=process.env.PIP_MKC_CACHE || path.join(require('os').homedir(),'.pxt/mkc-cache'),prefix='https_58__47__47_makecode.microbit.org_47_beta-';
const target=JSON.parse(fs.readFileSync(cache+'/'+prefix+'target.json','utf8'));
const ls=new NodeLanguageService({targetJson:target,pxtWorkerJs:fs.readFileSync(cache+'/'+prefix+'pxtworker.js','utf8'),website:'https://makecode.microbit.org/beta'});
let fileSystem={'official_motors.ts':fs.readFileSync(__dirname+'/../project/official_motors.ts','utf8'),'main.py':fs.readFileSync(process.argv[2]||__dirname+'/../project/main.py','utf8'),'main.ts':''};
function walk(dir,rel){for(const ent of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,ent.name),r=rel+'/'+ent.name;if(ent.isDirectory())walk(p,r);else if(/\.(ts|json)$/.test(ent.name))fileSystem[r]=fs.readFileSync(p,'utf8')}}
walk(process.env.PIP_PXT_MODULES || path.join(__dirname,'../target-build/pxt_modules'),'pxt_modules');
const options={preferredEditor:'pyprj',fileSystem,sourceFiles:Object.keys(fileSystem).filter(x=>/\.(ts|py)$/.test(x)),target:target.compile};
ls.performOperationAsync('setOptions',{options});
Promise.resolve(ls.performOperationAsync('py2ts',{options,fileName:'main.ts'})).then(r=>{fs.writeFileSync(__dirname+'/../evidence/py2ts.json',JSON.stringify(r,null,2));console.log(r.success,r.diagnostics);for(const [name,data] of Object.entries(r.outfiles||{})){fs.writeFileSync(__dirname+'/../evidence/generated-'+name,data);console.log(name,data.length)}}).catch(e=>{console.error(e);process.exitCode=1});
