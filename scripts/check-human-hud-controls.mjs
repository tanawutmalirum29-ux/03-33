// Production entrypoint, real V2 host actions, controlled test-only world.
// Uses actual Chromium touch/keyboard, no synthetic button handler invocation.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"human-hud-fixture-"));
try{
 await fs.cp("public",folder,{recursive:true});
 // A fixed tick keeps input and cooldown comparisons deterministic on software WebGL.
 const source=(await fs.readFile("src/main.js","utf8")).replace("  requestAnimationFrame(frame);",
   "  requestAnimationFrame(frame); if(window.__manualHUD)return;");
 await build({stdin:{contents:source+`
import {clear as qaClear} from './floor.js';
import {ECHO} from './echo.js';
let fixture;
window.__fixture=(job="novice",cross=false,hunter=false,perk="composure")=>{
 window.__manualHUD=true;syncScreen();resetRound();setChoice("quality","low");resize();
 fixture=newGame([0,1,2],{dormV2:true,investigation:true,ghostSlot:2,ghostType:"warden",ghostPerk:"golden",careers:{0:job,1:"runner"},humanPerks:{0:perk},spawnRandom:()=>.4,rescuePilot:true});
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
 if(hunter||job==="guard")Object.assign(fixture.ghost,{active:true,wakeRemaining:0,delay:0});
 if(job==="medic")fixture.players[1].lives=1;
 liveMinimap.hide();refreshHUD();return window.__state();
};
window.__tick=()=>{update(performance.now(),.05);refreshHUD();return window.__state();};
window.__draw=()=>scene.render(performance.now(),game,me,view,null);
window.__emptyBattery=()=>{fixture.players[0].items.find(i=>i.type==="light").battery=0;refreshHUD();};
window.__state=()=>{const p=fixture.players[0];return {light:p.light,requestedLight:view.light,crouch:view.crouch,skill:p.recharge,uses:p.noviceUses??0,hasThrow:("decoys" in fixture)||("decoyUses" in p),items:p.items.map(i=>i.type),ping:fixture.team.pings[0]?.kind??null,action:actionAt(fixture,p)?.kind??null};};
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||"[]"),headless:true});
 try{
 for(const mobile of process.env.HUD_DESKTOP_ONLY==="1"?[false]:[true,false]){
  const sizes=mobile?[[568,320],[480,270],[440,320],[320,320],[812,375],[640,360],[760,428],[844,390],[390,844],[768,1024],[1024,768]]:
    [[960,540],[1280,720],[1920,1080]];
  const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:mobile,isMobile:mobile});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("http://127.0.0.1/**",route=>{
    const asset=new URL(route.request().url()).pathname;
    return route.fulfill({path:path.join(folder,asset)}).catch(()=>route.abort());
  });
  await page.goto("http://127.0.0.1/index.html");
  await page.waitForFunction(()=>typeof window.__fixture==="function"&&document.querySelector("#loading").hidden);
  if(await page.locator("#entry").isVisible())await page.locator("#enter").click();
  const setup=(...args)=>page.evaluate(a=>window.__fixture(...a),args);
  const tick=()=>page.evaluate(()=>window.__tick());
  const tap=async sel=>{
    const b=await page.locator(sel).boundingBox();assert(b,sel);
    const x=b.x+b.width/2,y=b.y+b.height/2;
    if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
  };
  const measure=()=>page.evaluate(()=>{
    const h=document.querySelector("#hud").getBoundingClientRect(),turned=document.documentElement.classList.contains("turned");
    const rows={},actions=[];
    const selector="#actionGrid button,#liveMinimap,#belt,#stick,#calloutMenu,#calloutWheel,#firstAidPanel,#controls,#timer,.hudTools>button";
    for(const e of document.querySelectorAll(selector)){
      const r=e.getBoundingClientRect();
      if(!r.width||!r.height||getComputedStyle(e).visibility==="hidden")continue;
      const rect=turned?{x:r.y-h.top,y:h.right-r.right,w:r.height,h:r.width}:{x:r.x-h.left,y:r.y-h.top,w:r.width,h:r.height};
      if(e.closest("#actionGrid"))actions.push(e.id);
      rows[e.id]={...rect,hit:!e.matches("button")||document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest("button")===e};
    }
    return {turned,W:turned?h.height:h.width,H:turned?h.width:h.height,rows,actions};
  });
  async function check(job){
    const {W,H,rows,actions,turned}=await measure(),label=job+" "+W+"x"+H;
    const expected=job==="electrician"?["crouch","team","torch","use"]:["crouch","skill","team","torch","use"];
    assert.deepEqual(actions.sort(),expected,label);
    assert(rows.use.w>rows.torch.w&&rows.use.x>rows.torch.x);
    assert(rows.belt&&rows.liveMinimap);
    for(const [id,a] of Object.entries(rows)){
      assert(a.hit,label+" missed "+id);
      if(actions.includes(id))assert(a.x>=W/2&&a.w>=44&&a.h>=44,label+" "+id);
      if(id==="stick")continue;
      assert(a.x>=-.5&&a.y>=-.5&&a.x+a.w<=W+.5&&a.y+a.h<=H+.5,label+" "+id+" viewport "+JSON.stringify(a));
      for(const [other,b] of Object.entries(rows)){
        if(other===id)continue;
        const x=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),y=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
        assert(x<=.5||y<=.5,label+" overlap "+id+" / "+other+" "+JSON.stringify({a,b}));
      }
    }
    return {W,H,rows,turned};
  }
  const cdp=await page.context().newCDPSession(page);
  for(const [width,height] of sizes){
   const shot=async name=>{if(output)await page.screenshot({path:path.join(output,"human-"+width+"x"+height+"-"+name+".png")});};
   await page.setViewportSize({width,height});
   await page.evaluate(notch=>{
    document.body.style.setProperty("--ui-safe-right",notch?"44px":"");
    document.body.style.setProperty("--ui-safe-bottom",notch?"20px":"");
   },width===812);
   const initial=await setup("novice",false,false,"adrenaline");
   assert.equal(initial.action,"pickup");
   assert.equal(await page.locator("#decoy").count(),0);
   assert(!(await page.locator("#humanKeys").textContent()).includes("โยน"));
   const {W,H,rows,turned}=await check("novice");
   assert.equal(W,Math.max(width,height));assert.equal(turned,height>width);
   if(width===812)assert(rows.use.x+rows.use.w<=W-44&&rows.use.y+rows.use.h<=H-20);
   if(output&&[568,760,1280].includes(width))await page.evaluate(()=>window.__draw());
   await shot(mobile?"touch":"desktop");
   if(mobile){
    const point=(x,y,id)=>turned?{x:H-y,y:x,id}:{x,y,id};
    const move=point(W*.16,H*.55,1),torch=point(rows.torch.x+rows.torch.w/2,rows.torch.y+rows.torch.h/2,2);
    const fingers=(type,...touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type:"touch"+type,touchPoints});
    await fingers("Start",move);await page.locator("#stick").waitFor({state:"visible"});await check("novice");
    await fingers("Start",move,torch);assert((await tick()).requestedLight);
    assert(await page.locator("#stick").isVisible());await fingers("End");
    assert(await page.locator("#stick").isHidden());
    await tap("#torch");assert(!(await tick()).requestedLight);
    const team=point(rows.team.x+rows.team.w/2,rows.team.y+rows.team.h/2,1);
    await fingers("Start",team);
    await page.locator("#calloutWheel").waitFor({state:"visible"});
    await check("novice");if(width===320||width===568)await shot("wheel");
    await fingers("End");
    assert(await page.locator("#calloutWheel").isHidden());
   }else{
    await page.keyboard.press("KeyB");assert.equal((await tick()).hasThrow,false);
    await page.keyboard.press("KeyF");assert((await tick()).requestedLight);
    await tap("#torch");assert(!(await tick()).requestedLight);
   }
   if(mobile||width===1280)await tap("#use");else await page.keyboard.press("KeyE");
   assert((await tick()).items.includes("key"));
   assert(await page.locator("#use").isDisabled());
   await tap("#slots .slot:nth-child(3)");await tick();
   assert.equal(await page.locator("#slots .slot:nth-child(3)").getAttribute("aria-pressed"),"true");
   await tap("#drop");assert(!(await tick()).items.includes("key"));
   if(!mobile){await page.keyboard.press("KeyX");assert((await tick()).crouch);await page.keyboard.press("KeyX");}
   await tap("#crouch");assert((await tick()).crouch);
   await tap("#crouch");assert(!(await tick()).crouch);
   await tap("#team");await page.locator("#calloutMenu").waitFor({state:"visible"});await check("novice");
   await shot("team");
   await tap("#calloutMenu [data-ping=danger]");assert.equal((await tick()).ping,"danger");
   assert.equal(await page.locator(".skillUses").textContent(),"3");
   if(mobile)await tap("#skill");else await page.keyboard.press("KeyR");
   assert.equal((await tick()).uses,1);
   assert.equal(await page.locator(".skillUses").textContent(),"2");assert((await page.locator("#charge").textContent()).length>0);
   await check("novice");
   await page.evaluate(()=>window.__emptyBattery());
   assert(await page.locator("#torch").isDisabled());
   assert.equal(await page.locator("#torchCharge").textContent(),"0%");
   for(const [job,perk] of Object.entries({medic:"teamspirit",journalist:"instinct",electrician:"economy",guard:"hope",runner:"mastery",psychologist:"solidarity",blind:"devotion"})){
    await setup(job,job==="blind",false,perk);
    await check(job);
    assert.equal(await page.locator("#survivorPerk use").getAttribute("href"),"#i-perk-"+perk);
    assert.equal(await page.locator("#passiveJob").isVisible(),job==="electrician");
    if(job==="electrician"){await shot("passive");continue;}
    assert.equal(await page.locator("#skill use").getAttribute("href"),"#i-skill-"+job);
    if(job==="blind"){
     assert(await page.locator("#liveMinimapCross").isVisible());await shot("cross");
     await setup("blind");await tap("#skill");assert((await tick()).skill>0);
     continue;
    }
    if(job==="journalist")continue; // Full hold and release in check-journalist-ui.
    await tap("#skill");const state=await tick();
    if(job==="medic"){
     assert(await page.locator("#firstAidPanel").isVisible());await check(job);
     await tap(".aidCancel");assert(await page.locator("#firstAidPanel").isHidden());
    }else assert(state.skill>0,job+" did not activate");
   }
   await setup("runner",false,true);
   assert(await page.locator("#team").isHidden()&&await page.locator("#use").isHidden()&&await page.locator("#torch").isHidden());
   const ghost=await measure();
   const a=ghost.rows.attack,s=ghost.rows.skill;
   assert(a.hit&&s.hit&&Math.abs(a.x+a.w-s.x-s.w)<1&&a.y>=s.y+s.h,"hunter two-row spacing intact");
   assert.deepEqual(errors,[]);console.log("PASS",width,height,mobile?"touch":"mouse","all survivor jobs");
  }
  await cdp.detach();await page.close();
 }
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
