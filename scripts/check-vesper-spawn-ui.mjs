// Real page, isolated host practice fixture, no public game or account.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"shadow-crawler-ui-"));
try{
 await fs.cp("public",folder,{recursive:true});
 let src=await fs.readFile("src/main.js","utf8");
 src=src.replace("function frame(now) {\n  requestAnimationFrame(frame);","function frame(now) {\n  requestAnimationFrame(frame);\n  if(window.__manualShadowQA)return;");
 await build({stdin:{contents:src+`
import {shadowCells as qaCells,inspectShadowDash as qaDash} from "./shadow-zone.js";
window.__shadowSetup=(map,mode="lane")=>{
 window.__manualShadowQA=true;lobby=null;resetRound();setChoice("quality","low");resize();
 const g=createPracticeGame({map,side:"ghost",ghostType:"shadow",difficulty:"normal",count:4,mapScope:"standard",perk:"golden"});
 Object.assign(g.ghost,{active:true,wakeRemaining:0,skillLock:0,delay:0,recharge:0});
 // Preserve actual assigned spawn. No fixture coordinate or yaw changes.
 const start={x:g.ghost.x,z:g.ghost.z,floor:g.ghost.floor};
 applyPracticeCommand(g,{action:"ai",side:"human",enabled:false},{localHost:true,slot:0});
 begin(g,0);finishFilm();view.perspective=3;view.yaw=g.ghost.yaw-Math.PI;view.pitch=0;refreshHUD();return window.__shadowState();
};
window.__shadowState=()=>({active:!!game.ghost.shadowActive, rush:!!game.ghost.shadowRush, cooldown:game.ghost.recharge, gap:game.ghost.shadowGap, reason:game.ghost.shadowReason, dash:game.ghost.shadowLastDash,debug:view.shadowDebug, x:game.ghost.x,z:game.ghost.z,floor:game.ghost.floor,type:game.ghost.type,play:!$("hud").hidden});
window.__shadowOpening=()=>{game.ghost.skillLock=30;game.ghost.respawnSeq=0;refreshHUD();return window.__shadowState();};
window.__shadowInput=(dt=.05)=>{update(performance.now(),dt);refreshHUD();return window.__shadowState();};
window.__shadowRender=()=>scene.render(performance.now(),game,me,view,null);
window.__shadowAim=yaw=>{view.yaw=yaw-Math.PI;};
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:binary?binary.args:["--no-sandbox","--enable-unsafe-swiftshader"]});
 try{
 for(const [map,w,h] of [["dorm",760,428],["hospital",1280,720]].filter(([m])=>!process.env.QA_MAP||process.env.QA_MAP===m)){
  const p=await browser.newPage({viewport:{width:w,height:h},hasTouch:w<1000,isMobile:w<1000});
  const errors=[];p.on("pageerror",e=>{errors.push(e.message);console.log("PAGEERROR",e.message);});p.on("console",m=>{if(m.type()==="error"&&/WebGL|shader|THREE/.test(m.text())){errors.push(m.text());console.log("RENDERERROR",m.text());}});p.setDefaultTimeout(45000);
  await p.goto(pathToFileURL(path.join(folder,"index.html")).href);await p.waitForFunction(()=>typeof window.__shadowSetup==="function");
  if(await p.locator("#entry").isVisible())await p.locator("#enter").click();
  await p.waitForFunction(()=>document.querySelector("#loading").hidden);
  await p.evaluate(m=>window.__shadowSetup(m,"lane"),map);
  await p.evaluate(()=>window.__shadowOpening());
  assert.equal(await p.locator("#charge").textContent(),"");assert(await p.locator("#skill").isEnabled());
  const initial=await p.evaluate(()=>window.__shadowState());assert(!initial.active);
  await p.locator("#skill").click();let st=await p.evaluate(()=>window.__shadowInput(.025));
  assert(st.active&&st.cooldown===0);
  for(let i=0;i<15&&st.rush;i++)st=await p.evaluate(()=>window.__shadowInput(.025));
  assert(st.active&&!st.rush&&st.cooldown===0);assert.equal(st.floor,initial.floor);
  assert.deepEqual(errors,[]);console.log("VESPER_ACTUAL_SPAWN_UI_PASS",map,w,h,JSON.stringify(initial),JSON.stringify({x:st.x,z:st.z,floor:st.floor}));
  await p.close();
 }
 }finally{await browser.close()}
}finally{await fs.rm(folder,{recursive:true,force:true})}
