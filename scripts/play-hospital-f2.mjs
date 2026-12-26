// Walk from the original spawn to F2, via stairs C. Exercise doors, hiding
// and a vent with the normal host input loop. A separate staged checkpoint
// then exercises the 201 bell. Only render stateFor(), no diagnostic camera.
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
import {hospitalDependencyTasks} from "./src/hospital.js";
import {completePrereqFixture} from "./test/hospital-case-fixture.js";
import {actionAt} from "./src/story.js";
import {questView,questBotRequest} from "./src/quest-work.js";
import {createScene} from "./src/scene.js";
let seed=66;
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const g=newGame([0,1],{map:"hospital",questEnabled:true,ghostSlot:1,spawnRandom:()=>.5});
const p=g.players[0],ghost=g.ghost,dt=.025,plan=hospitalPlans[F2],rooms=plan.rooms;
const actor=slot=>slot?ghost:p;
const check=(v,s)=>{if(!v)throw Error(s+" at "+g.elapsedPlay+"s");};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function tick(slot,yaw=0,forward=0,use=false){
  step(g,{[slot]:{yaw,pitch:0,forward,right:0,run:false,light:true,use}},dt);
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
     const view={yaw,pitch,perspective,light:true,exposure:1.12,reduceHaunt:true,speakers:[]};
     scene.resize(quality==="low",quality);
     scene.render(g.elapsedPlay*1000,stateFor(g,slot),slot,view);
     const photo=canvas.toDataURL("image/webp",.87).split(",")[1];
     await window.saveFrame({name,quality,slot,x:a.x,z:a.z,floor:a.floor,seconds:g.elapsedPlay,
       camera:perspective,stage:a.questPose?.stage,done:g.hospital.log.length,width:canvas.width,height:canvas.height},photo);
   }
 };
 check(p.floor===F1&&ghost.floor===F2,"spawn");
 const stairs=hospitalPlans[F1].ports.find(q=>q.core?.id==="C"&&q.to===F2);
 walk(0,stairs);tick(0,Math.PI,0,true);
 check(p.transit?.kind==="stairs","upstairs");
 for(let i=0;p.transit;i++){check(i<240,"stair landing");tick(0);}
 check(p.floor===F2,"arrival");
 await shot("landing",0,0,.09);
 const op=rooms[1],door=op.doors[1];
 const rear=plan.doors.find(d=>d.id===door);
 walk(0,{x:rear.x,z:rear.z-.88});tick(0,Math.PI);
 check(actionAt(g,p)?.point?.door===door,"door prompt");
 tick(0,Math.PI,0,true);check(g.hospital.closed[door],"shut");
 await shot("shut",0,Math.PI,.03,3);
 tick(0,Math.PI,0,true);check(!g.hospital.closed[door],"open");
 walk(0,{x:rear.x,z:rear.z+1.66});await shot("service",0,2.37,-.06);
 const h=op.hides[0];walk(0,h);tick(0,0,0,true);
 check(p.hospitalHide,"enter hiding");
 for(let i=0;!p.hidden;i++){check(i<120,"hide");tick(0);}
 check(p.hidden===h.id,"hidden");await shot("hide",0,p.yaw,0);
 tick(0,p.yaw,0,true);
 for(let i=0;p.hospitalHide;i++){check(i<120,"leave");tick(0);}
 check(distance(p,h.shelter.exit)<.001,"exit");
 const vent=plan.ports.find(q=>q.name==="จิตเวช 2");
 walk(0,vent);tick(0,-vent.dir*Math.PI/2);
 await shot("grille",0,p.yaw,-.6,3);
 tick(0,p.yaw,0,true);check(p.transit?.kind==="vent","vent use");
 for(let i=0;p.transit;i++){
   check(i<150,"crawl");tick(0,p.yaw);
   if(i===39)await shot("crawl",0,p.yaw,0);
 }
 check(distance(p,vent.end)<.001,"vent exit");
 await shot("arrival",0,p.yaw,-.05);
 const bell=hospitalDependencyTasks(g.hospital).find(t=>t.task.questType==="bell");
 check(bell?.task.id===4,"ward 201");
 walk(0,bell.task);
 completePrereqFixture(g.hospital,bell.requires);g.installed=2;
 const begin=g.hospital.log.length;
 tick(0,Math.PI/2,0,true);
 check(questView(g,p)?.id===bell.id,"start work");
 let seen=false;
 for(let i=0;questView(g,p);i++){
   check(i<1600,"work timeout");tick(0,Math.PI/2,0,questBotRequest(g,p));
   if(!seen&&questView(g,p)?.stage===1&&p.questPose.phase==="working"){
     await shot("call",0,Math.PI/2,-.27);await shot("contact",0,Math.PI/2,-.16,3);seen=true;
   }
 }
 check(seen&&g.hospital.log.length===begin+1,"recording");
 return {completed:g.hospital.log.at(-1),seconds:g.elapsedPlay};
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
  assert.deepEqual(result.completed,[5,0]);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
