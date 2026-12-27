// Local game entry point with isolated wounds and ordinary UI/host actions.
// No credentials, external room, network dependency, or production state.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright");const chromium=pw.chromium??pw.default.chromium;
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"first-aid-ui-"));
try{
 await fs.cp("public",folder,{recursive:true});
 let source=await fs.readFile("src/main.js","utf8");
 source=source.replace("function frame(now) {\n  requestAnimationFrame(frame);","function frame(now) {\n  requestAnimationFrame(frame);\n  if(window.__manualAidQA)return;");
 await build({stdin:{contents:source+`
import {takeMedkitCache as qaTake} from "./medkit-cache.js";
let qaBox;
const qaIdle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false,use:false};
window.__aidSetup=(map)=>{
 window.__manualAidQA=true;resetRound();setChoice("quality","low");resize();
 const g=newGame([0,1,2],{map,dormV2:map==="dorm",questEnabled:true,ghostSlot:2,ghostType:"warden",rescuePilot:true,spawnRandom:()=>.5,careers:{0:"medic"},names:{0:"พยาบาล",1:"เพื่อน"}});
 Object.assign(g.ghost,{active:true,delay:999,wakeRemaining:0});
 const p=g.players[0],q=g.players[1];Object.assign(q,{x:p.x+.3,z:p.z,floor:p.floor,lives:1,hits:1,downCount:2});
 qaTake(g,p,g.firstAid.points[0]);qaBox=p.items.find(i=>i.type==="medkit").id;
 begin(g,0);finishFilm();view.perspective=3;refreshHUD();return window.__aidState();
};
window.__aidState=()=>({panel:!$("firstAidPanel").hidden,pose:game.players[0].firstAidPose||null,lives:game.players[1].lives,boxes:game.players[0].items.filter(i=>i.type==="medkit").length,down:game.players[1].downCount});
window.__aidInput=()=>{inputs[1]={...qaIdle};inputs[2]={...qaIdle};update(performance.now(),.05);refreshHUD();return window.__aidState();};
window.__aidAdvance=(n)=>{for(let j=0;j<n;j++){step(game,{0:{...qaIdle},1:{...qaIdle},2:{...qaIdle}},.05);if(game.players[0].firstAidPose?.challenge)break;}refreshHUD();return window.__aidState();};
window.__aidRender=()=>scene.render(performance.now(),game,me,view,null);
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:binary?binary.args:["--no-sandbox","--enable-unsafe-swiftshader"]});
 try{
 for(const [map,width,height] of [["dorm",760,428],["hospital",1280,720]]){
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<1000,isMobile:width<1000});
  p.setDefaultTimeout(45000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.join(folder,"index.html")).href);
  await p.waitForFunction(()=>typeof window.__aidSetup==="function");
  if(await p.locator("#entry").isVisible())await p.locator("#enter").click();
  await p.waitForFunction(()=>document.querySelector("#loading").hidden);
  console.log("SETUP",map,JSON.stringify(await p.evaluate(m=>window.__aidSetup(m),map)));
  await p.locator("#skill").click();
  await p.getByRole("button",{name:"รักษา เพื่อน"}).click();
  const start=await p.evaluate(()=>window.__aidInput());assert(start.panel&&start.pose);
  const challenge=await p.evaluate(()=>window.__aidAdvance(200));assert(challenge.pose.challenge);
  const b=await p.locator("#firstAidPanel").boundingBox();assert(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width&&b.y+b.height<=height);
  await p.evaluate(()=>window.__aidRender());
  if(process.env.SCREENSHOT_DIR){await fs.mkdir(process.env.SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:path.join(process.env.SCREENSHOT_DIR,map+".png")});}
  await p.getByRole("button",{name:"ยกเลิก",exact:true}).click();
  const cancel=await p.evaluate(()=>window.__aidInput());assert(!cancel.panel&&!cancel.pose&&cancel.boxes===1&&cancel.lives===1&&cancel.down===2);
  assert.deepEqual(errors,[]);console.log("PASS",map,width,height,JSON.stringify({challenge:challenge.pose.challenge,cancel,layout:b}));await p.close();
 }
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
