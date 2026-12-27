// Actual game entrypoint with controlled closed-door fixture. No fixture hooks
// ship in production; temporary bundle is used for browser input and hitboxes.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {build} from "esbuild";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
const reportOnly=process.env.REPORT_OVERLAP==="1",folder=await fs.mkdtemp(path.join(os.tmpdir(),"ghost-controls-fixture-"));
try{
 await fs.cp("public",folder,{recursive:true});
 // Advance the real game explicitly so that countdowns and pointer holds
 // can be compared in the same phase even on software-rendered CI machines.
 const source=(await fs.readFile("src/main.js","utf8")).replace("  requestAnimationFrame(frame);",
   "  requestAnimationFrame(frame); if(window.__manualHUD)return;");
 await build({stdin:{contents:source+`
import {roomDoorSpec,useRoomDoor,doorClosed} from "./room-door.js";
window.__fixture=(type="warden",perkId="golden")=>{
 window.__manualHUD=true;syncScreen();resetRound();setChoice("quality","low");resize();
 const world=newGame([0,1],{ghostSlot:0,investigation:true,ghostType:type,ghostPerk:perkId,careers:{1:"runner"}});
 begin(world,0);finishFilm();
 const d=roomDoorSpec(302,world),g=world.ghost,p=world.players[1];
 Object.assign(p,{x:d.x+d.side*.6,z:d.z,floor:d.floor,yaw:d.side*Math.PI/2,pitch:0});useRoomDoor(world,p);
 Object.assign(g,{active:true,wakeRemaining:0,skillLock:0,delay:0,x:d.x-d.side*.6,z:d.z,floor:d.floor,yaw:-d.side*Math.PI/2+Math.PI,pitch:0});
 view.yaw=-d.side*Math.PI/2;view.pitch=0;refreshHUD();
 return {closed:doorClosed(world,302),action:ghostInteraction(world,g)?.kind};
};
window.__patch=fields=>{Object.assign(game.ghost,fields);refreshHUD();};
window.__practiceShadow=()=>{
 resetRound();
 const world=createPracticeGame({map:"dorm",side:"ghost",ghostType:"shadow",count:1,perk:"golden"});
 begin(world,0);finishFilm();
 window.__patch({active:true,wakeRemaining:0,skillLock:0,delay:0,shadowActive:true});
};
window.__tick=()=>{
 update(performance.now(),.05);refreshHUD();
 const g=game.ghost;
 return {push:g.doorPush,closed:doorClosed(game,302),power:g.power||0,attack:g.attack?.phase??null,
   gold:g.goldTime||0,listen:g.listenTime||0,crouch:g.crouch,aim:!!g.traceAiming,yaw:view.yaw,pitch:view.pitch};
};
window.__human=()=>{
 resetRound();const world=newGame([0],{investigation:true,careers:{0:"runner"}});begin(world,0);finishFilm();refreshHUD();
};
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||"[]"),headless:true});
 try{
  for(const mobile of [true,false]){
   const sizes=mobile?[[568,320],[480,270],[440,320],[320,320],[812,375],[640,360],[760,428],[844,390],[390,844],[768,1024],[1024,768]]:[[960,540],[1280,720],[1920,1080]];
   const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:mobile,isMobile:mobile});
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   // Use the fixture as a browser origin, without starting a server or
   // requiring local file navigation permissions.
   await page.route("http://127.0.0.1/**",route=>{
    const asset=new URL(route.request().url()).pathname;
    return route.fulfill({path:path.join(folder,asset)}).catch(()=>route.abort());
   });
   await page.goto("http://127.0.0.1/index.html");
   await page.waitForFunction(()=>typeof window.__fixture==="function"&&document.querySelector("#loading").hidden);
   if(await page.locator("#entry").isVisible())await page.locator("#enter").click();
   const fixture=(type,perk)=>page.evaluate(([t,p])=>window.__fixture(t,p),[type,perk]);
   const tick=()=>page.evaluate(()=>window.__tick());
   const patch=fields=>page.evaluate(f=>window.__patch(f),fields);
   const press=async ([x,y])=>mobile?page.touchscreen.tap(x,y):page.mouse.click(x,y);
   const cdp=await page.context().newCDPSession(page);
   async function pointer(type,[x,y]=[]){
    if(mobile)return cdp.send("Input.dispatchTouchEvent",{type:"touch"+type,touchPoints:type==="End"?[]:[{x,y,id:1}]});
    if(type==="End")return page.mouse.up();
    await page.mouse.move(x,y);
    if(type==="Start")await page.mouse.down();
   }

   async function check(expected){
    const data=await page.evaluate(()=>{
     const h=document.querySelector("#hud").getBoundingClientRect(),turn=document.documentElement.classList.contains("turned");
     const W=turn?h.height:h.width,H=turn?h.width:h.height,rows={},overlap=[],actions=[];
     for(const e of document.querySelectorAll("#actionGrid button,#shadowRangeInfo,.hudTools>button,#liveMinimap,#timer,#place,#controls,#prompt,#stick,#notice,#soundDirections")){
      const r=e.getBoundingClientRect();
      if(!r.width||getComputedStyle(e).visibility==="hidden")continue;
      const id=e.id||"doll"+e.dataset.index,screen=[r.x+r.width/2,r.y+r.height/2];
      const logical=turn?{x:r.y-h.y,y:h.right-r.right,w:r.height,h:r.width}:{x:r.x-h.x,y:r.y-h.y,w:r.width,h:r.height};
      const button=e.matches("button");
      if(e.closest("#actionGrid")&&id!=="shadowRangeInfo")actions.push(id);
      rows[id]={...logical,screen,disabled:e.disabled,hit:!button||document.elementFromPoint(...screen)?.closest("button")===e};
     }
     const watched=new Set([...actions,"timer","shadowRangeInfo","liveMinimap"]);
     for(const [a,r] of Object.entries(rows))for(const [b,s] of Object.entries(rows)){
      if(a>=b||!watched.has(a)&&!watched.has(b))continue;
      if(Math.min(r.x+r.w,s.x+s.w)-Math.max(r.x,s.x)>.5&&Math.min(r.y+r.h,s.y+s.h)-Math.max(r.y,s.y)>.5)overlap.push([a,b]);
     }
     return {turn,W,H,rows,actions,overlap};
    });
    if(reportOnly){console.log(JSON.stringify(data));return data;}
    const {W,H,rows,actions,overlap}=data,where=W+"x"+H+" "+expected.join(",");
    assert.deepEqual(actions.sort(),[...expected].sort(),where);
    assert.deepEqual(overlap,[],where+" overlaps "+JSON.stringify(overlap));
    for(const [id,r] of Object.entries(rows)){
     assert(r.hit,where+" missed "+id);
     if(!actions.includes(id))continue;
     assert(r.w>=44&&r.h>=44&&r.x>=W/2&&r.x+r.w<=W+.5&&r.y>=0&&r.y+r.h<=H+.5,where+" "+id+" "+JSON.stringify(r));
    }
    return data;
   }
   for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    await page.evaluate(notch=>{
     document.body.style.setProperty("--ui-safe-right",notch?"44px":"");
     document.body.style.setProperty("--ui-safe-bottom",notch?"20px":"");
    },width===812);
    assert.deepEqual(await fixture("warden","golden"),{closed:true,action:"doorForce"});
    const base=["attack","crouch","ghostInteract"],regular=[...base,"skill","perkAction"];
    const {W,H,turn,rows}=await check(regular);
    assert.equal(turn,height>width);
    assert.equal(W,Math.max(width,height));
    if(width===812)assert(rows.attack.x+rows.attack.w<=W-44&&rows.attack.y+rows.attack.h<=H-20);
    const shot=async name=>{if(output)await page.screenshot({path:path.join(output,name+"-"+width+"x"+height+".png")});};
    await shot("ghost");
    if(reportOnly)continue;
    await patch({skillLock:30});
    const locked=await check(regular);
    assert(locked.rows.perkAction.disabled&&locked.rows.skill.disabled&&!locked.rows.attack.disabled);
    assert.deepEqual(locked.rows.skill.screen,rows.skill.screen);
    await patch({skillLock:0});
    if(mobile){
     // At the far right edge of the movement half, on the bottom row.
     const x=W/2-1,y=rows.attack.y+rows.attack.h/2;
     await pointer("Start",turn?[H-y,x]:[x,y]);
     await page.locator("#stick").waitFor({state:"visible"});
     await check(regular);await pointer("End");
    }
    await press(rows.ghostInteract.screen);
    const interact=await tick();
    assert(interact.push===302||!interact.closed);
    assert.equal(interact.attack,null);assert.equal(interact.power,0);
    await fixture("warden","golden");
    await press(rows.crouch.screen);assert((await tick()).crouch);
    await press(rows.perkAction.screen);assert((await tick()).gold>0);
    await press(rows.skill.screen);assert((await tick()).power>0);
    await fixture("blackout","listen");
    await check(regular);await press(rows.perkAction.screen);assert((await tick()).listen>0);
    await press(rows.perkAction.screen);assert.equal((await tick()).listen,0);
    await press(rows.skill.screen);assert((await tick()).power>0);
    await fixture("doll","silent");
    const passive=await check(base);
    await press(passive.rows.attack.screen);assert.equal((await tick()).attack,"windup");
    await fixture("cursedDoll","trace");
    const dolls=[...base,"perkAction","doll0","doll1"];
    const pair=await check(dolls);assert(pair.rows.doll0.disabled&&pair.rows.doll1.disabled);
    await shot("dolls");
    await pointer("Start",pair.rows.perkAction.screen);assert((await tick()).aim);
    const aim=await check(["attack","crouch","perkAction"]);
    const angle=await tick();await pointer("Move",[pair.rows.perkAction.screen[0]-30,pair.rows.perkAction.screen[1]-30]);
    const rotated=await tick();assert(rotated.aim&&(rotated.yaw!==angle.yaw||rotated.pitch!==angle.pitch));
    await page.keyboard.press("Escape");await pointer("End");assert(!(await tick()).aim);
    await check(dolls);
    await patch({cursedSwapRemaining:.7});
    assert(await page.locator("#perkAction").isDisabled());
    await fixture("shadow","golden");
    await check(regular);
    const shadow=["attack","perkAction","shadowDash","shadowCancel"];
    await patch({shadowActive:true});
    const active=await check(shadow);
    assert(await page.locator("#shadowRangeInfo").isHidden());assert.equal(await page.locator("#shadowRange").count(),0);
    await press(active.rows.shadowCancel.screen);await tick();
    assert(await page.locator("#shadowDash").isHidden()&&await page.locator("#skill").isDisabled());
    await page.evaluate(()=>window.__practiceShadow());
    await check(shadow);
    assert(await page.locator("#shadowRangeInfo").isVisible());
    await check(shadow);await shot("shadow");
    // Maximum number of simultaneous hearing cues beside the training readout.
    await page.evaluate(()=>{
     const sounds=document.getElementById("soundDirections");
     sounds.hidden=false;
     for(const arrow of sounds.children)arrow.hidden=false;
    });
    await check(shadow);
    await page.evaluate(()=>window.__human());
    assert(await page.locator("#skill").isVisible()&&await page.locator("#attack").isHidden());
    assert.deepEqual(errors,[]);
    console.log("PASS",width,height,mobile?"touch":"mouse","all hunters");
   }
   await cdp.detach();await page.close();
  }
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
