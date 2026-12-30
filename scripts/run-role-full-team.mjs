// Run/resume isolated full-size matches, never overwrite a completed result.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {existsSync,mkdirSync,readFileSync,writeFileSync,renameSync} from "node:fs";
import {join,resolve} from "node:path";
const args=process.argv.slice(2),resume=args[0]==="--resume";
assert(resume||args[0]==="--run");args.shift();assert(args[0]);
const out=resolve(args[0]),workers=Number(args[1]||2);assert(Number.isInteger(workers)&&workers>0);
mkdirSync(out,{recursive:true});
const queue=[];
for(const map of ["dorm","hospital"])for(const i of [0,1,2])for(const side of ["survivors","hunter","control"])queue.push({map,i,side,path:join(out,`${map}-${i}-${side}.json`)});
if(!resume)assert(!queue.some(q=>existsSync(q.path)),"Use a fresh output directory");
const tasks=queue.filter(q=>!existsSync(q.path));let next=0;
await Promise.all(Array.from({length:Math.min(workers,tasks.length)},async()=>{
 while(next<tasks.length){
  const q=tasks[next++];console.error("Running",q.path);
  await new Promise((done,fail)=>{
   const processArgs=[new URL("./check-role-full-team.mjs",import.meta.url).pathname,q.map,String(q.i),q.side];
   const cp=spawn(process.execPath,processArgs,{stdio:["ignore","pipe","inherit"]});let text="";
   cp.stdout.setEncoding("utf8");cp.stdout.on("data",s=>text+=s);cp.on("error",fail);
   cp.on("close",code=>{if(code!==0)return fail(new Error("Failed "+q.path));
    try{const row=JSON.parse(text);assert(row.survivors.length+row.opponents.length===10);writeFileSync(q.path+".part",text);renameSync(q.path+".part",q.path);done();}catch(e){fail(e);}
   });
  });
 }
}));
const rows=queue.map(q=>JSON.parse(readFileSync(q.path,"utf8")));
assert.equal(rows.length,18);
for(const map of ["dorm","hospital"])for(const i of [0,1,2]){
 const pair=rows.filter(r=>r.map===map&&r.i===i);assert.equal(pair.length,3);
 assert(pair.every(r=>JSON.stringify(r.start)===JSON.stringify(pair[0].start)),"Paired starts differ");
}
console.log("Verified 18 completed Full 8v2 games, each with 10 actors");
