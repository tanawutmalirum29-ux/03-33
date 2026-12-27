// Actual main.js controls with a local practice fixture; no test hooks ship
// in the production build. CDP touch coordinates exercise real capture.
import assert from "node:assert/strict";
import fs from "node:fs/promises";import os from "node:os";import path from "node:path";
import {build} from "esbuild";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"trace-controls-"));
try{
 await fs.cp("public",folder,{recursive:true});
 const source=(await fs.readFile("src/main.js","utf8")).replace("  requestAnimationFrame(frame);","  requestAnimationFrame(frame);if(window.__manualTrace)return;");
 await build({stdin:{contents:source+`
import {traceTargets as qaTargets,traceAimTarget as qaTarget,traceStationLanding as qaLanding,TRACE as qaRules} from "./trace-perk.js";
import {height as qaHeight} from "./stairs.js";
window.__traceFixture=(map)=>{window.__manualTrace=true;syncScreen();resetRound();setChoice("quality","low");resize();
 const world=createPracticeGame({map,side:"ghost",ghostType:"warden",count:0,perk:"trace"});const h=world.ghost;
 Object.assign(h,map==="hospital"?{x:0,z:0,floor:11}:{x:0,z:-9.8,floor:2,v2:true},{active:true,wakeRemaining:0,skillLock:0,delay:0,perkRecharge:0});
 begin(world,0);finishFilm();view.yaw=0;view.pitch=0;refreshHUD();return window.__traceState();};
window.__traceState=()=>{const g=game.ghost;return {x:g.x,z:g.z,floor:g.floor,yaw:view.yaw,pitch:view.pitch,hold:traceGesture.active,aim:!!g.traceAiming,channel:g.traceChannel?.remaining||0,cd:g.perkRecharge||0,arrival:g.traceArrivalSeq||0,reason:g.traceOutcome?.reason,stick:{...stick}}};
window.__traceTick=(dt=.025)=>{update(performance.now(),dt);refreshHUD();scene.render(performance.now(),game,me,view,null);return window.__traceState();};
window.__traceTarget=()=>{const g=game.ghost,rows=qaTargets(game,g);for(const q of rows){const x=q.x-g.x,z=q.z-g.z,y=q.y-qaHeight(g)-qaRules.eyeY,aim={yaw:Math.atan2(-x,-z),pitch:Math.atan2(y,Math.hypot(x,z))};if(qaLanding(game,q.id)&&Math.abs(aim.pitch)<1.15&&qaTarget(game,g,aim.yaw,aim.pitch)?.id===q.id){Object.assign(view,aim);return q.id;}}throw Error("no selectable target");};
window.__traceLookAway=()=>{const g=game.ghost;for(let i=0;i<24;i++){const yaw=i*Math.PI/12;if(!qaTarget(game,g,yaw,0)){view.yaw=yaw;view.pitch=0;return;}}view.pitch=1.24;};
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const bin=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({headless:true,executablePath:bin?await bin.executablePath():process.env.CHROMIUM_EXECUTABLE,args:bin?bin.args:[]});
 try{for(const map of ["dorm","hospital"].filter(m=>!process.env.QA_MAP||process.env.QA_MAP===m)){
  const page=await browser.newPage({viewport:{width:760,height:428},hasTouch:true,isMobile:true});const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("http://127.0.0.1/**",r=>r.fulfill({path:path.join(folder,new URL(r.request().url()).pathname)}).catch(()=>r.abort()));
  await page.goto("http://127.0.0.1/index.html");await page.waitForFunction(()=>window.__traceFixture&&document.querySelector("#loading").hidden);if(await page.locator("#entry").isVisible())await page.locator("#enter").tap();
  const setup=()=>page.evaluate(m=>window.__traceFixture(m),map);const tick=(dt=.025)=>page.evaluate(dt=>window.__traceTick(dt),dt);const state=()=>page.evaluate(()=>window.__traceState());const cdp=await page.context().newCDPSession(page);
  const dispatch=(type,pts)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:pts.map(([id,x,y])=>({id,x,y}))});
  const button=async()=>{const r=await page.locator("#perkAction").boundingBox();return [r.x+r.width/2,r.y+r.height/2]};
  let from=await setup();let [bx,by]=await button();await dispatch("touchStart",[[1,bx,by]]);let a=await tick();assert(a.aim&&a.hold,JSON.stringify({map,from,a,bx,by,aria:await page.locator("#perkAction").getAttribute("aria-label")}));assert(await page.locator("#perkAction .perkUses").isHidden());assert(!(await page.locator("#traceCancel").count()));
  // Begin left movement after aim (previous code blocked this), then move
  // both touches: right thumb drags up, left thumb pushes into sprint.
  await dispatch("touchStart",[[1,bx,by],[2,105,285]]);await dispatch("touchMove",[[1,bx-24,by-85],[2,105,200]]);let b=await tick();
  assert(b.hold&&b.aim&&b.stick.forward>0&&b.stick.run,JSON.stringify(b));assert(b.pitch>a.pitch&&b.yaw!==a.yaw);assert(Math.hypot(b.x-from.x,b.z-from.z)>0,JSON.stringify(b));
  await dispatch("touchMove",[[1,bx+16,by+10],[2,105,200]]);let c=await tick();assert(c.aim&&c.pitch<b.pitch&&c.yaw!==b.yaw);assert(Math.hypot(c.x-b.x,c.z-b.z)>0);
  await dispatch("touchCancel",[]);let cancel=await tick();assert(!cancel.hold&&!cancel.aim&&!cancel.channel&&cancel.cd===0);
  // Left movement can also be held before activating the right perk.
  from=await setup();[bx,by]=await button();await dispatch("touchStart",[[2,105,285]]);await dispatch("touchMove",[[2,105,207]]);await tick();await dispatch("touchStart",[[2,105,207],[1,bx,by]]);let hold=await tick();assert(hold.aim&&hold.stick.forward>0);await page.evaluate(()=>window.__traceTarget());
  // Stop both pointers on a confirmed gold target, host still owns landing.
  await dispatch("touchEnd",[]);let release=await tick();assert(release.channel>1.47&&release.cd===0);for(let i=0;i<60;i++)release=await tick(.025);assert(release.arrival===1&&release.cd>=149.97&&!release.channel);assert((await page.locator("#perkAction b").textContent())==="150");
  // Real Q key and mouse look; Escape cancel instead of pause.
  await setup();await page.keyboard.down("q");let key=await tick();assert(key.aim);await page.keyboard.down("w");await page.mouse.move(250,220);await page.mouse.move(290,180);let walking=await tick();assert(walking.aim&&Math.hypot(walking.x-key.x,walking.z-key.z)>0);await page.keyboard.press("Escape");await page.keyboard.up("q");await page.keyboard.up("w");let end=await tick();assert(!end.aim&&!end.channel&&end.cd===0);assert.deepEqual(errors,[]);
  console.log("TRACE_UI_PASS",JSON.stringify({map,twoFingers:true,dragUpDownLeftRight:true,moveBeforeAndAfterAim:true,pointerCancel:true,cooldown:release.cd,keyboard:true}));await cdp.detach();await page.close();
 }}finally{await browser.close()}
}finally{await fs.rm(folder,{recursive:true,force:true})}
