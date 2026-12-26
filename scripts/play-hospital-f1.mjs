// Chromium excursion. A single unmodified host round, from the natural
// spawns through live quest inputs, a door, a locked exit, and stairs.
// Render only the public state for the character who took each picture.
import {build} from "esbuild";
import {mkdir,writeFile} from "node:fs/promises";
import {createRequire} from "node:module";
import {join} from "node:path";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||"playwright");
const out=process.argv[2];
await mkdir(out,{recursive:true});
const entry=`
import {newGame,step,stateFor} from "./src/game.js";
import {F1,F2,hospitalPlans,hospitalClear} from "./src/hospital-plan.js";
import {hospitalWaypoint} from "./src/hospital-bot.js";
import {escapePlans} from "./src/hospital.js";
import {actionAt} from "./src/story.js";
import {questView,questBotRequest} from "./src/quest-work.js";
import {createScene} from "./src/scene.js";
let seed=66;
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const g=newGame([0,1],{map:"hospital",questEnabled:true,ghostSlot:1,spawnRandom:()=>.5});
const p=g.players[0],ghost=g.ghost,dt=.025,rooms=hospitalPlans[F1].rooms;
const actor=slot=>slot?ghost:p;
const check=(v,s)=>{if(!v)throw Error(s+" at "+g.elapsedPlay+"s");};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function tick(slot,yaw=0,forward=0,use=false){
  step(g,{[slot]:{yaw,pitch:0,forward,right:0,run:false,light:false,use}},dt);
  check(!g.result,"early result");
}
function walk(slot,q){
  const a=actor(slot),goal={x:q.x,z:q.z,floor:a.floor};
  for(let i=0;distance(a,q)>.045;i++){
    check(i<3000,"stalled "+slot+" "+JSON.stringify(goal));
    const n=hospitalWaypoint(a,goal,g);
    check(n,"unreachable "+slot);
    tick(slot,Math.atan2(a.x-n.x,a.z-n.z),Math.min(1,distance(a,n)*8));
    check(hospitalClear(a.x,a.z,a.floor,g),"collision");
  }
}
window.tour=async()=>{
 const canvas=document.querySelector("canvas"),scene=createScene(canvas);
 const shot=async(name,slot,yaw,pitch,perspective=1)=>{
   const a=actor(slot);
   for(const quality of ["high","low"]){
     const view={yaw,pitch,perspective,light:false,exposure:1.12,reduceHaunt:true,speakers:[]};
     scene.resize(quality==="low",quality);
     scene.render(g.elapsedPlay*1000,stateFor(g,slot),slot,view);
     const photo=canvas.toDataURL("image/webp",.87).split(",")[1];
     await window.saveFrame({name,quality,slot,x:a.x,z:a.z,floor:a.floor,seconds:g.elapsedPlay,
       camera:perspective,stage:a.questPose?.stage,done:g.hospital.log.length,width:canvas.width,height:canvas.height},photo);
   }
 };
 check(p.floor===F1&&ghost.floor===F2,"spawn");
 await shot("spawn",0,Math.PI,.16);
 const lobby=rooms[8];
 walk(0,{x:0,z:lobby.station.z+.35});
 tick(0,Math.PI,0,true);
 check(questView(g,p)?.id==="hospital:chapter:0:0","opening task");
 let photo=false;
 for(let i=0;questView(g,p);i++){
   check(i<1600,"work timeout");
   tick(0,Math.PI,0,questBotRequest(g,p));
   if(!photo&&questView(g,p)?.stage===1&&p.questPose.phase==="working"){
     await shot("forms",0,Math.PI,-.33);
     await shot("counter",0,Math.PI,-.17,3);
     photo=true;
   }
 }
 check(photo&&g.hospital.log.length===1,"work not recorded");
 const er=rooms[4],door=er.doors[0];
 walk(0,er.entry);tick(0,0);check(actionAt(g,p)?.kind==="door","ER prompt");
 tick(0,0,0,true);check(g.hospital.closed[door],"ER close");
 await shot("shut",0,0,.24,3);
 tick(0,0,0,true);check(!g.hospital.closed[door],"ER open");
 walk(0,er.spawn);await shot("bay",0,1.51,-.08);
 walk(0,{x:-51.55,z:-14.9});await shot("road",0,.72,.025);
 walk(0,escapePlans[1].exit);tick(0,Math.PI/2);check(actionAt(g,p)?.kind==="locked","gate");
 tick(0,Math.PI/2,0,true);
 check(!g.hospital.routes?.length,"early escape");
 await shot("lock",0,Math.PI/2,.081,3);
 check(ghost.active,"hunter");
 const stairs=hospitalPlans[F2].ports.find(q=>q.core?.id==="D"&&q.to===F1);
 walk(1,stairs);tick(1,0,0,true);
 check(ghost.transit?.kind==="stairs","hunter stairs");
 for(let i=0;ghost.transit;i++){check(i<200,"landing");tick(1);}
 check(ghost.floor===F1,"hunter arrival");
 walk(1,rooms[10].entry);await shot("hunter",1,0,.082);
 walk(1,rooms[10].spawn);await shot("magnet",1,1.41,-.065);
 return {chapter:g.hospital.chapter,completed:g.hospital.log,seconds:g.elapsedPlay};
};
`;
const js=await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,format:"iife",write:false});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--enable-unsafe-swiftshader"]});
try{
  const page=await browser.newPage({viewport:{width:1024,height:576}}),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
  await page.exposeFunction("saveFrame",async(meta,data)=>{
    await writeFile(join(out,"play-"+meta.name+(meta.quality==="low"?"-low":"")+".webp"),Buffer.from(data,"base64"));
    console.log(JSON.stringify({...meta,name:"play-"+meta.name}));
  });
  await page.setContent('<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>');
  await page.addScriptTag({content:js.outputFiles[0].text});
  const result=await page.evaluate(()=>window.tour());
  assert.deepEqual(result.completed,[[0,0]]);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
