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
  const entryStart=await p.evaluate(m=>window.__shadowSetup(m,"near"),map);
  await p.locator("#skill").click();let entry=await p.evaluate(()=>window.__shadowInput(.025));assert(entry.active&&entry.rush);
  for(let i=0;i<6;i++)entry=await p.evaluate(()=>window.__shadowInput(.025));
  assert(entry.active&&!entry.rush&&entry.dash?.entry&&entry.dash?.success&&entry.cooldown===0);
  assert(Math.hypot(entry.x-entryStart.x,entry.z-entryStart.z)<=1.5);assert.equal(entry.floor,entryStart.floor);
  console.log("SHADOW_ENTRY_UI_PASS",JSON.stringify({map,entryDistance:entry.dash.distance,reason:entry.dash.reason}));
  const farStart=await p.evaluate(m=>window.__shadowSetup(m,"far"),map);
  await p.locator("#skill").click();const far=await p.evaluate(()=>window.__shadowInput(.025));
  assert(!far.active&&far.reason==="no-near-wall"&&far.cooldown>=19.9);assert.equal(far.x,farStart.x);assert.equal(far.z,farStart.z);
  console.log("SHADOW_ENTRY_FAR_UI_PASS",JSON.stringify({map,reason:far.reason,cooldown:far.cooldown}));
  const walkStart=await p.evaluate(m=>window.__shadowSetup(m,"walk"),map);
  await p.locator("#skill").click();let walk=await p.evaluate(()=>window.__shadowInput(.025));assert(walk.active&&!walk.rush);
  await p.keyboard.down("w");
  for(let i=0;i<20;i++){walk=await p.evaluate(()=>window.__shadowInput(.025));assert(walk.active);if(i%5===0)await p.evaluate(()=>window.__shadowRender());}
  await p.keyboard.up("w");assert(Math.hypot(walk.x-walkStart.x,walk.z-walkStart.z)>.5);
  console.log("SHADOW_WALK_UI_PASS",JSON.stringify({map,distance:Math.hypot(walk.x-walkStart.x,walk.z-walkStart.z)}));
  const strafeStart=await p.evaluate(m=>window.__shadowSetup(m,"strafe"),map);
  await p.locator("#skill").click();let side=await p.evaluate(()=>window.__shadowInput(.025));assert(side.active&&!side.rush);
  // Real key events in both directions, with camera fixed.
  await p.keyboard.down("d");for(let i=0;i<8;i++)side=await p.evaluate(()=>window.__shadowInput(.025));await p.keyboard.up("d");
  assert(side.active&&Math.hypot(side.x-strafeStart.x,side.z-strafeStart.z)>.3);
  await p.keyboard.down("a");for(let i=0;i<8;i++)side=await p.evaluate(()=>window.__shadowInput(.025));await p.keyboard.up("a");
  assert(side.active&&Math.hypot(side.x-strafeStart.x,side.z-strafeStart.z)<.07);
  console.log("SHADOW_STRAFE_UI_PASS",JSON.stringify({map,returnDistance:Math.hypot(side.x-strafeStart.x,side.z-strafeStart.z)}));
  if(w<1000){
   const cdp=await p.context().newCDPSession(p);const sx=120,sy=290;
   const touch=async dx=>{await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:sx,y:sy,id:1}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:sx+dx,y:sy,id:1}]});let q;for(let i=0;i<8;i++)q=await p.evaluate(()=>window.__shadowInput(.025));await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});return q;};
   const right=await touch(40);assert(right.active&&Math.hypot(right.x-side.x,right.z-side.z)>.3);
   const left=await touch(-40);assert(left.active&&Math.hypot(left.x-side.x,left.z-side.z)<.08);
   console.log("SHADOW_TOUCH_STRAFE_PASS",JSON.stringify({map,returnDistance:Math.hypot(left.x-side.x,left.z-side.z)}));await cdp.detach();
  }
  if(map==="dorm"){
   await p.evaluate(m=>window.__shadowSetup(m,"short"),map);
   await p.locator("#skill").click();let short=await p.evaluate(()=>window.__shadowInput(.025));assert(short.active);
   assert.equal(await p.locator("#shadowRange").count(),0);
   await p.waitForFunction(()=>document.querySelector("#shadowRangeInfo").textContent.includes("หยุดในเงา"));
   await p.evaluate(()=>window.__shadowRender());
   if(process.env.SCREENSHOT_DIR){await fs.mkdir(process.env.SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:path.join(process.env.SCREENSHOT_DIR,"dorm-206-short-preview.png")});}
   await p.locator("#shadowDash").click();short=await p.evaluate(()=>window.__shadowInput(.15));
   assert(short.active&&short.dash?.success&&short.dash.blocked&&Math.abs(short.dash.distance-1.05)<1e-6&&short.cooldown===0);
   await p.evaluate(()=>window.__shadowRender());
   if(process.env.SCREENSHOT_DIR)await p.screenshot({path:path.join(process.env.SCREENSHOT_DIR,"dorm-206-short-landing.png")});
   console.log("SHADOW_DOOR_SHORT_UI_PASS",JSON.stringify({map,distance:short.dash.distance,cooldown:short.cooldown}));
   await p.evaluate(m=>window.__shadowSetup(m,"door"),map);
   await p.locator("#skill").click();let around=await p.evaluate(()=>window.__shadowInput(.025));assert(around.active);
   await p.locator("#shadowDash").click();around=await p.evaluate(()=>window.__shadowInput(.15));
   assert(around.active&&around.dash?.success&&around.dash.slid&&around.dash.distance<=2+1e-7);
   console.log("SHADOW_DOOR_GRAZE_UI_PASS",JSON.stringify({map,distance:around.dash.distance}));
  }
  // Hold ordinary movement AND the continuous dash control; the 0.10s
  // interval must keep the exact landing still, then the next dash succeeds.
  await p.evaluate(m=>window.__shadowSetup(m,"chain"),map);
  await p.locator("#skill").click();let chain=await p.evaluate(()=>window.__shadowInput(.025));assert(chain.active);
  await p.keyboard.down("a");await p.keyboard.down("f");
  for(let i=0;i<6;i++)chain=await p.evaluate(()=>window.__shadowInput(.025));
  assert(chain.dash?.success&&chain.active);const landing={x:chain.x,z:chain.z};
  for(let i=0;i<4;i++){chain=await p.evaluate(()=>window.__shadowInput(.025));assert(Math.hypot(chain.x-landing.x,chain.z-landing.z)<1e-8);}
  for(let i=0;i<6;i++)chain=await p.evaluate(()=>window.__shadowInput(.025));
  await p.keyboard.up("f");await p.keyboard.up("a");assert(chain.dash?.success&&chain.active);
  for(let i=0;i<5;i++)chain=await p.evaluate(()=>window.__shadowInput(.025));assert(!chain.rush&&chain.active);
  console.log("SHADOW_CHAIN_WALK_UI_PASS",JSON.stringify({map,driftDuringGap:0}));
  await p.evaluate(m=>window.__shadowSetup(m,"stairs"),map);
  await p.locator("#skill").click();let stairs=await p.evaluate(()=>window.__shadowInput(.025));assert(stairs.active);
  if(process.env.SCREENSHOT_DIR){await p.evaluate(async()=>{for(let i=0;i<10;i++){window.__shadowRender();await new Promise(requestAnimationFrame);}});await fs.mkdir(process.env.SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:path.join(process.env.SCREENSHOT_DIR,map+"-stairs.png")});}
  await p.keyboard.down("f");
  for(let i=0;i<(map==="dorm"?36:26);i++)stairs=await p.evaluate(()=>window.__shadowInput(.025));
  await p.keyboard.up("f");assert(stairs.active&&stairs.dash?.success);assert.equal(stairs.floor,map==="dorm"?2:11);
  console.log("SHADOW_STAIRS_UI_PASS",JSON.stringify({map,floor:stairs.floor,x:stairs.x,z:stairs.z}));
  const setup=await p.evaluate(m=>window.__shadowSetup(m),map);assert.equal(setup.type,"shadow");assert(setup.play);
  const before=await p.locator("#shadowControls").isHidden();assert(before);
  await p.locator("#skill").click();const started=await p.evaluate(()=>window.__shadowInput());assert(started.active);
  assert(await p.locator("#shadowDash").isVisible());await p.evaluate(()=>window.__shadowRender());
  if(process.env.SCREENSHOT_DIR){await p.evaluate(async()=>{for(let i=0;i<10;i++){window.__shadowRender();await new Promise(requestAnimationFrame);}});await fs.mkdir(process.env.SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:path.join(process.env.SCREENSHOT_DIR,map+"-active.png")});}
  await p.locator("#shadowDash").click();const jumped=await p.evaluate(()=>window.__shadowInput(.15));assert(jumped.dash?.success,JSON.stringify(jumped));assert(jumped.active&&jumped.cooldown===0);assert(Math.abs(jumped.dash.distance-2)<1e-6);
  await p.locator("#shadowCancel").click();const cancel=await p.evaluate(()=>window.__shadowInput());assert(!cancel.active&&cancel.cooldown>19);
  await p.locator("#shadowDebugToggle").click();
  await p.locator('[data-shadow-toggle="zones"]').click();await p.locator('[data-shadow-toggle="dash"]').click();
  const dbg=await p.evaluate(()=>window.__shadowState());assert(dbg.debug.zones&&dbg.debug.dash);await p.evaluate(()=>window.__shadowRender());
  if(process.env.SCREENSHOT_DIR){await p.evaluate(async()=>{for(let i=0;i<10;i++){window.__shadowRender();await new Promise(requestAnimationFrame);}});await p.screenshot({path:path.join(process.env.SCREENSHOT_DIR,map+"-debug.png")});}
  await p.locator("#shadowResetCooldown").click();assert.equal((await p.evaluate(()=>window.__shadowState())).cooldown,0);
  assert.deepEqual(errors,[]);console.log("SHADOW_UI_PASS",JSON.stringify({map,w,h,dash:jumped.dash.distance,reason:jumped.dash.reason,cancel:cancel.cooldown,debug:dbg.debug}));await p.close();
 }
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
