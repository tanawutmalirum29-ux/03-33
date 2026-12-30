// Real picker, WebGL model and touch button backed by the real host step.
// QA helpers exist only in the temporary bundle, not the production build.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {build} from "esbuild";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"raven-ui-"));
try{
 await fs.cp("public",folder,{recursive:true});
 const source=(await fs.readFile("src/main.js","utf8")).replace("  requestAnimationFrame(frame);","  requestAnimationFrame(frame);if(window.__manualHUD)return;");
 await build({stdin:{contents:source+`
 import {beginAttack,attackYaw} from "./ghost-combat.js";
 import {clear as ravenClear} from "./floor.js";
 const clearRavenProbe=(g,p,y)=>ravenClear(p.x+Math.sin(y)*.05,p.z+Math.cos(y)*.05,p.floor,true,true,g);
 window.__ravenStart=map=>{
  window.__manualHUD=true;syncScreen();resetRound();setChoice("quality","low");resize();
  const world=newGame([0,1,2],{map,dormV2:map==="dorm",mapScope:"full",ghostSlot:2,careers:{0:"raven"},rescuePilot:true,spawnRandom:()=>.5});
  begin(world,0);finishFilm();const p=world.players[0],h=world.ghost;
  Object.assign(h,{x:999,z:999,active:false,wakeRemaining:1000});for(let i=0;i<16;i++){const y=i*Math.PI/8;p.yaw=y;view.yaw=y;if(ravenCanPress(world,p)&&clearRavenProbe(world,p,y))break;}view.pitch=0;view.perspective=1;
  refreshHUD();scene.render(performance.now(),game,me,view,null);return window.__ravenRead();
 };
 window.__ravenRead=()=>({lives:actor().lives,x:actor().x,z:actor().z,floor:actor().floor,shield:actor().shield,seq:actor().rewindSeq||0,...ravenView(game,actor())?.own});
 window.__ravenTick=()=>{update(performance.now(),.025);refreshHUD();scene.render(performance.now(),game,me,view,null);return window.__ravenRead();};
 window.__ravenHit=()=>{const p=actor(),h=game.ghost;Object.assign(h,{active:true,wakeRemaining:0,delay:0,stun:0,skillLock:0,attack:null,x:p.x,z:p.z-.4,floor:p.floor,yaw:0});h.yaw=attackYaw(h,p);if(!beginAttack(h))throw Error("attack fixture");h.attack.remaining=.001;return window.__ravenRead();};
 `,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:["--no-sandbox","--enable-unsafe-swiftshader"],headless:true});
 try{
  const p=await browser.newPage({viewport:{width:932,height:430},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  p.setDefaultTimeout(60000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.route("http://127.0.0.1/**",route=>route.fulfill({path:path.join(folder,new URL(route.request().url()).pathname)}).catch(()=>route.abort()));
  await p.goto("http://127.0.0.1/index.html");await p.waitForFunction(()=>typeof window.__ravenStart==="function"&&document.querySelector("#loading").hidden);
  if(await p.locator("#entry").isVisible())await p.locator("#enter").tap();
  await p.locator("#solo").tap();await p.locator("#soloJob").tap();await p.locator('#choiceList button[value="raven"]').tap();await p.locator(".characterConfirm").tap();
  assert(await p.locator("#soloHumanPortrait").evaluate(async im=>{await im.decode();return im.getAttribute("src").includes("raven.")&&im.naturalWidth===320;}));
  const output=process.env.SCREENSHOT_DIR;if(output){await fs.mkdir(output,{recursive:true});await p.screenshot({path:path.join(output,"raven-picker.png")});}
  for(const [map,width,height] of [["dorm",932,430],["hospital",568,320]]){
   await p.setViewportSize({width,height});const start=await p.evaluate(m=>window.__ravenStart(m),map);
   assert(await p.locator("#skill").isEnabled());
   await p.evaluate(()=>window.__ravenHit());
   await p.locator("#skill").tap();const dodge=await p.evaluate(()=>window.__ravenTick());
   assert.equal(dodge.lives,2,JSON.stringify(dodge));assert.equal(dodge.charges,1);
   assert(Math.hypot(dodge.x-start.x,dodge.z-start.z)>.05,JSON.stringify(dodge));assert(dodge.recovery<27.1);
   assert(await p.locator("#skill").isDisabled());assert.equal(await p.locator(".skillUses").textContent(),"1");
   if(output)await p.screenshot({path:path.join(output,map+"-perfect.png")});
   console.log("RAVEN_UI_PASS",map,width,height,JSON.stringify(dodge));
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
