// Actual game entrypoint with controlled closed-door fixture. No fixture hooks
// ship in production; temporary bundle is used for browser input and hitboxes.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
const reportOnly=process.env.REPORT_OVERLAP==="1",folder=await fs.mkdtemp(path.join(os.tmpdir(),"ghost-controls-fixture-"));
try{
 await fs.cp("public",folder,{recursive:true});
 const source=await fs.readFile("src/main.js","utf8");
 await build({stdin:{contents:source+`
import {roomDoorSpec,useRoomDoor,doorClosed} from "./room-door.js";
window.__fixture=(type="warden",perkId="golden")=>{
 resetRound();
 const world=newGame([0,1],{ghostSlot:0,investigation:true,ghostType:type,ghostPerk:perkId,careers:{1:"runner"}});
 begin(world,0);finishFilm();
 const d=roomDoorSpec(302,world),g=world.ghost,p=world.players[1];
 Object.assign(p,{x:d.x+d.side*.6,z:d.z,floor:d.floor,yaw:d.side*Math.PI/2,pitch:0});useRoomDoor(world,p);
 Object.assign(g,{active:true,wakeRemaining:0,x:d.x-d.side*.6,z:d.z,floor:d.floor,yaw:-d.side*Math.PI/2+Math.PI,pitch:0});
 view.yaw=-d.side*Math.PI/2;view.pitch=0;refreshHUD();
 return {closed:doorClosed(world,302),action:ghostInteraction(world,g)?.kind};
};
window.__action=()=>({push:game?.ghost.doorPush??null,closed:doorClosed(game,302),power:game?.ghost.power||0,attack:game?.ghost.attack?.phase??null});
window.__human=()=>{
 resetRound();const world=newGame([0],{investigation:true,careers:{0:"runner"}});begin(world,0);finishFilm();refreshHUD();
};
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||"[]"),headless:true});
 try{
  const sizes=[[568,320,true],[760,428,true],[390,844,true],[1280,720,false]];
  for(const [width,height,mobile] of sizes){
   const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile});page.setDefaultTimeout(30000);
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.goto(pathToFileURL(path.join(folder,"index.html")).href);
   await page.waitForFunction(()=>typeof window.__fixture==="function");
   if(await page.locator("#entry").isVisible())await page.locator("#enter").click();
   await page.waitForFunction(()=>document.querySelector("#loading").hidden);
   const first=await page.evaluate(()=>window.__fixture());assert.deepEqual(first,{closed:true,action:"doorForce"});
   await page.locator("#ghostInteract").waitFor({state:"visible"});
   const measure=()=>page.evaluate(()=>{
    const ids=["skill","ghostInteract","attack","perkAction"],hud=document.querySelector("#hud"),turn=document.documentElement.classList.contains("turned"),h=hud.getBoundingClientRect(),rows={};
    for(const id of ids){const e=document.getElementById(id),r=e.getBoundingClientRect();if(e.hidden)continue;
      const cx=r.x+r.width/2,cy=r.y+r.height/2;
      rows[id]={logical:turn?{x:r.y-h.y,y:h.right-r.right,width:r.height,height:r.width}:{x:r.x-h.x,y:r.y-h.y,width:r.width,height:r.height},screen:[cx,cy],hit:document.elementFromPoint(cx,cy)?.closest("button")?.id??null};}
    const W=turn?h.height:h.width,H=turn?h.width:h.height;
    const overlap=[];
    for(const [a,A] of Object.entries(rows))for(const [b,B] of Object.entries(rows))if(a<b){
     const r=A.logical,s=B.logical,x=Math.min(r.x+r.width,s.x+s.width)-Math.max(r.x,s.x),y=Math.min(r.y+r.height,s.y+s.height)-Math.max(r.y,s.y);
     if(x>.5&&y>.5)overlap.push([a,b,x,y]);
    }
    return {turn,W,H,rows,overlap};
   });
   let data=await measure();
   if(output)await page.screenshot({path:path.join(output,`ghost-${width}x${height}.png`)});
   if(!reportOnly){
    assert.equal(Object.keys(data.rows).length,4);assert.deepEqual(data.overlap,[]);
    for(const [id,r] of Object.entries(data.rows)){assert.equal(r.hit,id,id+" center must hit its own button");const a=r.logical;assert(a.x>=data.W/2+(mobile?53:0)&&a.x+a.width<=data.W+.5&&a.y>=0&&a.y+a.height<=data.H+.5,id+" outside action side");}
    if(mobile){
     // Touch at the extreme right edge of the movement half; the actual
     // floating stick is visible but remains disjoint from the four buttons.
     const padPoint=await page.evaluate(()=>{const h=document.querySelector("#hud").getBoundingClientRect(),turn=document.documentElement.classList.contains("turned"),W=turn?h.height:h.width,H=turn?h.width:h.height,x=W/2-8,y=H*.65;return turn?{x:h.right-y,y:h.top+x}:{x:h.left+x,y:h.top+y};});
     const cdp=await page.context().newCDPSession(page);
     await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{...padPoint,id:1}]});
     await page.waitForFunction(()=>!document.querySelector("#stick").hidden);
     const disjoint=await page.evaluate(()=>{const pad=document.querySelector("#stick").getBoundingClientRect();return ["skill","ghostInteract","attack","perkAction"].every(id=>{const b=document.getElementById(id).getBoundingClientRect();return pad.right<=b.left||b.right<=pad.left||pad.bottom<=b.top||b.bottom<=pad.top;});});
     assert(disjoint,"floating movement stick must not touch the ghost buttons");
     await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
     await page.waitForFunction(()=>document.querySelector("#stick").hidden);await cdp.detach();
    }
    // Actual pointer event, not synthetic JS click; no accidental skill or attack.
    const [x,y]=data.rows.ghostInteract.screen;if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
    await page.waitForFunction(()=>window.__action().push===302||!window.__action().closed);
    assert.equal((await page.evaluate(()=>window.__action())).power,0);assert.equal((await page.evaluate(()=>window.__action())).attack,null);
    // Positions remain stable across interaction disappears/remains disabled.
    data=await measure();assert.deepEqual(data.overlap,[]);
    const state=await page.evaluate(()=>window.__fixture("doll","silent"));assert.equal(state.action,"doorForce");
    await page.waitForFunction(()=>document.getElementById("skill").hidden&&document.getElementById("perkAction").hidden);
    const passive=await measure();assert.deepEqual(passive.overlap,[]);assert.equal(passive.rows.ghostInteract.hit,"ghostInteract");
   }
   const result={width,height,mobile,...data,errors};
   await page.evaluate(()=>window.__human());await page.waitForFunction(()=>!document.getElementById("skill").hidden&&document.getElementById("attack").hidden);
   result.humanSkill=await page.locator("#skill").boundingBox();
   assert.deepEqual(errors,[]);console.log(JSON.stringify(result));await page.close();
  }
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
