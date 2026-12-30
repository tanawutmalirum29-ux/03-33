// Resumable adjacent-tier full games, separate from original benchmark.
// Start with normal/easy, then hard/normal, then expert/hard additional seeds.
// Use --run or --resume <output-directory> [workers] [seedBlocks].
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {existsSync,mkdirSync,readFileSync,writeFileSync,renameSync} from "node:fs";
import {join,resolve} from "node:path";
const args=process.argv.slice(2),resume=args[0]==="--resume";
assert(resume||args[0]==="--run");args.shift();assert(args[0]);
const out=resolve(args[0]),workers=Number(args[1]||2),blocks=Number(args[2]||2);
assert(Number.isInteger(workers)&&workers>0&&Number.isInteger(blocks)&&blocks>0);
mkdirSync(out,{recursive:true});
const queue=[];
for(const [higher,lower] of [["normal","easy"],["hard","normal"],["expert","hard"]])
 for(let block=0;block<blocks;block++){
  if(higher==="expert"&&block===0)continue; // established benchmark already covers this block
  for(const i of [0,1,2,3,4,5])for(const map of ["dorm","hospital"])for(const side of ["survivors","hunter","control"])
   queue.push({higher,lower,block,map,i,side,path:join(out,`${higher}-${block}-${map}-${i}-${side}.json`)});
 }
if(!resume)assert(!queue.some(q=>existsSync(q.path)),"Use a fresh output directory");
const tasks=queue.filter(q=>!existsSync(q.path));let next=0;
await Promise.all(Array.from({length:Math.min(workers,tasks.length)},async()=>{
 while(next<tasks.length){
  const q=tasks[next++];console.error("Running",q.path);
  await new Promise((done,fail)=>{
   const cp=spawn(process.execPath,[new URL("./check-adjacent-auto-loadout.mjs",import.meta.url).pathname,q.higher,q.lower,q.map,String(q.i),q.side,String(q.block)],{stdio:["ignore","pipe","inherit"]});
   let text="";cp.stdout.setEncoding("utf8");cp.stdout.on("data",s=>text+=s);cp.on("error",fail);
   cp.on("close",code=>{if(code!==0)return fail(new Error("Failed "+q.path));
    try{const row=JSON.parse(text);assert(row.result&&row.winner&&row.survivors.length===4&&row.opponents.length===1);writeFileSync(q.path+".part",text);renameSync(q.path+".part",q.path);done();}catch(e){fail(e);}
   });
  });
 }
}));
const rows=queue.map(q=>JSON.parse(readFileSync(q.path,"utf8")));
const sets=new Map();
for(const row of rows){
 const k=[row.higher,row.block,row.map,row.i].join("/");
 if(!sets.has(k))sets.set(k,[]);
 sets.get(k).push(row);
}
for(const [k,group] of sets){
 assert.equal(group.length,3,k);
 assert(group.every(r=>JSON.stringify(r.start.map(q=>q.slice(0,3)))===JSON.stringify(group[0].start.map(q=>q.slice(0,3)))),k+" starts not paired");
 assert(group.every(r=>JSON.stringify(r.roles)===JSON.stringify(group[0].roles)),k+" roles not paired");
}
console.log("Verified",rows.length,"full games,",sets.size,"paired sets");
