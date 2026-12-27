// Browser entry point + real host step/action path after an isolated authored
// prerequisite fixture. Not a full narrative walkthrough or physical device.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"exit50-ui-"));
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
try{
 await fs.cp("public",folder,{recursive:true});
 let source=await fs.readFile("src/main.js","utf8");
 source=source.replace("function frame(now) {\n  requestAnimationFrame(frame);","function frame(now) {\n  requestAnimationFrame(frame);\n  if(window.__manualExitQA)return;");
 await build({stdin:{contents:source+`
import {target as qaTarget} from "./dorm-quests.js";
import {hospitalEscapePlans as qaHospitalPlans} from "./hospital.js";
import {completeCaseFixture as qaCase} from "../test/hospital-case-fixture.js";
let qaExitId,qaAt;
const qaIdle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false,use:false};
window.__exitSetup=(map,id)=>{
 window.__manualExitQA=true;
 resetRound();setChoice("quality","low");resize();
 const g=newGame([0,1,2],{map,dormV2:map==="dorm",questEnabled:true,ghostSlot:2,ghostType:"warden",rescuePilot:true,spawnRandom:()=>.5,names:{0:"เจ้าของงาน",1:"เพื่อนช่วย"}});
 Object.assign(g.ghost,{active:true,delay:999,wakeRemaining:0});
 if(map==="dorm"){
  g.dorm.done.push("report","frontKey","rearKey","fireKey");g.dorm.power=63;g.installed=6;
  const target=qaTarget(g,id);qaAt={...target.stand};
 }else{
  qaCase(g.hospital);g.installed=2;
  const plan=qaHospitalPlans(g.hospital)[id];g.hospital.routeProgress[id]=plan.prep.length;qaAt={x:plan.exit.x,z:plan.exit.z,floor:plan.exit.floor};
 }
 Object.assign(g.players[0],qaAt);Object.assign(g.players[1],qaAt);
 qaExitId=id;begin(g,0);finishFilm();view.perspective=3;refreshHUD();
 return {action:actionAt(g,g.players[0]),position:qaAt};
};
window.__exitRender=()=>scene.render(performance.now(),game,me,view,null);
window.__exitInput=(dt=.05)=>{
 update(performance.now(),dt);return window.__exitState();
};
window.__exitAdvance=(seconds,slot=0)=>{
 for(let t=0;t<seconds-1e-8;t+=.05){
   step(game,{[slot]:{...qaIdle}},Math.min(.05,seconds-t));
 }
 refreshHUD();return window.__exitState();
};
window.__exitOther=(cancel=false)=>{
 const p=game.players[1];Object.assign(p,qaAt);
 step(game,{0:{...qaIdle},1:{...qaIdle,use:cancel?"exit:cancel":true}},.05);
 refreshHUD();return window.__exitState();
};
window.__exitState=()=>{
 const r=game.exitOpenings[qaExitId],p=game.players[0];
 return {elapsed:r?.elapsed??0,owner:r?.owner??null,open:!!r?.open,escaped:!!p.escaped,result:game.result,
   panel:!$("exitOpening").hidden,caption:$("exitAction").textContent,phase:$("exitPhase").textContent,
   shown:$("exitElapsed").textContent,percent:$("exitPercent").textContent,button:$("use").textContent,
   disabled:$("use").disabled,prompt:$("prompt").textContent,objective:$("objective").textContent};
};
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 console.log("BUNDLE_READY");
 const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:JSON.parse(process.env.CHROMIUM_ARGS||"[]"),headless:true,timeout:20000});
 console.log("BROWSER_READY");
 try{
  const cases=[];
  // Sequential pages, one software-rendered instance at a time.
  for(const [map,id,width,height,mobile] of [["dorm","front",760,428,true],["hospital",1,1280,720,false],["dorm","rear",568,320,true]]){
   if(process.env.EXIT_UI_CASE&&String(id)!==process.env.EXIT_UI_CASE)continue;
   const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
   p.setDefaultTimeout(45000);
   console.log("CASE_BEGIN",map,id,width,height);
   const errors=[];p.on("pageerror",e=>{errors.push(e.message);console.error("PAGEERROR",e.message)});
   await p.goto(pathToFileURL(path.join(folder,"index.html")).href);
   await p.waitForFunction(()=>typeof window.__exitSetup==="function");console.log("ENTRY_READY");
   if(await p.locator("#entry").isVisible())await p.locator("#enter").click();
   await p.waitForFunction(()=>document.querySelector("#loading").hidden);
   const fixture=await p.evaluate(([m,i])=>window.__exitSetup(m,i),[map,id]);console.log("FIXTURE",JSON.stringify(fixture));
   assert(["dormOpen","leaveSite"].includes(fixture.action?.kind),JSON.stringify(fixture));
   const use=async()=>{if(mobile)await p.locator("#use").tap();else await p.keyboard.press("e");return p.evaluate(()=>window.__exitInput());};
   const started=await use();console.log("STARTED",JSON.stringify(started));assert(started.panel&&started.owner===0,JSON.stringify(started));
   const partial=await p.evaluate(()=>window.__exitAdvance(24));console.log("PARTIAL",JSON.stringify(partial));
   assert(partial.panel);assert.match(partial.shown,/24 \/ 50/);assert.match(partial.percent,/48%/);
   assert.equal(await p.locator("#questPanel").isVisible(),false);assert.equal(await p.locator("#dormWork").isVisible(),false);
   const card=await p.locator("#exitOpening").boundingBox(),cancel=await p.locator("#exitCancel").boundingBox();
   assert(card&&cancel&&card.x>=0&&card.y>=0&&card.x+card.width<=width&&card.y+card.height<=height);
   assert(cancel.x>=0&&cancel.y>=0&&cancel.x+cancel.width<=width&&cancel.y+cancel.height<=height);
   if(output){await p.evaluate(()=>window.__exitRender());await p.screenshot({path:path.join(output,map+"-"+id+"-24s-"+width+".png")});}
   if(mobile)await p.locator("#exitCancel").tap();else await p.keyboard.press("Escape");
   const stopped=await p.evaluate(()=>window.__exitInput());console.log("STOPPED",JSON.stringify(stopped));assert(!stopped.panel&&stopped.owner===null&&Math.abs(stopped.elapsed-partial.elapsed)<1e-6,JSON.stringify(stopped));
   const occupied=await p.evaluate(()=>window.__exitOther());console.log("OCCUPIED",JSON.stringify(occupied));assert(occupied.owner===1&&occupied.disabled&&/เพื่อนช่วย/.test(occupied.prompt),JSON.stringify(occupied));
   await p.evaluate(()=>window.__exitOther(true));
   const resumed=await use();console.log("RESUMED",JSON.stringify(resumed));assert(resumed.panel&&resumed.owner===0&&resumed.elapsed>=partial.elapsed&&resumed.elapsed-partial.elapsed<=.051,JSON.stringify(resumed));
   const opened=await p.evaluate(()=>window.__exitAdvance(26));console.log("OPENED",JSON.stringify(opened));
   assert(opened.open&&!opened.panel&&!opened.escaped&&!opened.result,JSON.stringify(opened));
   assert.match(opened.prompt,/เปิดแล้ว/);
   if(output){await p.evaluate(()=>window.__exitRender());await p.screenshot({path:path.join(output,map+"-"+id+"-opened-"+width+".png")});}
   const escaped=await use();console.log("ESCAPED",JSON.stringify(escaped));assert(escaped.escaped&&!escaped.result&&!escaped.panel,JSON.stringify(escaped));
   assert.deepEqual(errors,[]);
   cases.push({map,id,width,height,partial,stopped,occupied,resumed,opened,escaped,errors});
   await p.close();
  }
  console.log(JSON.stringify({cases}));
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
