// Real mobile Chromium input on the production entrypoint; fixture only
// positions actors in a clear corridor. All button edges/timers/damage are
// ordinary host simulation, not fabricated UI or direct skill invocation.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"malphas-ui-"));
try{
 await fs.cp("public",folder,{recursive:true});
 const source=(await fs.readFile("src/main.js","utf8")).replace("function frame(now) {","function frame(now) {if(window.__malphasStatic)return;");
 await build({stdin:{contents:source+`
 window.__malphasStart=()=>{
   lobby=null;resetRound();begin(newGame([0,1,2],{map:"dorm",dormV2:true,ghostSlot:0,ghostType:"malphas"}),0);
   if(playing())finishFilm(false);
   const g=game.ghost;Object.assign(g,{x:-22.5,z:-15.5,floor:3,active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,yaw:0,pitch:0});
   Object.assign(game.players[1],{x:g.x,z:g.z+2,floor:g.floor,shield:0,lives:2});
   Object.assign(game.players[2],{x:-15,z:-10,floor:4,shield:0});
   view.perspective=1;view.yaw=-Math.PI;view.pitch=0;
   window.__malphasStatic=true;refreshHUD();
 };
 window.__malphasAim=(yaw,pitch)=>{view.yaw=yaw;view.pitch=pitch;refreshHUD();};
 window.__malphasTick=(seconds=.025)=>{
   for(let t=0;t<seconds-1e-8;t+=.025)update(performance.now(),Math.min(.025,seconds-t));
   refreshHUD();const g=actor(),frame=stateFor(game,0);return {held:g.malphasCharge?.elapsed??null,chargeCD:g.malphasChargeCooldown||0,attack:g.attack?.phase,charged:g.attack?.charged||false,hit:g.attack?.outcome,seq:g.attackSeq,hearts:game.players[1].lives,marks:frame.malphasMarks,bindCD:g.recharge};
 };
 `,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({headless:true,executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE,args:binary?binary.args:[]});
 try{
   const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true,deviceScaleFactor:1});page.setDefaultTimeout(60000);
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.route("http://127.0.0.1/**",route=>route.fulfill({path:path.join(folder,new URL(route.request().url()).pathname)}).catch(()=>route.abort()));
   await page.goto("http://127.0.0.1/index.html",{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>typeof window.__malphasStart==="function");
   if(await page.locator("#entry").isVisible())await page.locator("#enter").tap();await page.waitForFunction(()=>document.querySelector("#loading").hidden);
   const start=()=>page.evaluate(()=>window.__malphasStart()),tick=seconds=>page.evaluate(t=>window.__malphasTick(t),seconds);
   const aim=(yaw,pitch)=>page.evaluate(([a,b])=>window.__malphasAim(a,b),[yaw,pitch]);
   await start();
   for(const id of ["malphasCharge","skill","attack"]){assert(await page.locator("#"+id).isVisible(),id);assert(await page.locator("#"+id).isEnabled(),id);}
   const layout=await page.evaluate(()=>["malphasCharge","skill","attack"].map(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {id,rect:[r.x,r.y,r.width,r.height],inside:r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,hit:e===hit||e.contains(hit)};}));
   assert(layout.every(x=>x.inside&&x.hit),JSON.stringify(layout));
   // Very short tap cannot bank a later hit. Both edges are processed.
   await page.locator("#malphasCharge").tap();const early=await tick(.05);assert.equal(early.hearts,2);assert.equal(early.held,null);assert(early.chargeCD>11.9);
   await start();
   const box=await page.locator("#malphasCharge").boundingBox(),client=await page.context().newCDPSession(page);
   await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
   const held=await tick(.35);assert(held.held>=.25);assert.equal(held.hearts,2);
   await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
   await aim(0,0);const release=await tick(.025);assert.equal(release.attack,"strike");assert(release.charged);assert.equal(release.hearts,2);
   const before=await tick(.175);assert.equal(before.hearts,2);
   const hit=await tick(.025);assert.equal(hit.hearts,1);assert.equal(hit.seq,1);assert.equal(hit.hit,"hit");
   await tick(2.9);assert(await page.locator("#skill").isEnabled());assert(await page.locator("#attack").isEnabled());
   await aim(-Math.PI,-.65);await page.locator("#skill").tap();await aim(0,0);const bind=await tick(.025);assert.equal(bind.marks.length,1);assert(bind.marks[0].z>-15.5);assert.equal(bind.bindCD,25);
   // Keyboard F supports the same hold/release path with a fresh round.
   await start();await page.keyboard.down("f");const keyHeld=await tick(.30);assert(keyHeld.held>=.25);await page.keyboard.up("f");const keyHit=await tick(.25);assert.equal(keyHit.hearts,1);
   assert.deepEqual(errors,[]);console.log("PASS real 568x320 mobile touch hold/release, aim preservation, early cancellation, 0.22s strike, independent mark and keyboard F",JSON.stringify({layout,early,held,release,hit,bind,keyHit}));
   if(process.env.SCREENSHOT_DIR){await fs.mkdir(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,"malphas-hud.png")});}
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
