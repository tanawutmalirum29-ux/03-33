// Touch + keyboard on the real game entrypoint. Deterministic host-map
// fixture sets a clear corridor and survivor; all skill presses, aim capture,
// dash motion, damage and UI are the production paths.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"velcross-ui-"));
try{
 await fs.cp("public",folder,{recursive:true});
 const source=(await fs.readFile("src/main.js","utf8")).replace("function frame(now) {","function frame(now) {if(window.__riftStatic)return;");
 await build({stdin:{contents:source+`
 window.__riftStart=()=>{
   lobby=null;resetRound();begin(newGame([0,1,2],{map:"dorm",dormV2:true,ghostSlot:0,ghostType:"velcross"}),0);
   if(playing())finishFilm(false);
   const g=game.ghost;Object.assign(g,{x:-22.5,z:-15.5,floor:3,active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,yaw:0,pitch:0});
   Object.assign(game.players[1],{x:g.x,z:g.z+6,floor:g.floor,shield:0,lives:2});
   Object.assign(game.players[2],{x:-15,z:-10,floor:4,shield:0});
   view.perspective=1;view.yaw=-Math.PI;view.pitch=-1.2;
   window.__riftStatic=true;refreshHUD();
 };
 window.__riftAim=(yaw,pitch)=>{view.yaw=yaw;view.pitch=pitch;refreshHUD();};
 window.__riftTick=(seconds=.025)=>{
   for(let t=0;t<seconds-1e-8;t+=.025)update(performance.now(),Math.min(.025,seconds-t));
   refreshHUD();return {kind:actor().velcrossNotice?.kind,a:actor().velcrossRift?.a,b:actor().velcrossRift?.b,dash:!!actor().velcrossDash,recovery:actor().velcrossRecovery,cd:actor().recharge,attackSeq:actor().attackSeq,hearts:game.players[1].lives};
 };
 `,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({headless:true,executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE,args:binary?binary.args:[]});
 try{
   const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true,deviceScaleFactor:1});page.setDefaultTimeout(60000);
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.route("http://127.0.0.1/**",route=>route.fulfill({path:path.join(folder,new URL(route.request().url()).pathname)}).catch(()=>route.abort()));
   await page.goto("http://127.0.0.1/index.html",{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>typeof window.__riftStart==="function");
   if(await page.locator("#entry").isVisible())await page.locator("#enter").tap();
   await page.waitForFunction(()=>document.querySelector("#loading").hidden);
   await page.evaluate(()=>window.__riftStart());
   const tick=seconds=>page.evaluate(t=>window.__riftTick(t),seconds);
   const aim=(yaw,pitch)=>page.evaluate(([a,b])=>window.__riftAim(a,b),[yaw,pitch]);
   const caption=()=>page.locator("#skillCaption").textContent();
   assert.equal(await caption(),"วาง A");assert(await page.locator("#skill").isVisible());assert(await page.locator("#skill").isEnabled());
   await page.locator("#skill").tap();await aim(0,0);const a=await tick();assert(a.a&&a.kind==="a");assert.equal(await caption(),"วาง B");
   // The visible button event captures ground aim before the later camera turn.
   await aim(-Math.PI,0);await page.keyboard.press("r");await aim(0,0);const b=await tick();
   assert(b.b&&b.b.z>a.a.z+7);assert.equal(await caption(),"พุ่ง A→B");
   await page.locator("#skill").tap();const launch=await tick();assert(launch.dash);
   await aim(-Math.PI,0);assert(await page.locator("#attack").isEnabled());await page.locator("#attack").tap();
   await aim(0,0);const hit=await tick(.5);
   assert.equal(hit.hearts,1);assert.equal(hit.attackSeq,1);assert.equal(hit.kind,"hit");assert(hit.cd>23);
   assert.deepEqual(errors,[]);console.log("PASS real mobile touch/keyboard, captured A/B/attack aim, launch and hit",JSON.stringify({a,b,launch,hit}));
   if(process.env.SCREENSHOT_DIR){await fs.mkdir(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,"velcross-dash-hit.png")});}
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
