// Real production entry point (no state injection, no simulated game ticks).
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs/promises";
import {pathToFileURL} from "node:url";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
console.log("BROWSER_STARTING");
const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:binary?binary.args:["--no-sandbox","--enable-unsafe-swiftshader"]});
console.log("BROWSER_READY");
const out=process.env.SCREENSHOT_DIR;if(out)await fs.mkdir(out,{recursive:true});
const url=process.env.QA_URL||pathToFileURL(path.resolve("dist/index.html")).href;
const cases=[{w:568,h:320},{w:1024,h:768},{w:1280,h:720},{w:390,h:844}];
try{
 for(const {w,h} of cases.filter(c=>!process.env.QA_SIZE||process.env.QA_SIZE===c.w+"x"+c.h)){
  console.log("CASE",w,h);const size=w+"x"+h,p=await browser.newPage({viewport:{width:w,height:h},hasTouch:w!==1280,isMobile:w!==1280,deviceScaleFactor:1});
  p.setDefaultTimeout(60000);const errors=[];p.on("pageerror",e=>{errors.push(e.message);console.error("PAGE_ERROR",e.message)});
  const tap=async selector=>{const loc=p.locator(selector);if(w!==1280)await loc.tap();else await loc.click();};
  const visible=sel=>p.locator(sel).isVisible();
  const screenshot=async name=>{if(out)await p.screenshot({path:path.join(out,size+"-"+name+".png")});};
  const inspect=async section=>p.evaluate(section=>{
    const box=document.querySelector("#box"),view=document.querySelector("#"+section);
    const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
    const buttons=[...view.querySelectorAll("button")].filter(e=>e.getClientRects().length&&!e.disabled);
    const check=el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {id:el.id||el.textContent.trim(),r:rect(el),inside:r.x>=-.5&&r.y>=-.5&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5,hit:!!hit&&(el===hit||el.contains(hit))};};
    return {box:rect(box),overflow:[box.scrollWidth-box.clientWidth,box.scrollHeight-box.clientHeight,view.scrollWidth-view.clientWidth,view.scrollHeight-view.clientHeight],buttons:buttons.map(check),portraits:[...view.querySelectorAll("img")].filter(e=>e.getClientRects().length).every(i=>i.complete&&i.naturalWidth>0),footer:rect(view.querySelector(".setupFooter")),card:rect(view.querySelector(".setupCast"))};
  },section);
  const valid=state=>{assert(state.overflow.every(i=>i<=1),JSON.stringify(state));assert(state.buttons.every(b=>b.inside&&b.hit),JSON.stringify(state));assert(state.portraits,"A visible model portrait did not load");};
  const selected=(selector)=>p.locator(selector).getAttribute("aria-pressed");
  await p.goto(url,{waitUntil:"domcontentloaded"});console.log("ENTRY_LOADED",size);await p.waitForFunction(()=>document.querySelector("#loading").hidden);
  console.log("LOADING_READY",size);if(await visible("#entry"))await tap("#enter");
  await tap("#solo");console.log("SOLO_OPENED",size);await p.locator("#prepare").waitFor({state:"visible"});
  await p.waitForFunction(()=>document.querySelector("#soloHumanPortrait").hidden||document.querySelector("#soloHumanPortrait").naturalWidth>0);
  let a=await inspect("prepare");console.log("SOLO_LAYOUT",size,JSON.stringify(a));valid(a);await screenshot("solo");
  if(process.env.QA_CHARACTERS){await tap("#soloJob");await tap('#choiceList button[value="psychologist"]');await tap(".characterConfirm");
  await tap("#soloGhost");await tap('#choiceList button[value="shadow"]');await tap(".characterConfirm");
  await p.waitForFunction(()=>document.querySelector("#soloGhostPortrait").complete);}
  let b=await inspect("prepare");valid(b);assert.deepEqual(b.footer,a.footer);assert.deepEqual(b.card,a.card);
  await tap('#prepare [data-map-id="hospital"]');assert.equal(await selected('#prepare [data-map-id="hospital"]'),"true");
  await tap("#soloCount");await tap('#choiceList button[value="2"]');await tap("#soloPair");
  await tap("#difficulty");await tap('#choiceList button[value="easy"]');
  await screenshot("solo-hospital");
  await tap("#openPractice");await p.locator("#practice").waitFor({state:"visible"});
  assert.equal(await selected('[data-practice-map="hospital"]'),"true","initial training map inherits selected solo map");
  const c=await inspect("practice");console.log("PRACTICE_LAYOUT",size,JSON.stringify(c));valid(c);await screenshot("practice-human");
  await tap('[data-practice-map="dorm"]');await tap('[data-practice-side="ghost"]');
  let d=await inspect("practice");console.log("GHOST_LAYOUT",size,JSON.stringify(d));valid(d);assert.deepEqual(c.footer,d.footer);assert.deepEqual(c.card,d.card);await screenshot("practice-ghost");
  await tap("#back");assert.equal(await selected('#prepare [data-map-id="hospital"]'),"true","training choice must not mutate solo map");
  await tap("#openPractice");assert.equal(await selected('[data-practice-map="dorm"]'),"true");
  // Each viewport actually launches a role/map combination selected in the UI.
  const map=w===568||w===1280?"dorm":"hospital",side=w===568||w===1024?"human":"ghost";
  await tap('[data-practice-map="'+map+'"]');await tap('[data-practice-side="'+side+'"]');
  if(side==="ghost"&&process.env.QA_CHARACTERS){await tap("#practiceGhost");await tap('#choiceList button[value="warden"]');await tap(".characterConfirm");}
  await tap("#practicePlay");await p.locator("#hud").waitFor({state:"visible"});
  assert.equal(await p.locator("#hud").evaluate(e=>e.classList.contains("hospital")),map==="hospital");
  assert.equal(await p.locator("#hud").evaluate(e=>e.classList.contains("humanHud")),side==="human");
  assert(await visible("#practiceSandboxToggle"));
  await tap("#practiceSandboxToggle");assert(await visible("#practiceSandbox"));await tap("#practiceSandboxClose");
  // Closing the sandbox recaptures the desktop pointer. Use the game's
  // pause shortcut there and the on-screen button on touch devices.
  if(w===1280)await p.keyboard.press("p");else await tap("#pause");
  await p.locator("#practiceReset").waitFor({state:"visible"});await tap("#practiceReset");
  await p.locator("#hud").waitFor({state:"visible"});
  assert.equal(await p.locator("#hud").evaluate(e=>e.classList.contains("hospital")),map==="hospital");
  assert.equal(await p.locator("#hud").evaluate(e=>e.classList.contains("humanHud")),side==="human");
  await tap("#pause");await tap("#quit");await tap("#leaveNow");
  await tap("#solo");await tap("#openPractice");
  assert.equal(await selected('[data-practice-map="'+map+'"]'),"true","training map retained on returning to setup");
  assert.equal(await selected('[data-practice-side="'+side+'"]'),"true");
  // Two selected ally bots and 2 hunters in solo; ordinary HUD does not expose sandbox.
  await tap("#back");await tap("#play");if(await visible("#skip"))await tap("#skip");
  await p.locator("#hud").waitFor({state:"visible"});
  assert.equal(await p.locator("#hud").evaluate(e=>e.classList.contains("hospital")),true);
  assert.equal(await p.locator("#playerRoster .rosterPlayer").count(),3);
  assert(!(await visible("#practiceSandboxToggle")));
  assert.deepEqual(errors,[]);
  console.log("ROUND_SETUP_PASS",JSON.stringify({size,map,side,soloBots:3,stable:true,errors}));await p.close();
 }
}finally{await browser.close();}
