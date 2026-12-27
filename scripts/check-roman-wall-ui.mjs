// Real game UI and WebGL, controlled local match fixture. The production
// bundle is not modified; only the temporary QA entry exposes helpers.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {build} from "esbuild";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"roman-wall-ui-"));
try{
 await fs.cp("public",folder,{recursive:true});
 const source=(await fs.readFile("src/main.js","utf8")).replace("  requestAnimationFrame(frame);","  requestAnimationFrame(frame);if(window.__manualHUD)return;");
 await build({stdin:{contents:source+`
 import {wallProjection} from "./roman-wall-geometry.js";
 import {placeRomanWall} from "./roman-wall.js";
 import {clear} from "./floor.js";
 function standNearWall(world,p,w){
   const q=wallProjection(w,w.ax,w.az);
   for(let t=.4;t<q.length-.35;t+=.1){
    const x=w.ax+q.ux*t,z=w.az+q.uz*t,ax=x+q.nx*.68,az=z+q.nz*.68,bx=x-q.nx*.68,bz=z-q.nz*.68;
    if(clear(ax,az,w.floor,true,true,world)&&clear(bx,bz,w.floor,true,true,world)){
      Object.assign(p,{x:ax,z:az,floor:w.floor,yaw:p.job?Math.atan2(ax-bx,az-bz):Math.atan2(bx-ax,bz-az)});
      view.yaw=p.yaw-(p.job?0:Math.PI);view.pitch=0;return true;
    }
   }
   return false;
 }
 window.__romanWorld=(map,ghost=false,type="warden")=>{
   window.__manualHUD=true;syncScreen();resetRound();setChoice("quality","low");resize();
   const world=newGame([0,1,2],{map,dormV2:map==="dorm",ghostSlot:ghost?0:2,ghostType:type,careers:{[ghost?1:0]:"roman",[ghost?2:1]:"runner"},rescuePilot:true,questEnabled:true,investigation:true});
   begin(world,0);finishFilm();
   const a=map==="dorm"?{x:-14,z:-10,yaw:Math.PI/2}:{x:-14,z:-14,yaw:0},p=world.players[ghost?1:0],h=world.ghost,b=world.players[ghost?2:1];
   Object.assign(p,a);Object.assign(b,{x:999,z:999});Object.assign(h,{x:999,z:999,hearts:4,active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0});
   view.yaw=p.yaw;view.pitch=0;view.perspective=1;
   if(ghost){
     if(!placeRomanWall(world,p,p.yaw))throw Error("fixture wall");
     if(!standNearWall(world,h,world.romanWalls[0]))throw Error("fixture approach");
   }
   refreshHUD();scene.render(performance.now(),game,me,view,null);return window.__romanRead();
 };
 window.__romanRead=()=>({preview:!!view.romanPreview,walls:game.romanWalls?.length||0,aim:romanAim,uses:actor()?.romanUses||0,recharge:actor()?.recharge||0,vault:!!actor()?.vault,breaking:!!actor()?.breakWall});
 window.__romanTick=(d=.025)=>{update(performance.now(),d);refreshHUD();scene.render(performance.now(),game,me,view,null);return window.__romanRead();};
 window.__romanNear=()=>{if(!standNearWall(game,actor(),game.romanWalls[0]))throw Error("no lane");refreshHUD();scene.render(performance.now(),game,me,view,null);};
 window.__romanAge=()=>{game.romanClock=60;refreshHUD();};
 `,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:["--no-sandbox","--enable-unsafe-swiftshader"],headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1024,height:592},hasTouch:true,isMobile:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error"&&/THREE|shader|WebGL/.test(m.text()))errors.push(m.text());});
  await page.route("http://127.0.0.1/**",route=>route.fulfill({path:path.join(folder,new URL(route.request().url()).pathname)}).catch(()=>route.abort()));
  await page.goto("http://127.0.0.1/index.html");await page.waitForFunction(()=>typeof window.__romanWorld==="function"&&document.querySelector("#loading").hidden);
  if(await page.locator("#entry").isVisible())await page.locator("#enter").click();
  const tick=(dt=.025)=>page.evaluate(dt=>window.__romanTick(dt),dt);
  const screenshot=async name=>{if(process.env.SCREENSHOT_DIR){await fs.mkdir(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,name+".png")});}};
  // Production solo selector and rendered portrait.
  await page.locator("#solo").click();await page.locator("#soloJob").click();
  await page.locator('#choiceList button[value="roman"]').click();await page.locator(".characterConfirm").click();
  assert(await page.locator("#soloHumanPortrait").evaluate(async im=>{await im.decode();return im.getAttribute("src").includes("roman.")&&im.naturalWidth===320;}));
  for(const [width,height] of [[1024,592],[568,320]])for(const map of ["dorm","hospital"]){
   await page.setViewportSize({width,height});
   await page.evaluate(m=>window.__romanWorld(m,false),map);
   await page.locator("#skill").tap();let v=await tick();assert(v.aim&&v.preview&&v.walls===0&&v.uses===0,JSON.stringify(v));
   assert((await page.locator("#use").textContent()).includes("วางกำแพง"));await screenshot(map+"-"+width+"-preview");
   // Cancel and re-open without spending a use; place through real E button.
   await page.locator("#skill").tap();assert(!(await tick()).aim);
   await page.locator("#skill").tap();await tick();await page.locator("#use").tap();v=await tick();
   assert(v.walls===1&&v.uses===1&&v.recharge>=74.9&&!v.aim,JSON.stringify(v));
   await screenshot(map+"-"+width+"-placed");
   await page.evaluate(()=>window.__romanNear());assert((await page.locator("#use").textContent()).includes("ข้าม"));
   await page.locator("#use").tap();assert((await tick()).vault);assert(!(await tick(1)).vault);
   // Hunter GUI keeps attack, separate vault and separate break; 60-second unlock
   // age is host simulation time, not the displayed match time penalty.
   await page.evaluate(m=>window.__romanWorld(m,true),map);
   assert(await page.locator("#attack").isVisible());assert((await page.locator("#ghostInteract").textContent()).includes("ข้าม"));
   assert(await page.locator("#romanBreak").isDisabled());
   await page.evaluate(()=>window.__romanAge());assert(await page.locator("#romanBreak").isEnabled());
   const bounds=await page.evaluate(()=>{const r=["attack","ghostInteract","romanBreak"].map(id=>document.getElementById(id).getBoundingClientRect());return r.every((a,i)=>a.width>=44&&a.height>=44&&r.every((b,j)=>i===j||Math.min(a.right,b.right)-Math.max(a.left,b.left)<=0||Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<=0));});
   assert(bounds,"distinct touch hitboxes");
   await screenshot(map+"-"+width+"-hunter");
   await page.locator("#romanBreak").tap();assert((await tick()).breaking);
   // Main clamps normal dt to frames; test the authoritative game directly
   // via repeated visible local update calls.
   for(let i=0;i<26;i++)v=await tick(.1);
   assert.equal(v.walls,0);assert(!v.breaking);
   console.log("ROMAN_UI_PASS",map,width,height);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
