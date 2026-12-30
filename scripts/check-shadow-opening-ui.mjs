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
 const g=createPracticeGame({map,side:"ghost",ghostType:"shadow",difficulty:"normal",count:1,perk:"golden"});
 Object.assign(g.ghost,{active:true,wakeRemaining:0,skillLock:0,delay:0,recharge:0});
 const cells=qaCells(g,g.ghost,{radius:7});
 let lane;outer:for(const c of cells)for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2])if((()=>{const r=qaDash(g,c,yaw);return r.success&&!r.slid&&Math.abs(r.distance-2)<1e-6})()){lane={x:c.x,z:c.z,floor:c.floor,yaw};break outer;}
 if(!lane)throw new Error("No lane");Object.assign(g.ghost,lane);
 if(mode==="chain")Object.assign(g.ghost,map==="hospital"?{x:44.45,z:-32.55,floor:12,yaw:Math.PI}:{x:-7.95,z:-14.15,floor:2,yaw:Math.PI*3/2});
 else if(mode==="stairs")Object.assign(g.ghost,map==="hospital"?{x:-42.35,z:21.2,floor:11,yaw:0}:{x:20,z:-5.4,floor:1,yaw:Math.PI,v2:true});
 else if(mode==="short"){g.roomDoors[206]={closed:false};Object.assign(g.ghost,{x:-10.75,z:11.45,floor:2,yaw:Math.PI*30/32});}
 else if(mode==="door"){g.roomDoors[204]={closed:false};Object.assign(g.ghost,{x:-9.95,z:3.05,floor:2,yaw:-2*Math.PI/3});}
 else if(mode==="strafe")Object.assign(g.ghost,map==="hospital"?{x:45.95,z:-29.35,floor:12,yaw:3*Math.PI/4}:{x:-3.95,z:-15.55,floor:2,yaw:Math.PI});
 else if(mode==="walk")Object.assign(g.ghost,map==="hospital"?{x:45.95,z:-29.35,floor:12,yaw:Math.PI/12}:{x:-3.95,z:-15.55,floor:2,yaw:Math.PI/3});
 else if(mode!=="lane")Object.assign(g.ghost,map==="hospital"?{x:0,z:mode==="near"?-38.35:-38.349,floor:12,yaw:0}:{x:mode==="near"?4.42:4.419,z:-13.8,floor:2,yaw:0});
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
  await p.locator("#skill").click();let st=await p.evaluate(()=>window.__shadowInput(.025));assert(st.active&&!st.rush&&st.cooldown===0);
  await p.locator("#shadowDash").click();st=await p.evaluate(()=>window.__shadowInput(.025));assert(st.rush);
  assert.equal(await p.locator("#shadowDash").getAttribute("data-state"),"wait");
  assert.equal(await p.locator("#shadowDash .actionCaption").textContent(),"กำลังพุ่ง");
  assert.notEqual(await p.locator("#shadowDashTime").textContent(),"");
  for(let i=0;i<12&&st.rush;i++)st=await p.evaluate(()=>window.__shadowInput(.025));
  assert(st.active&&!st.rush&&st.gap>0);
  assert.equal(await p.locator("#shadowDash .actionCaption").textContent(),"พักสั้น");
  assert.notEqual(await p.locator("#shadowDashTime").textContent(),"");
  assert(await p.locator("#shadowDash").isEnabled(),"hold remains enabled");
  for(let i=0;i<6&&st.gap>1e-8;i++)st=await p.evaluate(()=>window.__shadowInput(.025));
  assert.equal(await p.locator("#shadowDash").getAttribute("data-state"),"ready");
  assert.equal(await p.locator("#shadowDashTime").textContent(),"");
  assert.deepEqual(errors,[]);console.log("VESPER_OPENING_DASH_UI_PASS",map,w,h);
  await p.close();
 }
 }finally{await browser.close()}
}finally{await fs.rm(folder,{recursive:true,force:true})}
