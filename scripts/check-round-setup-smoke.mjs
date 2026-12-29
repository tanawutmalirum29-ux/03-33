// Fast browser integration: real built entrypoint and its actual click handlers.
// Uses DOM button activation to avoid animation/screenshot waits on SwiftShader.
// Actual touch hit targets are independently checked with elementFromPoint.
import assert from "node:assert/strict";
import path from "node:path";
import {pathToFileURL} from "node:url";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:binary?binary.args:["--no-sandbox","--enable-unsafe-swiftshader"]});
try{
 const page=await browser.newPage({viewport:{width:568,height:320},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 page.setDefaultTimeout(60000);let errs=[];page.on("pageerror",e=>errs.push(e.message));
 await page.goto(process.env.QA_URL||pathToFileURL(path.resolve("dist/index.html")).href,{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>document.querySelector("#loading").hidden);
 const result=await page.evaluate(()=>{
  const $=s=>document.querySelector(s),click=s=>{const el=$(s);if(!el||el.disabled)throw Error("Missing/disabled "+s);el.click();};
  const is=s=>$(s).getAttribute("aria-pressed")==="true";
  const inspect=id=>{
   const box=$("#box"),section=$("#"+id),controls=[...section.querySelectorAll("button")].filter(e=>e.getClientRects().length&&!e.disabled);
   const b=controls.map(e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return [e.id||e.dataset.practiceMap||e.dataset.mapId||e.dataset.practiceSide,r.x>=-.5&&r.y>=-.5&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5&&!!t&&(t===e||e.contains(t))];});
   return {section:id,overflow:[box.scrollWidth-box.clientWidth,box.scrollHeight-box.clientHeight,section.scrollWidth-section.clientWidth,section.scrollHeight-section.clientHeight],controls:b};
  };
  window.__inspectRoundSetup=inspect;
  if(!$("#entry").hidden)click("#enter");
  click("#solo");const solo=inspect("prepare");click('[data-map-id="hospital"]');click("#soloCount");click('#choiceList button[value="2"]');click("#soloPair");
  if($("#home #watchArena")||!$("#prepare #watchArena"))throw Error("Bot arena must be inside solo setup");
  click("#watchArena");
  if($("#arenaSetup").hidden||!is('[data-arena-map="hospital"]')||!$("#arenaWatch").hidden)throw Error("Missing arena setup");
  const choose=(button,value)=>{
   click(button);click('#choiceList button[value="'+value+'"]');
   if($("#choiceList .characterConfirm"))click("#choiceList .characterConfirm");
  };
  if($("#survivorsLevel").textContent!=="ผู้เชี่ยวชาญ"||$("#huntersLevel").textContent!=="ผู้เชี่ยวชาญ")throw Error("Expert defaults");
  choose("#survivorsLevel","normal");choose("#huntersLevel","hard");
  choose("#survivorsCount","1");choose("#huntersCount","1");
  if($("#arenaTotal").textContent!=="บอท 2 / 10")throw Error("Minimum team size");
  click("#arenaFull");choose("#arenaScope","full");
  click("#arenaShuffle");
  if($("#arenaTotal").textContent!=="บอท 10 / 10"||!is('[data-arena-map="hospital"]'))throw Error("Randomization changed game settings");
  choose("#huntersGrid .botRole","warden");
  choose("#survivorsGrid .botRole","kairos");choose("#survivorsGrid .botPerk","quiet");
  choose("#huntersGrid .botSeat:last-child .botRole","osman");choose("#huntersGrid .botSeat:last-child .botPerk","golden");
  click("#huntersGrid .botRole");
  if(!$('#choiceList [value="osman"]').disabled)throw Error("Duplicate Osman available");
  click("#popupBack");
  if($("#survivorsLevel").textContent!=="ปกติ"||$("#huntersLevel").textContent!=="ยาก")throw Error("Lost bot levels");
  const arena=inspect("arenaSetup");
  for(const [map,label] of [["hospital","โรงพยาบาลร้าง"],["dorm","หอพักต้องห้าม"],["arena","หอปีกคู่"]]){
   click('[data-arena-map="'+map+'"]');click("#arenaPlay");
   if($("#arenaWatch").hidden||!$("#panels").hidden||$("#arenaRoster").children.length!==10||$("#arenaMapName").textContent!==label||
      !$("#arenaProgress").textContent.endsWith("/8")||!$("#arenaIdentity").textContent.includes("ไครอส")||!$("#arenaIdentity").textContent.includes("ปกติ")||!$("#arenaSkill").textContent.includes("ย่องเบา"))throw Error("Wrong arena "+map);
   const status=$("#arenaStatus");
   if(status.children.length!==8||status.querySelectorAll(".rosterSanity").length!==8||status.querySelector(".photoRow")||
      status.querySelector("button:enabled")||status.scrollWidth>status.clientWidth+1)throw Error("Wrong real-world status bar "+map);
   click("#arenaLeave");
   if(status.children.length)throw Error("Status remained on exit");
   if($("#arenaSetup").hidden||!$("#huntersGrid .botSeat:last-child .botRole").textContent.includes("ออสมัน"))throw Error("Lost team on return");
  }
  click("#back");
  if(!$("#arenaWatch").hidden||$("#panels").hidden||$("#prepare").hidden||!is('[data-map-id="hospital"]')||!is("#soloPair"))throw Error("Lost solo setup on arena exit");
  click("#openPractice");const inherited=is('[data-practice-map="hospital"]'),human=inspect("practice");
  click('[data-practice-map="dorm"]');click('[data-practice-side="ghost"]');const ghost=inspect("practice");
  click("#back");const soloIndependent=is('[data-map-id="hospital"]');
  click("#openPractice");const trainingRetained=is('[data-practice-map="dorm"]')&&is('[data-practice-side="ghost"]');
  return {solo,human,ghost,arena,inherited,soloIndependent,trainingRetained};
 });
 const valid=state=>{assert(state.overflow.every(n=>n<=1),JSON.stringify(state));assert(state.controls.every(c=>c[1]),JSON.stringify(state));};
 console.log("COMPACT",JSON.stringify(result));valid(result.arena);valid(result.solo);valid(result.human);valid(result.ghost);assert(result.inherited&&result.soloIndependent&&result.trainingRetained);
 for(const [width,height] of [[1024,768],[1280,720],[390,844]]){
  await page.setViewportSize({width,height});
  await page.waitForFunction(([w,h])=>(w<h)===document.documentElement.classList.contains("turned"),[width,height],{timeout:12000});
  const state=await page.evaluate(()=>{
   const practice=()=>window.__inspectRoundSetup("practice"),ghost=practice();
   document.querySelector('[data-practice-side="human"]').click();const human=practice();
   document.querySelector("#back").click();const solo=window.__inspectRoundSetup("prepare");document.querySelector("#watchArena").click();
   const arena=window.__inspectRoundSetup("arenaSetup");
   document.querySelector("#back").click();document.querySelector("#openPractice").click();
   document.querySelector('[data-practice-side="ghost"]').click();return {ghost,human,solo,arena};
  });console.log("VIEWPORT",width,height,JSON.stringify(state));valid(state.arena);valid(state.solo);valid(state.human);valid(state.ghost);
 }
 // Launch both map/role combinations from the visible setup. No direct state mutation.
 const launch=async(map,side)=>{
  return page.evaluate(([map,side])=>{
   const $=s=>document.querySelector(s),click=s=>$(s).click();
   click('[data-practice-map="'+map+'"]');click('[data-practice-side="'+side+'"]');click("#practicePlay");
   const status=()=>({visible:!$("#hud").hidden,hospital:$("#hud").classList.contains("hospital"),human:$("#hud").classList.contains("humanHud"),sandbox:!$("#practiceSandboxToggle").hidden});
   const before=status();
   click("#practiceSandboxToggle");const admin=!$("#practiceSandbox").hidden;click("#practiceSandboxClose");
   click("#pause");click("#practiceReset");const reset=status();
   click("#pause");click("#quit");click("#leaveNow");click("#solo");click("#openPractice");
   const retained=$('[data-practice-map="'+map+'"]').getAttribute("aria-pressed")==="true";
   return {before,admin,reset,retained};
  },[map,side]);
 };
 for(const [map,side] of [["dorm","human"],["hospital","ghost"]]){
  const state=await launch(map,side);console.log("PRACTICE_LAUNCH",map,side,JSON.stringify(state));
  assert.deepEqual(state.before,{visible:true,hospital:map==="hospital",human:side==="human",sandbox:true});assert.deepEqual(state.reset,state.before);assert(state.admin&&state.retained);
 }
 assert.deepEqual(errs,[]);console.log("ROUND_SETUP_SMOKE_PASS");
}finally{await browser.close();}
