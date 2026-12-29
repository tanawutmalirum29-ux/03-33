import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {existsSync,mkdirSync,readFileSync,writeFileSync,renameSync} from "node:fs";
import {join,resolve} from "node:path";
const [mode,outRaw,tier="expert",workersRaw="1",blocksRaw="1"]=process.argv.slice(2);
assert(["--run","--resume"].includes(mode)&&outRaw&&["normal","hard","expert"].includes(tier));
const workers=Number(workersRaw),blocks=Number(blocksRaw);assert(Number.isInteger(workers)&&workers>0&&Number.isInteger(blocks)&&blocks>0);
const out=resolve(outRaw);mkdirSync(out,{recursive:true});
const queue=[];
for(let block=0;block<blocks;block++)for(const map of ["dorm","hospital"])for(const key of ["solo","pair","five","six"])for(const side of ["survivors","hunter","control"]){
 const path=join(out,[tier,block,map,key,side].join("-")+".json");queue.push({path,args:[tier,map,key,side,String(block)]});
}
if(mode==="--run")assert(!queue.some(q=>existsSync(q.path)),"Use a fresh directory");
const tasks=queue.filter(q=>!existsSync(q.path));let cursor=0;
await Promise.all(Array.from({length:Math.min(tasks.length,workers)},async()=>{
 while(cursor<tasks.length){
  const q=tasks[cursor++];console.error("Running",q.path);
  await new Promise((done,fail)=>{
   const child=spawn(process.execPath,[new URL("./check-varied-role-teams.mjs",import.meta.url).pathname,...q.args],{stdio:["ignore","pipe","inherit"]});
   let text="";child.stdout.setEncoding("utf8");child.stdout.on("data",s=>text+=s);child.on("error",fail);
   child.on("close",code=>{if(code!==0)return fail(new Error(q.path));try{const r=JSON.parse(text);assert(r.result&&r.winner);writeFileSync(q.path+".part",text);renameSync(q.path+".part",q.path);done();}catch(err){fail(err);}});
  });
 }
}));
const groups=new Map();
for(const q of queue){
 const x=JSON.parse(readFileSync(q.path,"utf8")),k=[x.higher,x.block,x.map,x.key].join("/");
 if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x);
}
for(const [k,v] of groups){assert.equal(v.length,3,k);for(const x of v){for(const f of ["seed","scope","roles","types","starts"])assert.deepEqual(x[f],v[0][f],k+":"+f);}}
console.log("Verified",queue.length,"games",groups.size,"paired fixtures");
