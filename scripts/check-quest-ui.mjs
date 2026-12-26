// Optional real Chromium UI smoke test. Uses the real authoritative quest
// engine and production DOM/CSS; no production connection or synthetic
// completion hooks in the actual game. Screenshots are of this UI harness,
// not footage from a live game world.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { build } from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const output=process.env.SCREENSHOT_DIR;
if(output)await fs.mkdir(output,{recursive:true});
const html=await fs.readFile("public/index.html","utf8"),css=await fs.readFile("public/style.css","utf8");
const panel=html.match(/<section id="questPanel"[\s\S]*?<\/section>/)?.[0];
const evidence=html.match(/<div id="questEvidence"[\s\S]*?<\/div>/)?.[0];
const overview=html.match(/<div id="questOverviewTabs"[\s\S]*?<div id="records"><\/div>/)?.[0];
const tracker=html.match(/<div id="questTrackHud"[\s\S]*?<\/div>/)?.[0];
assert(panel&&overview&&tracker&&evidence);
const code=await build({stdin:{contents:`
import {createQuestUI,createQuestTracker} from './src/quest-ui.js';
import {QUEST_TYPES,questAttempt,questView,tickQuestWork,questOverview} from './src/quest-work.js';
let world,player,spec,last=0,ui;
window.sent=[];window.tracks=[];window.mistakes=0;
const update=()=>ui.update(questView(world,player));
ui=createQuestUI(document,cmd=>{window.sent.push(cmd);questAttempt(world,player,spec,cmd);update();},{onMistake:()=>window.mistakes++});
window.openQuest=(type,offline=false,extra={})=>{
 ui.close();world={questEnabled:true,elapsedPlay:0,players:{0:{job:"runner",x:0,z:0,floor:3,lives:2}}};player=world.players[0];
 spec={id:"test:"+type,type,title:"ทดสอบ "+type,x:0,z:0,floor:3,seconds:1.2,checkSight:false,...(type==="cctv"&&!offline?{cameraIndices:[0,1,2,3]}:{}),...extra};
 questAttempt(world,player,spec,true);update();return questView(world,player);
};
window.viewQuest=()=>questView(world,player);
window.types=QUEST_TYPES;
window.addEventListener("keydown",e=>ui.key(e));window.addEventListener("keyup",e=>ui.keyUp(e));
window.addEventListener("blur",()=>ui.stopHold());
const frame=t=>{if(world){world.elapsedPlay+=Math.min(.05,(t-(last||t))/1000);tickQuestWork(world,.025);update();}last=t;requestAnimationFrame(frame);};requestAnimationFrame(frame);
const tracker=createQuestTracker(document,{onTrack:id=>tracks.push(id),labelLocation:q=>"ชั้น "+q.floor,labelOwner:s=>"เพื่อน "+s});
window.showOverview=()=>tracker.update([
{id:"a",title:"เปิดฟิวส์",status:"open",floor:10,progress:0,owner:null},
{id:"b",title:"ตรวจกล้อง",status:"working",floor:11,progress:.37,owner:"2"},
{id:"c",title:"ทางออก",route:0,status:"locked",floor:13,progress:0,owner:null},
{id:"d",title:"เอกสาร",status:"done",floor:12,progress:1,owner:"1"}
],true);window.tracked=()=>tracker.selected;
`,resolveDir:process.cwd()},bundle:true,write:false,format:"iife"});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||"[]"),headless:true});
try{
 for(const vp of [{width:568,height:320},{width:760,height:428},{width:390,height:844},{width:1280,height:720}]){
  const page=await browser.newPage({viewport:vp,hasTouch:vp.width<1000,isMobile:vp.width<1000});const errors=[];
  page.on("pageerror",e=>errors.push(e.message));page.setDefaultTimeout(10000);
  await page.setContent('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style></head><body><canvas id="world" style="background:linear-gradient(135deg,#172622,#364236)"></canvas><section id="hud"><div id="timer">03:33</div><div class="mission">'+tracker+'</div>'+evidence+panel+'</section><div style="position:absolute;left:8%;top:32%;width:38%">'+overview+'</div></body></html>');
  if(vp.height>vp.width)await page.evaluate(()=>document.documentElement.classList.add("turned"));
  await page.addScriptTag({content:code.outputFiles[0].text});
  const types=await page.evaluate(()=>window.types);
  for(const type of types){
    const initial=await page.evaluate(type=>window.openQuest(type),type);assert(initial,type);
    await page.locator("#questPanel").waitFor({state:"visible"});
    assert.equal(await page.locator("#questTitle").textContent(),"ทดสอบ "+type);
    assert(await page.locator("#questChoices button").count()>0);
    const rect=await page.locator("#questPanel").boundingBox();
    assert(rect.x>=-1&&rect.y>=-1&&rect.x+rect.width<=vp.width+1&&rect.y+rect.height<=vp.height+1,JSON.stringify({vp,type,rect}));
    assert(await page.evaluate(()=>document.querySelector("#questPanel").scrollWidth<=document.querySelector("#questPanel").clientWidth+1));
    assert(await page.evaluate(()=>{const panel=document.querySelector("#questPanel"),header=panel.querySelector(".questHeader").getBoundingClientRect(),prompt=panel.querySelector("#questPrompt").getBoundingClientRect();return document.documentElement.classList.contains("turned")||prompt.top>=header.bottom-1;}),"header overlap");
    if(output&&(vp.width===1280||vp.width===568))await page.screenshot({path:path.join(output,`quest-${type}-${vp.width}x${vp.height}.png`)});
    await page.waitForTimeout(300);
    assert.equal((await page.evaluate(()=>viewQuest())).progress,initial.progress,"idle progress "+type);
    // Browser input is deliberate physical press, never a timer-only completion.
    const index=initial.options.findIndex(o=>o.label===initial.clueKey);
    const b=page.locator('[data-option="'+index+'"]');
    await b.scrollIntoViewIfNeeded();
    const bb=await b.boundingBox(),x=bb.x+bb.width/2,y=bb.y+bb.height/2;
    if(vp.width<1000&&type==="wires"){
      const cdp=await page.context().newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
      await page.waitForTimeout(850);await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await cdp.detach();
    }else{
      await page.mouse.move(x,y);await page.mouse.down();
      await page.waitForTimeout(850);await page.mouse.up();
    }
    const after=await page.evaluate(()=>viewQuest());assert(after&&after.stage>=1,"hold progress "+type);
    const n=await page.evaluate(()=>sent.length);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>sent.length),n,"release stops "+type);
    await page.locator("#questCancel").click();assert.equal(await page.evaluate(()=>viewQuest()),null);
    assert(await page.locator("#questPanel").isHidden());
  }
  // Backup recorder has no live camera, but still exposes the evidence
  // symbol from its stored frame; the clue contains only the corner.
  if(vp.width===568){
    await page.evaluate(()=>openQuest("cctv",true));
    for(let i=0;i<6;i++){
      const v=await page.evaluate(()=>viewQuest());assert(v);
      if(v.evidence){
        assert(await page.locator(".questArchiveEvidence").isVisible());
        assert.equal(await page.locator(".questArchiveEvidence span").textContent(),v.evidence.label);
        assert(!v.clue.includes(v.evidence.label));break;
      }
      const index=v.options.findIndex(o=>o.label===v.clueKey),b=page.locator('[data-option="'+index+'"]');
      await b.scrollIntoViewIfNeeded();const r=await b.boundingBox();
      await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();await page.waitForTimeout(850);await page.mouse.up();
    }
    assert((await page.evaluate(()=>viewQuest())).evidence);
    if(output)await page.screenshot({path:path.join(output,"quest-cctv-backup-evidence.png")});
    await page.locator("#questCancel").click();
  }
  // Wrong electrical choice: host nonce rotates, one local spark/cue only.
  const wrong=await page.evaluate(()=>openQuest("wires"));
  const bad=wrong.options.findIndex(o=>o.label!==wrong.clueKey);
  const mistakesBefore=await page.evaluate(()=>mistakes);
  await page.locator('[data-option="'+bad+'"]').click();
  assert((await page.evaluate(()=>viewQuest())).notice.includes("ไม่ตรงเบาะแส"));
  assert.equal(await page.evaluate(()=>mistakes),mistakesBefore+1);
  assert(await page.locator("#questPanel").evaluate(e=>e.classList.contains("questSpark")));
  if(output&&vp.width===568)await page.screenshot({path:path.join(output,"quest-wiring-spark.png")});
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(()=>mistakes),mistakesBefore+1);
  assert(!await page.locator("#questPanel").evaluate(e=>e.classList.contains("questSpark")));
  await page.locator("#questCancel").click();
  if(vp.width===568){
    await page.evaluate(()=>openQuest("safe",false,{code:"309",baseSeconds:20}));
    const digitLabels=()=>page.locator("#questChoices .questChoiceLabel").allTextContents();
    assert.deepEqual(await digitLabels(),["1","2","3","4","5","6","7","8","9","0"]);
    assert.equal(await page.locator(".safeScreen").getAttribute("aria-label"),"ใส่รหัสแล้ว 0 จาก 3 หลัก");
    await page.keyboard.down("Digit3");await page.waitForTimeout(850);await page.keyboard.up("Digit3");
    assert.equal((await page.evaluate(()=>viewQuest())).stage,1);
    assert.equal(await page.locator(".safeScreen").getAttribute("aria-label"),"ใส่รหัสแล้ว 1 จาก 3 หลัก");
    const zero=page.locator("#questChoices button").filter({has:page.locator(".questChoiceLabel",{hasText:/^0$/})});
    await zero.scrollIntoViewIfNeeded();const rect=await zero.boundingBox();
    const touch=await page.context().newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}]});
    await page.waitForTimeout(850);await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await touch.detach();
    assert.equal((await page.evaluate(()=>viewQuest())).stage,2);
    assert.equal(await page.locator(".safeScreen").getAttribute("aria-label"),"ใส่รหัสแล้ว 2 จาก 3 หลัก");
    if(output)await page.screenshot({path:path.join(output,"quest-safe-keypad-ordered.png")});
    await page.keyboard.down("Numpad9");await page.waitForTimeout(850);await page.keyboard.up("Numpad9");
    const unlocked=await page.evaluate(()=>viewQuest());assert.equal(unlocked.stage,3);assert.equal(unlocked.visual,"direction");
    assert.equal(await page.locator("#questPanel").getAttribute("data-visual"),"direction");
    assert.equal(await page.locator(".safeScreen").count(),0);assert(await page.locator(".questSafeMechanism").isVisible());
    if(output)await page.screenshot({path:path.join(output,"quest-safe-mechanism.png")});
    const next=unlocked.options.findIndex(o=>o.label===unlocked.clueKey);
    await page.keyboard.down("Digit"+(next+1));await page.waitForTimeout(850);await page.keyboard.up("Digit"+(next+1));
    assert.equal((await page.evaluate(()=>viewQuest())).stage,4);
    await page.keyboard.press("Escape");assert.equal(await page.evaluate(()=>viewQuest()),null);
  }
  // Local overview only. Selecting a teammate task sends no engine command;
  // locked/completed not selectable; showing notes retains local selection.
  await page.evaluate(()=>showOverview());assert.equal(await page.locator(".questTrackRow").count(),4);
  assert((await page.locator("#questTrackButton").textContent()).includes("ภารกิจหลัก 1/3"));
  assert((await page.locator("#questOverview .questTrackHeading").last().textContent()).includes("ล็อกจนภารกิจหลักครบ"));
  assert(await page.locator('[data-id="c"]').isDisabled());assert(await page.locator('[data-id="d"]').isDisabled());
  const before=await page.evaluate(()=>sent.length);await page.locator('[data-id="b"]').click();
  assert.equal(await page.evaluate(()=>tracked()),"b");assert.equal(await page.evaluate(()=>sent.length),before);
  assert((await page.locator('[data-id="b"]').textContent()).includes("เพื่อน 2"));
  await page.locator("#questNotesTab").click();assert(await page.locator("#questOverview").isHidden());
  await page.locator("#questTasksTab").click();assert.equal(await page.locator('[data-id="b"]').getAttribute("aria-pressed"),"true");
  if(output)await page.screenshot({path:path.join(output,`quest-overview-${vp.width}x${vp.height}.png`)});
  assert.deepEqual(errors,[]);console.log("PASS quest UI",vp,types.length,"types, idle/hold/release/cancel/overview");
  await page.close();
 }
}finally{await browser.close();}
