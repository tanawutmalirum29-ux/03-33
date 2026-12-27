// Real game entrypoint, actual lobby UI and host seat authority with an
// isolated in-memory signaling fixture. No fixture hooks ship in the game.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"seat-hit-fixture-"));
try{
 await fs.cp("public",folder,{recursive:true});
 const source=await fs.readFile("src/main.js","utf8");
 await build({stdin:{contents:source+`
import {seatAt,seatCount} from './room.js';
let authority;
const members=[1];
function fixtureLobby(isHost){
 return {host:isHost,inGame:false,closed:false,status:"ready",economy:true,everyReady:true,
  members:()=>members,connected:()=>members.map(slot=>({slot})),canStart:()=>true,
  snapshot:()=>({code:"TEST99",host:isHost,token:"fixture-token"}),close(){},applyLiveMap(){},
  voice:{status:()=>"off",update(){},speech:()=>[],activeSpeakers:()=>[],musicSpeaking:()=>false},
  send(msg){
   if(isHost)return;
   if(msg.type==="seat-reply"){replySeatRequest(authority,1,msg.id,msg.decision);showRoom(roomFor(authority,1),1);}
   if(msg.type==="seat-move"){requestSeat(authority,1,msg.index,msg.expected,msg.fromIndex);showRoom(roomFor(authority,1),1);}
  }
 };
}
window.__fixture=(expanded,guest=false)=>{
 lobby=null;resetRound();authority=createRoom("normal","ทดสอบโฮสต์",expanded);syncMembers(authority,members);
 lobby=fixtureLobby(!guest);showRoom(guest?roomFor(authority,1):authority,guest?1:0);
};
window.__guest=()=>{lobby=fixtureLobby(false);showRoom(roomFor(authority,1),1);};
window.__state=()=>({host:seatIndex(authority,0),guest:seatIndex(authority,1),bots:[...authority.botSlots],seats:Array.from({length:seatCount(authority)},(_,i)=>seatAt(authority,i)??null),requests:authority.seatRequests.map(r=>({...r}))});
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||"[]"),headless:true});
 try{
 for(const [width,height,mobile] of [[568,320,true],[760,428,true],[390,844,true],[1024,768,true],[1280,720,false]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile});page.setDefaultTimeout(30000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(folder,"index.html")).href);
  await page.waitForFunction(()=>typeof window.__fixture==="function");
  if(await page.locator("#entry").isVisible())await page.locator("#enter").click();
  await page.waitForFunction(()=>document.querySelector("#loading").hidden);
  const state=()=>page.evaluate(()=>window.__state());
  const tap=async x=>mobile?page.touchscreen.tap(x.x,x.y):page.mouse.click(x.x,x.y);
  const rect=idx=>page.locator("#roster .seat").nth(idx);
  const coords=async (idx,kind)=>{
   await rect(idx).scrollIntoViewIfNeeded();
   return page.evaluate(({idx,kind})=>{
    const seat=document.querySelectorAll("#roster .seat")[idx],r=seat.getBoundingClientRect(),a=seat.querySelector(".seatAction"),b=a.getBoundingClientRect(),turned=document.documentElement.classList.contains("turned");
    const W=turned?r.height:r.width,H=turned?r.width:r.height;
    const logical=(x,y)=>turned?{x:r.right-y,y:r.top+x}:{x:r.left+x,y:r.top+y};
    const actionX=turned?b.top-r.top:b.left-r.left,actionY=turned?r.right-b.right:b.top-r.top,actionW=turned?b.height:b.width,actionH=turned?b.width:b.height;
    const point=kind==="plus"?logical(actionX+actionW*.5,actionY+actionH*.5):
      kind==="halo"?logical(actionX+1.5,actionY+1.5):
      kind==="gap"?logical(actionX-2,actionY+actionH*.5):
      kind==="lower"?logical(W*.82,H*.85):kind==="left"?logical(W*.20,H*.23):logical(W*.50,H*.50);
    return {...point,hit:document.elementFromPoint(point.x,point.y)?.closest("button")?.className||"",W,H,actionW,actionH};
   },{idx,kind});
  };
  const hit=async(i,kind,expected)=>{
   const p=await coords(i,kind);assert(p.hit.includes(expected),JSON.stringify({width,height,i,kind,p,expected}));await tap(p);return p;
  };
  for(const expanded of [false,true]){
   await page.evaluate(e=>window.__fixture(e),expanded);
   const n=expanded?10:5;assert.equal(await page.locator("#roster .seat").count(),n);
   // Real touch samples: centre, left-upper and lower-right are moves;
   // top-right add control and its forgiving halo only add; gap does nothing.
   const empty=expanded?5:2;
   const original=await state();
   const points={};
   for(const kind of ["center","left","lower","plus","halo","gap"]){points[kind]=await coords(empty,kind);}
   for(const kind of ["center","left","lower"])assert(points[kind].hit.includes("seatSelect"),JSON.stringify({width,height,expanded,kind,points}));
   for(const kind of ["plus","halo"])assert(points[kind].hit.includes("seatAction"),JSON.stringify({width,height,expanded,kind,points}));
   assert(!/seatSelect|seatAction/.test(points.gap.hit),JSON.stringify({width,height,expanded,points}));
   await tap(points.gap);assert.deepEqual(await state(),original);
   if(output)await page.screenshot({path:path.join(output,`seats-${width}x${height}-${expanded?"v2":"short"}.png`)});
   await hit(empty,"center","seatSelect");let s=await state();assert.equal(s.host,empty);assert.equal(s.bots.length,0);
   await hit(0,"lower","seatSelect");s=await state();assert.equal(s.host,0);assert.equal(s.bots.length,0);
   await hit(empty,"halo","seatAction");s=await state();assert.equal(s.host,0);assert.equal(s.bots.length,1);assert.equal(s.seats[empty],s.bots[0]);
   await hit(empty,"center","seatSelect");assert(await page.locator("#popup").isVisible());
   assert(await page.getByRole("option",{name:"ย้ายเข้าที่นั่งนี้"}).isVisible());
   if(mobile)await page.locator("#popupBack").tap();else await page.locator("#popupBack").click();
   await hit(empty,"plus","seatAction");s=await state();assert.equal(s.bots.length,0);assert.equal(s.seats[empty],null);
   // Ghost vacancy uses the same rules, no implicit AI when human moves.
   const ghost=expanded?8:4;await hit(ghost,"center","seatSelect");s=await state();assert.equal(s.host,ghost);assert.equal(s.bots.length,0);
   await hit(0,"center","seatSelect");s=await state();assert.equal(s.host,0);
   await hit(ghost,"plus","seatAction");assert(await rect(ghost).evaluate(el=>el.classList.contains("botSeat")));
   await hit(ghost,"plus","seatAction");assert(!await rect(ghost).evaluate(el=>el.classList.contains("present")));
   // Original real-occupant consent flow is unchanged. Host asks by centre,
   // then recipient's real accept button submits the existing host protocol.
   await hit(1,"center","seatSelect");s=await state();assert.equal(s.host,0);assert.equal(s.guest,1);assert.equal(s.requests.length,1);
   await page.evaluate(()=>window.__guest());assert(await page.locator("#seatAccept").isVisible());
   if(mobile)await page.locator("#seatAccept").tap();else await page.locator("#seatAccept").click();
   s=await state();assert.equal(s.host,1);assert.equal(s.guest,0);assert.equal(s.requests.length,0);
   assert(await rect(empty).locator(".seatAction").isHidden());await hit(empty,"center","seatSelect");assert.equal((await state()).guest,empty);
   console.log(JSON.stringify({width,height,expanded,points,errors}));
  }
  assert.deepEqual(errors,[]);await page.close();
 }
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
