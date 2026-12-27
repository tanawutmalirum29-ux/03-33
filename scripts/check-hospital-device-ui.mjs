// Local Chromium proof against the production panel and actual host quest
// engine. Synthetic station/actor fixtures, not a WAN or full map playthrough.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {build} from "esbuild";
import {nextDuct} from "../src/dorm-vent.js";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
const html=await fs.readFile("public/index.html","utf8"),css=(await Promise.all(["style","work","ward"].map(name=>fs.readFile("public/"+name+".css","utf8")))).join("\n");
const panel=html.match(/<section id="questPanel"[\s\S]*?<\/section>/)?.[0],
 evidence=html.match(/<div id="questEvidence"[\s\S]*?<\/div>/)?.[0],
 tracker=html.match(/<div id="questTrackHud"[\s\S]*?<\/div>/)?.[0],
 overview=html.match(/<div id="questOverviewTabs"[\s\S]*?<div id="records"><\/div>/)?.[0];
assert(panel&&evidence&&tracker&&overview);
const code=await build({stdin:{contents:`
import {createQuestUI,createQuestTracker} from './src/quest-ui.js';
import {QUEST_TYPES,questAttempt,questView,tickQuestWork} from './src/quest-work.js';
import {orderedDeviceOptions} from './src/hospital-quest-control.js';
let game,p,spec,last=0;window.sent=[];window.mistakes=0;window.tracked=[];
const ui=createQuestUI(document,cmd=>{window.sent.push(cmd);questAttempt(game,p,spec,cmd);ui.update(questView(game,p));},{onMistake:()=>window.mistakes++});
window.openQuest=(type,offline=false)=>{
 ui.close();game={hospital:{},questEnabled:true,elapsedPlay:0,players:{0:{job:"runner",x:0,z:0,floor:11,lives:2}}};p=game.players[0];
 spec={id:"test:"+type,type,title:"ทดสอบ "+type,x:0,z:0,floor:11,seconds:1.2,baseSeconds:20,checkSight:false,...(type==="safe"?{code:"309"}:{}),...(type==="cctv"&&!offline?{cameraIndices:[0,2,5,7]}:{})};
 questAttempt(game,p,spec,true);ui.update(questView(game,p));return questView(game,p);
};
window.viewQuest=()=>questView(game,p);
window.types=QUEST_TYPES;window.order=options=>orderedDeviceOptions(options);
window.addEventListener("keydown",e=>ui.key(e));window.addEventListener("keyup",e=>ui.keyUp(e));
window.addEventListener("blur",()=>ui.stopHold());
const frame=t=>{if(game){game.elapsedPlay+=Math.min(.05,(t-(last||t))/1000);tickQuestWork(game,.025);ui.update(questView(game,p));}last=t;requestAnimationFrame(frame);};requestAnimationFrame(frame);
const track=createQuestTracker(document,{onTrack:id=>tracked.push(id),labelLocation:q=>"ชั้น "+q.floor,labelOwner:s=>"เพื่อน "+s});
window.showTracker=()=>track.update([
{id:"a",title:"งานใกล้",status:"open",x:1,z:0,floor:11,owner:null},
{id:"b",title:"งานไกล",status:"open",x:12,z:0,floor:11,owner:null},
{id:"c",title:"งานล็อก",status:"locked",x:0,z:0,floor:11,owner:null,lockReason:"ต้องคืนไฟก่อน"}
],true,{x:0,z:0,floor:11});
window.selectedTask=()=>track.selected;
`,resolveDir:process.cwd()},bundle:true,write:false,format:"iife"});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||"[]"),headless:true});
const results=[];
try{
 for(const vp of [{width:568,height:320},{width:1280,height:720}]){
  const mobile=vp.width<1000,page=await browser.newPage({viewport:vp,hasTouch:mobile,isMobile:mobile});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));page.setDefaultTimeout(10000);
  await page.setContent('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style></head><body><canvas id="world" style="background:linear-gradient(135deg,#172622,#364236)"></canvas><section id="hud"><div id="timer">03:33</div><div class="mission">'+tracker+'</div>'+evidence+panel+'</section><div style="position:absolute;left:8%;top:32%;width:38%">'+overview+'</div></body></html>');
  await page.addScriptTag({content:code.outputFiles[0].text});
  const cdp=await page.context().newCDPSession(page);
  const tap=async locator=>{await locator.scrollIntoViewIfNeeded();if(mobile)await locator.tap();else await locator.click();await page.waitForTimeout(210);};
  const drag=async(from,to)=>{
   await to.scrollIntoViewIfNeeded();const a=await from.boundingBox(),b=await to.boundingBox();
   assert(a&&b);const x=a.x+a.width/2,y=a.y+a.height/2,tx=b.x+b.width/2,ty=b.y+b.height/2;
   if(mobile){await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
     await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:tx,y:ty}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});}
   else {await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(tx,ty,{steps:3});await page.mouse.up();}
   await page.waitForTimeout(210);
  };
  const hold=async locator=>{
   await locator.scrollIntoViewIfNeeded();
   if(mobile){const b=await locator.boundingBox();await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});await page.waitForTimeout(850);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});}
   else{await page.keyboard.down("Space");await page.waitForTimeout(850);await page.keyboard.up("Space");}
   await page.waitForTimeout(210);
  };
  const types=await page.evaluate(()=>window.types);
  const tested=types;
  const modes=new Set(),screens=new Set();let checkpoints=0;
  for(const type of tested){
   const initial=await page.evaluate(t=>openQuest(t),type);assert(initial.control);
   await page.waitForTimeout(300);assert.equal((await page.evaluate(()=>viewQuest())).progress,0);
   for(let iteration=0;iteration<100;iteration++){
    const v=await page.evaluate(()=>viewQuest());if(!v)break;
    const c=v.control;assert(c);modes.add(c.mode);
    const rect=await page.locator("#questPanel").boundingBox();assert(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=vp.width+1&&rect.y+rect.height<=vp.height+1);
    assert(await page.evaluate(()=>document.querySelector("#questPanel").scrollWidth<=document.querySelector("#questPanel").clientWidth+1));
    const index=v.options.findIndex(o=>o.label===v.clueKey),option=page.locator('#questChoices [data-option="'+index+'"]');
    const key=type+"-"+c.mode+"-"+c.phase;
    if(output&&!screens.has(key)&&mobile){screens.add(key);await page.screenshot({path:path.join(output,key+".png")});}
    if(c.phase==="pipe"){await tap(page.locator('[data-pipe="'+nextDuct(c)+'"]'));}
    else if(c.phase==="source"){await tap(option);}
    else if(c.phase==="dial"){
     const sorted=await page.evaluate(options=>order(options),v.options),target=sorted.findIndex(o=>o.label===v.clueKey);
     if(c.position===target)await tap(page.locator("#questDeviceConfirm"));
     else await tap(page.locator((target-c.position+sorted.length)%sorted.length<=(c.position-target+sorted.length)%sorted.length?"#questDialNext":"#questDialPrev"));
    }else if(c.phase==="browse"){
     if(c.selected===v.options[index].value)await tap(page.locator("#questDeviceConfirm"));
     else await tap(option);
    }else if(c.phase==="select"){
     if(c.mode==="match")await drag(page.locator(".questWirePlug"),option);
     else if(c.mode==="lever")await drag(page.locator(".questLeverHandle"),option);
     else if(c.mode==="keypad"){
      assert.deepEqual(await page.locator("#questChoices .questChoiceLabel").allTextContents(),["1","2","3","4","5","6","7","8","9","0"]);
      if(!mobile){await page.keyboard.press("Digit"+v.options[index].label);await page.waitForTimeout(210);}else await tap(option);
     }else await tap(option);
    }else if(c.phase==="work"){
     await hold(page.locator("#questWorkAction"));
     const after=await page.evaluate(()=>viewQuest());
     assert(!after||after.stage>v.stage,"work did not finish "+type+" "+JSON.stringify(v));
     checkpoints++;
    }else assert.fail("unknown device phase");
   }
   assert.equal(await page.evaluate(()=>viewQuest()),null,type+" never completed");
  }
  // Wrong connection changes nonce, old stage remains, and local spark is one cue.
  await page.evaluate(()=>openQuest("wires"));let v=await page.evaluate(()=>viewQuest());
  // A long wire task starts with drawer phase. Advance to actual cable.
  while(v.control.mode!=="match"){
   if(v.control.phase==="select")await tap(page.locator('[data-option="'+v.options.findIndex(o=>o.label===v.clueKey)+'"]'));
   else if(v.control.phase==="work")await hold(page.locator("#questWorkAction"));
   v=await page.evaluate(()=>viewQuest());
  }
  let idx=v.options.findIndex(o=>o.label===v.clueKey);
  await tap(page.locator('[data-option="'+idx+'"]'));v=await page.evaluate(()=>viewQuest());
  const nonce=v.nonce,stage=v.stage,wrong=v.options.findIndex(o=>o.label!==v.clueKey),before=await page.evaluate(()=>mistakes);
  await tap(page.locator('[data-option="'+wrong+'"]'));
  const wrongState=await page.evaluate(()=>viewQuest());assert.notEqual(wrongState.nonce,nonce);assert.equal(wrongState.stage,stage);assert.equal(wrongState.control.phase,"source");
  assert.equal(await page.evaluate(()=>mistakes),before+1);
  await tap(page.locator("#questCancel"));assert.equal(await page.evaluate(()=>viewQuest()),null);
  await page.evaluate(()=>showTracker());assert((await page.locator(".questRecommendation").textContent()).includes("งานใกล้"));
  assert.equal(await page.evaluate(()=>selectedTask()),null,"recommendation must not auto-select");
  assert((await page.locator(".questLockReason").last().textContent()).includes("ต้องคืนไฟก่อน"));
  await tap(page.locator(".questRecommendation"));assert.equal(await page.evaluate(()=>selectedTask()),"a");
  assert.deepEqual(errors,[]);results.push({viewport:vp,types:tested.length,checkpoints,modes:[...modes],errors});await cdp.detach();await page.close();
 }
 console.log(JSON.stringify({status:"PASS",results}));
}finally{await browser.close();}
