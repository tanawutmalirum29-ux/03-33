// Test visible identity, portrait and private perk in real lobby DOM, with
// the real host room handlers and a local in-memory guest transport.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"ghost-seat-check-"));
try{
 await fs.cp("public",folder,{recursive:true});
 const source=await fs.readFile("src/main.js","utf8");
 await build({stdin:{contents:source+`
let authority,members=[];
function localSeatLobby(isHost){
 return {host:isHost,inGame:false,closed:false,status:"ready",economy:true,everyReady:true,signalReady:true,
  members:()=>members,connected:()=>members.map(slot=>({slot})),canStart:()=>true,
  snapshot:()=>({code:"TEST99",host:isHost,token:"fixture-token"}),close(){},
  voice:{status:()=>"off",update(){},speech:()=>[],activeSpeakers:()=>[],musicSpeaking:()=>false},
  send(msg){
   if(isHost)return;
   if(msg.type==="seat-reply")replySeatRequest(authority,1,msg.id,msg.decision);
   else if(msg.type==="seat-move")requestSeat(authority,1,msg.index,msg.expected,msg.fromIndex);
   else if(msg.type==="abilities")chooseAbilities(authority,1,msg.job,msg.ghostType);
   else if(msg.type==="perk-choice")chooseGhostPerk(authority,1,msg.id);
   showRoom(roomFor(authority,1),1);
  }
 };
}
window.__seatStart=(map)=>{lobby=null;resetRound();members=[];authority=createRoom("normal","Wut",map);lobby=localSeatLobby(true);showRoom(authority,0);};
window.__joinGuest=()=>{members=[1];syncMembers(authority,members);};
window.__seatView=(slot)=>{lobby=localSeatLobby(slot===0);showRoom(slot===0?authority:roomFor(authority,slot),slot);};
window.__seatState=()=>({host:seatIndex(authority,0),guest:seatIndex(authority,1),first:[authority.ghostType,authority.ghostRandom,authority.ghostPerk],second:[authority.second.ghostType,authority.second.ghostRandom,authority.second.ghostPerk]});
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||"[]"),headless:true});
 try{
  for(const [width,height,mobile,map] of [[1024,768,true,"dorm"],[390,844,true,"hospital"]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile});
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.route("http://127.0.0.1/**",route=>route.fulfill({path:path.join(folder,new URL(route.request().url()).pathname)}).catch(()=>route.abort()));
   await page.goto("http://127.0.0.1/index.html");
   await page.waitForFunction(()=>typeof window.__seatStart==="function"&&document.querySelector("#loading").hidden);
   if(await page.locator("#entry").isVisible())await page.locator("#enter").click();
   await page.evaluate(map=>window.__seatStart(map),map);
   const seat=i=>page.locator("#roster .seat").nth(i);
   const click=async l=>{if(mobile)await l.tap();else await l.click();};
   const select=async i=>click(seat(i).locator(".seatSelect"));
   const pick=async key=>{await click(page.locator('.characterTile[value="'+key+'"]'));await click(page.locator(".characterConfirm"));};
   const state=()=>page.evaluate(()=>window.__seatState());
   const shown=async i=>seat(i).evaluate(el=>({name:el.querySelector(".name span").textContent,role:el.querySelector(".role").textContent,portrait:el.querySelector("img").getAttribute("src"),perk:el.querySelector(".seatPerk use").getAttribute("href"),self:el.classList.contains("self"),perkHidden:el.querySelector(".seatPerk").hidden}));
   // Exact report: one host in a vacant hunter card, move to the other.
   await select(8);await select(8);await pick("warden");
   await click(seat(8).locator(".seatPerk"));await pick("restless");
   const before=await shown(8);assert.equal(before.name,"Wut");assert.equal(before.perk,"#i-perk-restless");assert(before.self&&!before.perkHidden);
   if(output)await page.screenshot({path:path.join(output,map+"-before.png")});
   await select(9);assert.equal((await state()).host,9);assert.deepEqual(await shown(9),before);
   assert(!await seat(8).evaluate(el=>el.classList.contains("present")));
   if(output)await page.screenshot({path:path.join(output,map+"-after.png")});
   await select(8);assert.deepEqual(await shown(8),before);
   // A guest's selected type and random/perk follow them; host must accept
   // a real occupied swap. Private perk icons remain hidden from the peer.
   await page.evaluate(()=>{window.__joinGuest();window.__seatView(1);});
   await select(9);await select(9);await pick("random");
   await click(seat(9).locator(".seatPerk"));await pick("trace");
   const guestBefore=await shown(9);assert.equal(guestBefore.perk,"#i-perk-trace");assert.equal(guestBefore.role,"สุ่มชนิดผี");
   await select(8);assert.equal((await state()).guest,9);assert.equal((await state()).host,8);
   await page.evaluate(()=>window.__seatView(0));assert(await page.locator("#seatAccept").isVisible());await click(page.locator("#seatAccept"));
   assert.equal((await state()).host,9);assert.equal((await state()).guest,8);assert.deepEqual(await shown(9),before);
   assert((await shown(8)).perkHidden);
   await page.evaluate(()=>window.__seatView(1));assert.deepEqual(await shown(8),guestBefore);assert((await shown(9)).perkHidden);
   assert.deepEqual(errors,[]);console.log("PASS",map,width+"x"+height,"vacancy round-trip + occupied consent + both selected icons + portrait + random + privacy");
   await page.close();
  }
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
