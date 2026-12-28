// Real entrypoint and host simulation, controlled corridor fixture.
// Temporary hooks only; no fake pointer events or selection in the game.
import {HUMAN_WALK} from "../src/movement-speeds.js";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
const modern=process.env.DORM_V2==="1",reportOnly=process.env.REPRODUCE_ONLY==="1",folder=await fs.mkdtemp(path.join(os.tmpdir(),"belt-multitouch-"));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
try{
 await fs.cp("public",folder,{recursive:true});
 const source=await fs.readFile("src/main.js","utf8");
 await build({stdin:{contents:source+`
import {addItem} from './inventory.js';
import {clear as qaClear} from './floor.js';
let fixture;
window.__fixture=(modern=false)=>{
 resetRound();setChoice("quality","low");resize();fixture=newGame([0,1],{dormV2:modern,investigation:true,ghostSlot:1,careers:{0:"runner"},spawnRandom:()=>.4,rescuePilot:true});
 begin(fixture,0);finishFilm();const p=fixture.players[0];
 // A physical, collision-checked corridor fixture with enough walkable
 // distance to observe movement before, during and after a real second tap.
 const candidates=modern?[{x:-22,z:10,floor:1,yaw:-Math.PI/2}]:[...Array.from({length:30},(_,i)=>({x:0,z:12-i,floor:3,yaw:0})),...Array.from({length:30},(_,i)=>({x:0,z:12-i,floor:2,yaw:0}))];
 const q=candidates.find(q=>Array.from({length:modern?141:49},(_,i)=>qaClear(q.x-Math.sin(q.yaw)*i*.25,q.z-Math.cos(q.yaw)*i*.25,q.floor,false,false,fixture)).every(Boolean));
 if(!q)throw Error("No safe corridor fixture");Object.assign(p,q,{pitch:0});
 view.yaw=q.yaw;view.pitch=0;fixture.ghost.wakeRemaining=90;fixture.ghost.active=false;
 addItem(fixture,"key",p);belt.choose(p,0);refreshHUD();
 return window.__read();
};
window.__read=()=>{const p=fixture.players[0];return {x:p.x,z:p.z,floor:p.floor,selected:belt.current(p)?.type,light:p.light,requestedLight:view.light,wards:p.items.filter(i=>i.type==="ward").length,running:p.running,motion:p.motion,elapsed:fixture.dorm?.elapsed??(RULES.seconds-fixture.seconds),stickForward:stick.forward,movePointer:movement?.id??null,captured:!!movement&&canvas.hasPointerCapture(movement.id),keyW:keys.has("KeyW"),items:p.items.map(x=>x.type)};};
window.__down=()=>{const p=fixture.players[0];p.downed={remaining:60,progress:0,helper:null};refreshHUD();};
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||"[]"),headless:true});
 try{
 for(const [width,height,mobile] of [[568,320,true],[760,428,true],[390,844,true],[1280,720,false]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile});page.setDefaultTimeout(30000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(folder,"index.html")).href);
  await page.waitForFunction(()=>typeof window.__fixture==="function");
  if(await page.locator("#entry").isVisible())await page.locator("#enter").click();
  await page.waitForFunction(()=>document.querySelector("#loading").hidden);
  const state=()=>page.evaluate(()=>window.__read());
  const start=await page.evaluate(modern=>window.__fixture(modern),modern);assert.equal(start.selected,"light");assert.deepEqual(start.items,["light","ward","key"]);
  const getSlot=i=>page.locator("#slots .slot").nth(i);
  let result;
  if(mobile){
   const cdp=await page.context().newCDPSession(page);
   const origin=await page.evaluate(()=>{const r=document.querySelector("#world").getBoundingClientRect(),turn=document.documentElement.classList.contains("turned"),W=turn?r.height:r.width,H=turn?r.width:r.height,x=W*.22,y=H*.65;return turn?{x:r.right-y,y:r.top+x,turn}:{x:r.left+x,y:r.top+y,turn};});
   const delta=modern&&width===760?29:58;
   const first={x:origin.x,y:origin.y,id:1},moving={x:first.x+(origin.turn?delta:0),y:first.y+(origin.turn?0:-delta),id:1};
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[first]});
   await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[moving]});
   await page.waitForFunction(()=>window.__read().motion>.1&&window.__read().captured);
   const before=await state();
   await page.evaluate(()=>{window.qaPointers=[];for(const t of ["pointerdown","pointerup","pointercancel","lostpointercapture","click"])document.addEventListener(t,e=>window.qaPointers.push([e.type,e.pointerId,e.isPrimary,e.target.id||e.target.className]),true);});
   const tapWhileMoving=async (index,proveMove=false)=>{
    const box=await getSlot(index).boundingBox(),second={x:box.x+box.width/2,y:box.y+box.height/2,id:2};
    assert(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest(".slot")!=null,second),"belt hit-test");
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[moving,second]});
    const during=await state();
    // Both fingers stay down until the host has physically moved. Do not
    // infer walking from just the final substep's running bit: a tiny
    // floating-point frame remainder can be stationary after a long move.
    if(proveMove&&!reportOnly)await page.waitForFunction(p=>Math.hypot(window.__read().x-p.x,window.__read().z-p.z)>.20,during);
    const twoHeld=await state();
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[second]});
    await page.waitForTimeout(120);return {during,twoHeld,after:await state()};
   };
   const wardTap=await tapWhileMoving(1,true);
   const keyTap=await tapWhileMoving(2,true);
   if(!reportOnly){
    assert.equal(wardTap.after.selected,"ward");assert.equal(wardTap.after.wards,1,"selecting not same-item activation");
    assert.equal(keyTap.after.selected,"key");assert.equal(keyTap.after.wards,1);
    for(const proof of [wardTap,keyTap]){
      for(const s of [proof.during,proof.twoHeld,proof.after]){assert(s.captured);assert.equal(s.movePointer,before.movePointer);assert.equal(s.running,false);assert(s.stickForward>.5);}
      assert(distance(proof.during,proof.twoHeld)>.2,"host advances with both fingers held");
      const pace=distance(proof.during,proof.twoHeld)/(proof.twoHeld.elapsed-proof.during.elapsed);
      const expected=HUMAN_WALK*Math.min(1,delta/37);
      assert(Math.abs(pace-expected)<.25,JSON.stringify({pace,expected,proof}));
    }
    assert(distance(before,keyTap.after)>.1,"actual host advances while secondary finger taps");
    if(output)await page.screenshot({path:path.join(output,`belt-${width}x${height}-selected-key.png`)});
    const lightTap=await tapWhileMoving(0);assert.equal(lightTap.after.selected,"light");assert.equal(lightTap.after.requestedLight,false,"selecting light must not toggle");
    const toggleTap=await tapWhileMoving(0);assert.equal(toggleTap.after.requestedLight,true,"same selected light toggles once");
    const offTap=await tapWhileMoving(0);assert.equal(offTap.after.requestedLight,false,"same selected light toggles once");
    if(output)await page.screenshot({path:path.join(output,`belt-${width}x${height}-moving.png`)});
   }
   const held=await state();await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await page.waitForFunction(()=>window.__read().movePointer===null);
   if(!reportOnly)assert(held.captured);await cdp.detach();
   result={before,wardTap,keyTap,held,pointers:await page.evaluate(()=>window.qaPointers)};
  }else{
   await page.keyboard.down("KeyW");await page.waitForFunction(()=>window.__read().motion>.1&&window.__read().keyW);
   const before=await state();await page.keyboard.press("Digit2");await page.waitForTimeout(140);const wardTap=await state();
   await page.keyboard.press("Digit3");await page.waitForTimeout(140);const keyTap=await state();
   assert.equal(wardTap.selected,"ward");assert.equal(keyTap.selected,"key");assert(wardTap.keyW&&keyTap.keyW);assert(distance(before,wardTap)>.1&&distance(wardTap,keyTap)>.1);
   assert(Math.abs(distance(before,keyTap)/(keyTap.elapsed-before.elapsed)-HUMAN_WALK)<.25,"host continues at walking pace during key presses");
   assert.equal(keyTap.wards,1);assert.equal(keyTap.requestedLight,false);
   await page.keyboard.up("KeyW");
   result={before,wardTap,keyTap};
  }
  if(!reportOnly){
    await page.evaluate(modern=>window.__fixture(modern),modern);
    if(mobile)await getSlot(1).tap();else{await getSlot(1).focus();await page.keyboard.press("Enter");}
    const single=await state();assert.equal(single.selected,"ward");assert.equal(single.wards,1,"one primary/accessibility activation selects, not consumes");
    await page.evaluate(modern=>window.__fixture(modern),modern);await page.evaluate(()=>window.__down());
    const before=await state();await page.keyboard.press("Digit2");await page.mouse.wheel(0,100);await page.waitForTimeout(180);assert.equal((await state()).selected,before.selected,"downed cannot switch hidden belt");
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({width,height,mobile,modern,result,errors}));await page.close();
 }
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
