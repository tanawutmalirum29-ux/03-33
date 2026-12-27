// QA-only offline browser bundle of the actual game entrypoint and renderer.
// All link operations use the real practice API and per-recipient stateFor.
// QA positions nonlocal actors at a collision/LOS-checked authored approach;
// this is not online/WAN play, and only the browser's animation loop is frozen.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL,fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {build} from "esbuild";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const sourceCommit=execFileSync("git",["rev-parse","HEAD"],{cwd:root,encoding:"utf8"}).trim();
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"0333-task-link-views-"));
const targetDir=path.resolve(process.env.SCREENSHOT_DIR||"docs/qa/task-link-views");
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
await fs.mkdir(targetDir,{recursive:true});
try{
 await fs.cp(path.join(root,"public"),folder,{recursive:true});
 const base=await fs.readFile(path.join(root,"src/main.js"),"utf8");
 const patched=base.replace("function frame(now) {","function frame(now) { if(window.__qaTaskLinkStatic)return;");
 assert.notEqual(base,patched,"freeze actual animation loop hook");
 const source=patched+`
import {linkStation as qaStation} from "./task-link-stations.js";
import {applyPracticeCommand as qaPractice} from "./practice-sandbox.js";
import {clear as qaClear,sight as qaSight} from "./floor.js";
import {dormUse as qaDormUse} from "./dorm-play.js";
import {stateFor as qaState} from "./game.js";
let qaRound,qaIDs={source:"audit6",destination:"audit25"};
function qaCheck(v,label){if(!v)throw Error(label);}
function qaCommand(command){
 const result=qaPractice(qaRound,{action:"taskLink",...command},{slot:0,localHost:true});
 qaCheck(result?.ok,JSON.stringify(result));return result;
}
function qaPosition(actor,station,range){
 for(let r=range;r<=range+.8;r+=.16)for(let i=0;i<32;i++){
  const a=i*Math.PI/16,q={x:station.x+Math.sin(a)*r,z:station.z+Math.cos(a)*r,floor:station.floor,v2:true};
  if(qaClear(q.x,q.z,q.floor,true,true,qaRound)&&qaSight(q,station,qaRound)&&Object.values(qaRound.players).every(p=>p===actor||p.floor!==q.floor||Math.hypot(p.x-q.x,p.z-q.z)>.65)){
    Object.assign(actor,q,{yaw:Math.atan2(q.x-station.x,q.z-station.z),pitch:0});return;
  }
 }
 throw Error("No collision-checked QA position "+station.id+" at "+range);
}
window.__qaTaskLinkStart=()=>{
 qaRound=createPracticeGame({map:"dorm",side:"human",job:"engineer",count:7,opponentPerk:"none"});
 qaCheck(qaRound.players[0].job==="engineer","actual engineer career");
 const freeze=qaPractice(qaRound,{action:"ai",side:"all",enabled:false},{slot:0,localHost:true});
 qaCheck(freeze?.ok,"practice AI pause");
 qaCommand({operation:"link",...qaIDs});
 const dst=qaStation(qaRound,qaIDs.destination);
 qaCheck(dst?.unlocked,"legal target station");
 qaPosition(qaRound.players[1],dst,1.0);
 qaDormUse(qaRound,qaRound.players[1],{kind:"dormWork",idTask:dst.id});
 qaCheck(qaRound.players[1].work?.id===dst.id,"teammate started real target board");
 qaCommand({operation:"advance",threshold:.5});
 // A test viewer occupies an actual manual hunter seat. No game rule or
 // link record is rewritten; normal recipient projection now applies.
 qaRound.ghost.slot=8;
 qaPosition(qaRound.ghost,dst,1.20);
 const source=qaStation(qaRound,qaIDs.source),destination=qaStation(qaRound,qaIDs.destination);
 qaCheck((source.earnedBy["0"]||0)>=Math.ceil(source.steps/2),"engineering real source progress");
 qaCheck(destination.stage===1&&destination.earned===0,"one real target assisted phase");
 return {source,destination,engineer:qaRound.players[0].job,teammate:qaRound.players[1].job};
};
window.__qaTaskLinkView=(slot)=>{
 const projected=qaState(qaRound,slot),linkView=projected.taskLinkView;
 qaCheck(linkView?.role===(slot===8?"hunter":"human"),"correct recipient view");
 if(slot===8){qaCheck(!linkView.links&&!linkView.active&&!linkView.stations,"hunter has no long line or other station data");qaCheck(linkView.endpoints?.some(e=>e.id===qaIDs.destination&&e.canDetach),"hunter near visible detachable endpoint");}
 else qaCheck(linkView.links?.length===1,"survivor real link snapshot");
 lobby=null;room=null;resetRound();
 // Same authoritative world, but actual recipient state is supplied to
 // ordinary main.begin and HUD instead of exposing the host secret store.
 begin(projected,slot);
 const actor=slot===8?projected.ghost:projected.players[slot],endpoint=qaStation(qaRound,slot===0?qaIDs.source:qaIDs.destination);
 qaCheck(actor?.floor===endpoint.floor,"viewer on correct floor");
 const other=qaStation(qaRound,slot===0?qaIDs.destination:qaIDs.source);
 const yaw=Math.atan2(actor.x-endpoint.x,actor.z-endpoint.z),along=Math.atan2(endpoint.x-other.x,endpoint.z-other.z);
 const toward=slot===8?yaw:Math.atan2(Math.sin(yaw)*.85+Math.sin(along)*.35,Math.cos(yaw)*.85+Math.cos(along)*.35);
 Object.assign(view,{yaw:toward,pitch:-.13,perspective:1,exposure:1.25,light:false,reduceHaunt:true});
 $("entry").hidden=true;$("loading").hidden=true;$("home").hidden=true;$("hud").hidden=false;
 syncScreen();scene.resize(true,"low");refreshHUD();
 scene.profileStart();
 const rendered=scene.render(performance.now(),projected,slot,view,null),stats=scene.profileEnd();
 qaCheck(rendered&&stats.calls>0&&stats.triangles>100,"actual game scene");
 return {slot,actor:{job:actor.job,type:actor.type,x:actor.x,z:actor.z,floor:actor.floor},
   endpoint:{id:endpoint.id,x:endpoint.x,z:endpoint.z,floor:endpoint.floor},
   taskLink:projected.taskLinkView,stats,
   hud:{skill:$("skill").getAttribute("aria-label"),linkStatus:document.getElementById("taskLinkStatus")?.innerText||"",assist:[...document.querySelectorAll(".taskLinkAssist")].filter(e=>e.getClientRects().length&&!e.hidden).map(e=>e.innerText),hunterNotice:document.getElementById("taskLinkHunterNotice")?.innerText||""}};
};
`;
 await build({stdin:{contents:source,resolveDir:path.join(root,"src"),loader:"js"},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 console.log("BUNDLE_READY");
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,
   headless:true,args:binary?binary.args:["--no-sandbox","--enable-unsafe-swiftshader"]});
 try{
  const p=await browser.newPage({viewport:{width:760,height:428},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  const errors=[];p.on("pageerror",e=>{errors.push(e.message);console.error("PAGEERROR",e.message);});
  await p.addInitScript(()=>{window.__qaTaskLinkStatic=true;});
  await p.goto(pathToFileURL(path.join(folder,"index.html")).href,{waitUntil:"domcontentloaded",timeout:90000});
  await p.waitForFunction(()=>typeof window.__qaTaskLinkStart==="function",{},{timeout:90000});console.log("ENTRY_READY");
  const initial=await p.evaluate(()=>window.__qaTaskLinkStart());console.log("HOST_LINK_OK",initial);
  const report=[];
  for(const [slot,role] of [[0,"engineer"],[1,"teammate"],[8,"hunter"]]){
   console.log("DRAW_START",role);
   let timer;
   const data=await Promise.race([p.evaluate(slot=>window.__qaTaskLinkView(slot),slot),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Actual map frame timed out: "+role)),Number(process.env.RENDER_TIMEOUT_MS||90000));})]).finally(()=>clearTimeout(timer));
   assert(data.stats.calls>0);assert(data.taskLink);
   console.log("DRAW_OK",role,JSON.stringify(data));
   await p.screenshot({path:path.join(targetDir,role+".png"),timeout:60000});
   report.push({role,...data});
  }
  assert.deepEqual(errors,[]);await fs.writeFile(path.join(targetDir,"capture-report.json"),JSON.stringify({sourceCommit,method:"QA-only entrypoint bundle; local practice host, nonlocal actors positioned on legal approach; real renderer and recipient snapshots; not WAN",initial,report},null,2));
  await p.close();
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
