// Production entrypoint, real V2 host actions, controlled test-only world.
// Uses actual Chromium touch/keyboard, no synthetic button handler invocation.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"human-hud-fixture-"));
try{
 await fs.cp("public",folder,{recursive:true});
 const source=await fs.readFile("src/main.js","utf8");
 await build({stdin:{contents:source+`
import {clear as qaClear} from './floor.js';
import {ECHO} from './echo.js';
let fixture;
window.__fixture=(job="novice",cross=false,hunter=false)=>{
 resetRound();setChoice("quality","low");resize();
 fixture=newGame([0,1,2],{dormV2:true,investigation:true,ghostSlot:2,ghostType:"warden",ghostPerk:"golden",careers:{0:job,1:"runner"},spawnRandom:()=>.4,rescuePilot:true});
 begin(fixture,hunter?2:0);finishFilm();
 const p=fixture.players[0];
 if(!hunter){
  const q=Array.from({length:31},(_,i)=>i-15).flatMap(z=>Array.from({length:41},(_,i)=>i-20).map(x=>({x,z,floor:1,yaw:0,pitch:0,v2:true}))).find(q=>qaClear(q.x,q.z,q.floor,false,false,fixture)&&qaClear(q.x,q.z-.45,q.floor,false,false,fixture)&&!actionAt(fixture,{...p,...q}));
  if(!q)throw Error("No physical pickup fixture");Object.assign(p,q);view.yaw=0;view.pitch=0;
  fixture.drops=[{x:p.x,z:p.z-.42,floor:p.floor,item:{id:fixture.nextItemId++,type:"key"}}];
 }
 fixture.ghost.wakeRemaining=90;fixture.ghost.active=false;
 if(cross){
  p.echo={x:p.x,z:p.z,floor:p.floor};p.power=ECHO.duration-2;
  Object.assign(fixture.ghost,{x:p.x,z:p.z,floor:2,active:true,wakeRemaining:0,delay:0});
 }
 if(hunter){fixture.ghost.active=true;fixture.ghost.wakeRemaining=0;}
 refreshHUD();return window.__state();
};
window.__state=()=>{const p=fixture.players[0];return {light:p.light,requestedLight:view.light,crouch:view.crouch,skill:p.recharge,uses:p.noviceUses??0,hasThrow:("decoys" in fixture)||("decoyUses" in p),items:p.items.map(i=>i.type),ping:fixture.team.pings[0]?.kind??null,action:actionAt(fixture,p)?.kind??null};};
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||"[]"),headless:true});
 try{
 const cases=process.env.HUD_DESKTOP_ONLY==="1"?[[1280,720,false]]:[[568,320,true],[760,428,true],[1024,768,true],[1280,720,true],[390,844,true],[1280,720,false]];
 for(const [width,height,mobile] of cases){
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile});page.setDefaultTimeout(30000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(folder,"index.html")).href);await page.waitForFunction(()=>typeof window.__fixture==="function");
  if(await page.locator("#entry").isVisible())await page.locator("#enter").click();
  await page.waitForFunction(()=>document.querySelector("#loading").hidden);
  const state=()=>page.evaluate(()=>window.__state()),tap=async(id)=>{const b=await page.locator(id).boundingBox();assert(b);const x=b.x+b.width/2,y=b.y+b.height/2;if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);};
  const measure=()=>page.evaluate(()=>{
    const ids=["use","torch","crouch","skill","team","liveMinimap","belt","pockets","stick","calloutMenu"],h=document.querySelector("#hud").getBoundingClientRect(),turned=document.documentElement.classList.contains("turned");
    const rows={};for(const id of ids){const e=document.getElementById(id),r=e.getBoundingClientRect();if(!r.width||!r.height||getComputedStyle(e).visibility==="hidden")continue;
      const logical=turned?{x:r.y-h.y,y:h.right-r.right,width:r.height,height:r.width}:{x:r.x-h.x,y:r.y-h.y,width:r.width,height:r.height};rows[id]={...logical,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest("button")?.id??null};}
    return {turned,W:turned?h.height:h.width,H:turned?h.width:h.height,rows};
  });
  const overlap=(a,b)=>Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>.5&&Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>.5;
  function geometry(data,all=true){
   const r=data.rows,ids=all?["use","torch","crouch","skill","team"]:["crouch","skill","team"];
   for(const id of ids){assert(r[id],id+" missing");assert.equal(r[id].hit,id,id+" own hitbox");assert(r[id].x>=0&&r[id].y>=0&&r[id].x+r[id].width<=data.W+.5&&r[id].y+r[id].height<=data.H+.5,id+" viewport");
     for(const b of [...ids,"liveMinimap","pockets","stick"].filter(b=>b!==id&&r[b]))assert(!overlap(r[id],r[b]),JSON.stringify({width,height,id,b,r}));
   }
   if(all){assert(r.team.y>=r.liveMinimap.y+r.liveMinimap.height-.5,"signal below actual minimap");assert(r.use.width>r.torch.width&&r.use.width>r.skill.width);assert(r.torch.x>r.use.x&&r.torch.y<r.use.y);assert(r.crouch.x>r.use.x&&r.crouch.y>r.use.y);assert(r.skill.x<r.use.x&&r.skill.y>r.use.y);}
  }
  const initial=await page.evaluate(()=>window.__fixture());assert.equal(initial.action,"pickup");
  await page.locator("#liveMinimap").waitFor({state:"visible"});
  const data=await measure();geometry(data,mobile);
  assert.equal(await page.locator("#decoy").count(),0,"throw button removed from DOM");
  assert(!((await page.locator("#humanKeys").textContent()).includes("โยน")),"no outdated HUD throw instruction");
  if(mobile){
   const cdp=await page.context().newCDPSession(page);
   const point=await page.evaluate(()=>{const h=document.querySelector("#hud").getBoundingClientRect(),turn=document.documentElement.classList.contains("turned"),W=turn?h.height:h.width,H=turn?h.width:h.height,x=W*.17,y=H*.70;return turn?{x:h.right-y,y:h.top+x}:{x:h.left+x,y:h.top+y};});
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{...point,id:1}]});await page.waitForFunction(()=>!document.querySelector("#stick").hidden);
   geometry(await measure(),true);
   if(output)await page.screenshot({path:path.join(output,`human-${width}x${height}-${mobile?"touch":"desktop"}.png`)});
   await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await cdp.detach();
   await tap("#use");await page.waitForFunction(()=>window.__state().items.includes("key"));
   await tap("#torch");await page.waitForFunction(()=>window.__state().requestedLight);
   await tap("#torch");await page.waitForFunction(()=>!window.__state().requestedLight);
   await tap("#crouch");assert((await state()).crouch);
   await tap("#crouch");assert(!(await state()).crouch);
   await tap("#team");await page.locator("#calloutMenu").waitFor({state:"visible"});
   await tap("#calloutMenu [data-ping=danger]");await page.waitForFunction(()=>window.__state().ping==="danger");
   assert.equal(await page.locator(".skillUses").textContent(),"3");await tap("#skill");await page.waitForFunction(()=>window.__state().uses===1);
   assert.equal(await page.locator(".skillUses").textContent(),"2");assert((await page.locator("#charge").textContent()).length>0);
   await page.evaluate(()=>window.__fixture("blind",true));
   await page.locator("#liveMinimapCross").waitFor({state:"visible"});geometry(await measure(),true);
   if(output)await page.screenshot({path:path.join(output,`human-${width}x${height}-cross.png`)});
  }else{
   assert(!data.rows.use&&!data.rows.torch,"desktop keeps keyboard-first controls");
   await page.keyboard.press("KeyB");await page.waitForTimeout(100);assert.equal((await state()).hasThrow,false,"B does not create throw state");
   await page.keyboard.press("KeyE");await page.waitForFunction(()=>window.__state().items.includes("key"));
   await page.keyboard.press("KeyF");await page.waitForFunction(()=>window.__state().requestedLight);
   await page.keyboard.press("KeyX");assert((await state()).crouch);
   await page.keyboard.press("KeyR");await page.waitForFunction(()=>window.__state().uses===1);
   if(output)await page.screenshot({path:path.join(output,`human-${width}x${height}-desktop.png`)});
  }
  await page.evaluate(()=>window.__fixture("runner",false,true));
  assert(!(await page.locator("#hud").evaluate(e=>e.classList.contains("humanHud"))));
  assert(await page.locator("#team").isHidden());assert(await page.locator("#attack").isVisible());
  const ghost=await page.evaluate(()=>{const h=document.querySelector("#hud").getBoundingClientRect(),a=document.querySelector("#attack").getBoundingClientRect(),s=document.querySelector("#skill").getBoundingClientRect(),turned=document.documentElement.classList.contains("turned");return turned?{aRight:h.bottom-a.bottom,sRight:h.bottom-s.bottom,gap:s.left-a.right}:{aRight:h.right-a.right,sRight:h.right-s.right,gap:a.top-s.bottom};});
  assert(Math.abs(ghost.aRight-ghost.sRight)<1);assert(ghost.gap>=0,"hunter two-row spacing intact");
  assert.deepEqual(errors,[]);console.log(JSON.stringify({width,height,mobile,data,ghost,errors}));await page.close();
 }
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
