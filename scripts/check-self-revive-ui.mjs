// Actual game entry point and native rescue intent, using a controlled local
// match fixture. No fixture hooks ship in the production bundle.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {build} from "esbuild";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"self-rescue-hud-"));
try{
 await fs.cp("public",folder,{recursive:true});
 const source=(await fs.readFile("src/main.js","utf8")).replace("  requestAnimationFrame(frame);","  requestAnimationFrame(frame);if(window.__manualHUD)return;");
 await build({stdin:{contents:source+`
 import {beginDown,finishDown} from "./rescue.js";
 window.__rescueHUD=(map)=>{
  window.__manualHUD=true;syncScreen();resetRound();setChoice("quality","low");resize();
  const world=newGame([0,1,2],{map,dormV2:map==="dorm",ghostSlot:2,careers:{0:"engineer",1:"runner"},rescuePilot:true,selfRevive:true,questEnabled:true,investigation:true});
  begin(world,0);finishFilm();refreshHUD();
  captions.clear();captions.add({text:"หลักฐานทดสอบ ดูภารกิจบริเวณซ้ายบน"});readLines(.1,false);
  beginDown(game,game.players[0],{x:game.players[0].x,z:game.players[0].z,floor:game.players[0].floor});
  game.players[0].downed.remaining=26;game.ghost.active=false;game.ghost.wakeRemaining=300;
  refreshHUD();scene.render(performance.now(),game,me,view,null);
  return !!game.players[0].downed;
 };
 window.__rescuePing=()=>game.team.pings[0]??null;
 window.__selfTick=()=>{update(performance.now(),.025);refreshHUD();return {active:!!game.players[0].downed?.self,remaining:game.players[0].downed?.remaining,progress:game.players[0].downed?.progress};};
 window.__selfProgress=()=>{advanceRound(game,{},7.475);refreshHUD();return game.players[0].downed?.progress;};
 window.__recoverHUD=()=>{finishDown(game,game.players[0]);refreshHUD();};
 `,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:["--no-sandbox","--enable-unsafe-swiftshader"],headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1024,height:592},isMobile:true,hasTouch:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("http://127.0.0.1/**",route=>route.fulfill({path:path.join(folder,new URL(route.request().url()).pathname)}).catch(()=>route.abort()));
  await page.goto("http://127.0.0.1/index.html");await page.waitForFunction(()=>typeof window.__rescueHUD==="function"&&document.querySelector("#loading").hidden);
  if(await page.locator("#entry").isVisible())await page.locator("#enter").click();
  for(const [width,height] of [[1024,592],[568,320]])for(const map of ["dorm","hospital"]){
   await page.setViewportSize({width,height});
   assert(await page.evaluate(map=>window.__rescueHUD(map),map));
   const q=await page.evaluate(()=>{
    const $=id=>document.getElementById(id),r=$( "use").getBoundingClientRect(),c=$( "downClock").getBoundingClientRect(),m=$( "missionCaption").getBoundingClientRect();
    return {use:$( "use").textContent,clock:$( "downClock").textContent,center:Math.abs(c.x+c.width/2-innerWidth/2)<2,
     side:m.left<innerWidth*.35&&m.right<=innerWidth*.5,caption:!$( "missionCaption").hidden,
     subtitle:$( "subtitle").hidden,prompt:!$( "prompt").textContent,threat:!$( "threat").textContent,
     hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest("button")===$( "use"),size:{w:r.width,h:r.height}};
   });
   assert(q.use.includes("ชุบตัวเอง")&&q.clock==="26 วิ"&&q.center&&q.side&&q.caption&&q.subtitle&&q.prompt&&q.threat&&q.hit&&q.size.w>=44&&q.size.h>=44,JSON.stringify(q));
   const help=await page.locator("#rescueCall").boundingBox();
   assert(help&&help.width>=44&&help.height>=44);
   assert(await page.locator("#rescueCall").evaluate(e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest("button")===e;}));
   await page.locator("#use").tap();
   const state=await page.evaluate(()=>window.__selfTick());
   assert(state.active,JSON.stringify(state));
   assert(Math.abs((await page.evaluate(()=>window.__selfProgress()))-2.5)<1e-5);
   assert((await page.locator("#use").textContent()).includes("50%"));
   await page.locator("#rescueCall").tap();
   assert.equal((await page.evaluate(()=>window.__rescuePing())).kind,"rescue");
   if(process.env.SCREENSHOT_DIR){await fs.mkdir(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,map+"-"+width+".png")});}
   await page.evaluate(()=>window.__recoverHUD());assert(await page.locator("#downClock").isHidden());
   assert(!(await page.locator("#use").textContent()).includes("ชุบตัวเอง"));assert(await page.locator("#rescueCall").isHidden());
   console.log("SELF_REVIVE_HUD_PASS",map,width,height,JSON.stringify(q));
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
