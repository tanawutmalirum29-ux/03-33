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
 const g=newGame([0,1,2],{map,dormV2:map==="dorm",questEnabled:true,ghostSlot:2,ghostType:"warden",rescuePilot:true,spawnRandom:()=>.5,names:{0:"เจ้าของงาน",1:"มะลิ"}});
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
   working:$("use").dataset.state==="opening",button:$("use").querySelector(".actionCaption").textContent,
   spoken:$("use").getAttribute("aria-label"),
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
  for(const [map,id,width,height,mobile] of [["dorm","front",760,428,true],["hospital",1,1280,720,false],["dorm","rear",568,320,true],["dorm","fire",480,270,true]]){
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
   const started=await use();console.log("STARTED",JSON.stringify(started));assert(started.working&&started.owner===0,JSON.stringify(started));
   const partial=await p.evaluate(()=>window.__exitAdvance(24));console.log("PARTIAL",JSON.stringify(partial));
   assert(partial.working&&!partial.disabled);assert.equal(partial.button,"48%");assert.equal(partial.prompt,"");
   assert.equal(await p.locator("#exitOpening,#exitCancel").count(),0);
   assert.equal(await p.locator("#questPanel").isVisible(),false);assert.equal(await p.locator("#dormWork").isVisible(),false);
   const action=await p.locator("#use").boundingBox();
   assert(action&&action.x>=width/2&&action.y>0&&action.x+action.width<=width&&action.y+action.height<=height);
   assert.equal(await p.locator("#use").innerText(),"48%");
   assert(await p.locator("#use svg").isHidden());
   if(output){await p.evaluate(()=>window.__exitRender());await p.screenshot({path:path.join(output,map+"-"+id+"-24s-"+width+".png")});}
   if(mobile)await p.locator("#use").tap();else await p.keyboard.press("Escape");
   const stopped=await p.evaluate(()=>window.__exitInput());console.log("STOPPED",JSON.stringify(stopped));assert(!stopped.working&&stopped.owner===null&&Math.abs(stopped.elapsed-partial.elapsed)<1e-6,JSON.stringify(stopped));
   const occupied=await p.evaluate(()=>window.__exitOther());console.log("OCCUPIED",JSON.stringify(occupied));assert(occupied.owner===1&&occupied.disabled&&/มะลิ/.test(occupied.spoken)&&!occupied.prompt,JSON.stringify(occupied));
   await p.evaluate(()=>window.__exitOther(true));
   const resumed=await use();console.log("RESUMED",JSON.stringify(resumed));assert(resumed.working&&resumed.owner===0&&resumed.elapsed>=partial.elapsed&&resumed.elapsed-partial.elapsed<=.051,JSON.stringify(resumed));
   // Walk away with a real movement input. The first movement tick releases
   // this worker without charging additional time, even inside reach.
   let session;
   if(mobile){
    session=await p.context().newCDPSession(p);
    const point={x:width*.15,y:height*.58,id:1};
    await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
    await session.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{...point,x:point.x+38}]});
   }else await p.keyboard.down("KeyD");
   const walked=await p.evaluate(()=>window.__exitInput());
   if(mobile){await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await session.detach();}
   else await p.keyboard.up("KeyD");
   assert(!walked.working&&walked.owner===null&&walked.elapsed===resumed.elapsed,JSON.stringify(walked));
   assert.equal(walked.button,"ทำต่อ");
   const back=await use();assert(back.working&&back.owner===0&&back.elapsed>=walked.elapsed);
   const opened=await p.evaluate(()=>window.__exitAdvance(26));console.log("OPENED",JSON.stringify(opened));
   assert(opened.open&&!opened.working&&!opened.escaped&&!opened.result,JSON.stringify(opened));
   assert.match(opened.prompt,/เปิดแล้ว/);
   if(output){await p.evaluate(()=>window.__exitRender());await p.screenshot({path:path.join(output,map+"-"+id+"-opened-"+width+".png")});}
   const escaped=await use();console.log("ESCAPED",JSON.stringify(escaped));assert(escaped.escaped&&!escaped.result&&!escaped.working,JSON.stringify(escaped));
   assert.deepEqual(errors,[]);
   cases.push({map,id,width,height,partial,stopped,occupied,resumed,walked,opened,escaped,errors});
   await p.close();
  }
  console.log(JSON.stringify({cases}));
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
