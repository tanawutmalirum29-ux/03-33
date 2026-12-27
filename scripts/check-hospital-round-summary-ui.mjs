// Browser QA: temporary bundle of the real entrypoint, scene, result UI and
// host scoring. Inject only controlled terminal fixtures, never ship hooks.
import assert from "node:assert/strict";
import {checkResultCards} from "./team-layout.mjs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"round-summary-fixture-"));
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
try{
 await fs.cp("public",folder,{recursive:true});
 const source=await fs.readFile("src/main.js","utf8");
 await build({stdin:{contents:source+`
import {finishRound} from './round-outcome.js';
window.__testRound=(count,role,escaped,legacy=false)=>{
 const jobsList=["runner","medic","blind","guard"],perks=["hope","composure","keen","mechanic","endurance","lastchance","devotion","mastery"];
 const slots=Array.from({length:count+1},(_,i)=>i),ghostSlot=count;
 const world=newGame(slots,{map:"hospital",ghostSlot,ghostType:"doll",ghostPerk:"golden",secondGhost:{type:"blackout",perk:"silent"},careers:Object.fromEntries(slots.map((s,i)=>[s,jobsList[i%4]])),humanPerks:Object.fromEntries(slots.map((s,i)=>[s,perks[i%8]])),names:Object.fromEntries(slots.map((s,i)=>[s,i===count?"ผู้ล่าทดสอบ":i===0?"ชื่อภาษาไทยยาวทดสอบ":"เพื่อน "+(i+1)])),botSlots:[1],rescuePilot:true,spawnRandom:()=>.3});
 const meSlot=role==="hunter"?ghostSlot:0;
 begin(world,meSlot);
 if(escaped){
  for(let i=escaped;i<count;i++){if(i===count-2){removePlayer(world,i);continue;}world.players[i].lives=0;world.players[i].eliminated=true;}
  world.hospital.escapedSlots=Array.from({length:escaped},(_,i)=>i);
  for(const slot of world.hospital.escapedSlots)world.players[slot].escapeRoute=3;
  world.hospital.escapedRoute=3;world.hospital.escape="เฮลิคอปเตอร์";
 }
 world.ghost.catches=3;world.seconds=121;
 finishRound(world,escaped?"won":"lost",escaped?undefined:"time");
 finishFilm();return world.roundOutcome;
};
window.__clearTestRound=()=>resetRound();
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||"[]"),headless:true});
 try{
 const cases=[{width:568,height:320,mobile:true,count:8,role:"human",escaped:4},{width:390,height:844,mobile:true,count:8,role:"hunter",escaped:3},{width:1024,height:768,mobile:true,count:8,role:"human",escaped:5},{width:1280,height:720,mobile:false,count:8,role:"hunter",escaped:5}];
 for(const c of cases){
  const page=await browser.newPage({viewport:{width:c.width,height:c.height},hasTouch:c.mobile,isMobile:c.mobile});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));page.setDefaultTimeout(30000);
  await page.goto(pathToFileURL(path.join(folder,"index.html")).href);await page.waitForFunction(()=>typeof window.__testRound==="function");
  if(await page.locator("#entry").isVisible())await page.locator("#enter").click();
  await page.waitForFunction(()=>document.querySelector("#loading").hidden);
  const result=await page.evaluate(c=>window.__testRound(c.count,c.role,c.escaped),c);
  await page.locator("#roundSummary").waitFor({state:"visible"});
  assert(!/เกินครึ่ง|ครึ่งหนึ่ง|ต่ำกว่าครึ่ง/.test(await page.locator("#roundSummary").textContent()),"summary shows result, not explanation");
  assert.equal(await page.locator(".roundActor").count(),c.count+2);
  assert.equal(await page.locator(".roundPortrait img").count(),c.count+2);
  await page.waitForFunction(()=>[...document.querySelectorAll(".roundPortrait img")].every(i=>i.complete&&i.naturalWidth>0));
  assert.equal(await page.locator(".roundPerkHead svg").count(),c.count+2);
  assert.equal(await page.locator(".roundSelf").count(),1);
  await checkResultCards(page);
  assert.equal(await page.locator("#roundSummary").getAttribute("data-winner"),result.winner);
  assert.equal(await page.locator(".roundScoreBar").getAttribute("aria-valuenow"),String(c.escaped));
  assert((await page.locator("#outcome").textContent()).includes(result.winner==="draw"?"เสมอ":c.role==="hunter"?(result.winner==="hunter"?"คุณชนะ":"คุณแพ้"):(result.winner==="survivors"?"คุณชนะ":"คุณแพ้")));
  assert.equal(await page.locator(".roundActor[data-status=escaped]").count(),c.escaped);
  assert.equal(await page.locator(".roundActor[data-status=dead]").count(),c.count-c.escaped-(c.escaped<c.count-1?1:0));
  assert.equal(await page.locator(".roundActor[data-status=disconnected]").count(),c.escaped<c.count-1?1:0);
  assert(await page.evaluate(()=>[document.querySelector("#box"),...document.querySelectorAll("#roundSummary,.roundTeam,.roundActor")].every(e=>e.scrollWidth<=e.clientWidth+2)),"no horizontal overflow");
  await page.screenshot({path:output?path.join(output,`round-${c.width}x${c.height}.png`):undefined});
  await page.locator("#homeButton").scrollIntoViewIfNeeded();
  assert(await page.locator("#homeButton").isVisible());
  assert.deepEqual(errors,[]);
  await page.evaluate(()=>window.__clearTestRound());assert.equal(await page.locator("#roundSummary .roundActor").count(),0);assert(await page.locator("#roundSummary").isHidden());
  console.log(JSON.stringify({viewport:[c.width,c.height],winner:result.winner,escaped:result.escaped,total:result.total,role:c.role,portraits:c.count+2,errors}));
  await page.close();
 }
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
