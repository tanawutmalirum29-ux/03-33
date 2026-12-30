import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {roundSpawnPads,roundSpawnClear,spawnDistance,ROUND_HUNTER_GAP} from "../src/round-spawn.js";
import {cameraControl,osmanCaptureReady,osmanState} from "../src/osman-world.js";
import {dormRoute} from "../src/dorm-path.js";
import {hospitalWaypoint} from "../src/hospital-bot.js";
import {skillPresentation} from "../src/skill-ui.js";
import {createPracticeGame} from "../src/practice.js";
import {hunters} from "../src/hunters.js";
const rand=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const key=p=>[p.floor,p.x,p.z].join(":");
const opts=map=>({map,dormV2:map==="dorm",ghostType:"osman"});
for(const map of ["dorm","hospital"]){
 test(map+" initial spawn uses authored walkable pads for all 1–9 survivors and one/two hunters",()=>{
  const seen=new Set(),humanSeen=new Set(),floors=new Set(),hs=new Set(),verified=new Set();
  for(let seed=1;seed<=60;seed++)for(let n=1;n<=9;n++){
   const pair=n<9&&seed%2===0,slots=Array.from({length:n+1+Number(pair)},(_,i)=>i);
   const primary=seed%3===0?"warden":"osman";
   const game=newGame(slots,{...opts(map),ghostType:primary,ghostSlot:n,secondGhost:pair?{slot:n+1,type:primary==="osman"?"warden":"osman"}:null,spawnRandom:rand(seed*1951+n)});
   const p=Object.values(game.players),g=hunters(game),pads=new Set(roundSpawnPads(game).map(key));
   assert.equal(p.length,n);
   for(const actor of [...p,...g]){
    assert(roundSpawnClear(game,actor),key(actor));
    const id=key(actor)+":"+(!!game.photoCameras);
    if(!verified.has(id)){
     assert(map==="dorm"?dormRoute(game,{x:-8,z:-9.8,floor:2,v2:true},actor).length:hospitalWaypoint({x:0,z:0,floor:actor.floor},actor,game),id);
     verified.add(id);
    }
   }
   for(const a of p){
    assert(pads.has(key(a)));assert(g.every(b=>spawnDistance(a,b)>=ROUND_HUNTER_GAP));
    assert(p.every(b=>a===b||spawnDistance(a,b)>=1.2));
    humanSeen.add(key(a));floors.add(a.floor);
   }
   assert(g.every(a=>g.every(b=>a===b||spawnDistance(a,b)>=8)));
   for(const a of g){if(a.type==="osman")assert(game.photoCameras.some(c=>key(cameraControl(c))===key(a)));else assert(pads.has(key(a)));hs.add(key(a));}
   seen.add(key(p[0])+":"+key(g[0]));
  }
  assert.equal(floors.size,4);assert(seen.size>=100);assert(humanSeen.size>=35);assert(hs.size>=20);
 });
 test(map+" first photograph is available exactly 10 seconds after round start, not earlier",()=>{
  for(const secondary of [false,true]){
   const game=newGame([0,1,2],{...opts(map),ghostSlot:1,ghostType:secondary?"warden":"osman",secondGhost:secondary?{slot:2,type:"osman"}:null,spawnRandom:rand(42)});
   const h=hunters(game).find(a=>a.type==="osman"),c=game.photoCameras.find(c=>key(cameraControl(c))===key(h));
   const slot=h.slot;
   assert(c);assert.equal(h.recharge,10);assert.equal(skillPresentation(h).seconds,10);
   for(let i=0;i<399;i++)step(game,{[slot]:{skill:true,yaw:h.yaw-Math.PI,forward:0,right:0}},.025);
   assert(!osmanState(game).channel);assert(!osmanCaptureReady(game,h,c.id));assert.equal(stateFor(game,slot).osman.readyCamera,null);
   step(game,{[slot]:{skill:true,yaw:h.yaw-Math.PI}},.025);
   assert(!osmanState(game).channel);assert(osmanCaptureReady(game,h,c.id));assert.equal(stateFor(game,slot).osman.readyCamera,c.id);
   assert.equal(skillPresentation(h).seconds,0);assert(!skillPresentation(h).disabled);
   assert(h.skillLock>0,"other active perks still retain ordinary spawn lock");
   step(game,{[slot]:{skill:true,yaw:h.yaw-Math.PI}},.025);
   assert(osmanState(game).channel||osmanState(game).world);
  }
 });
 test(map+" idle bot keeps its opening camera pad and shoots at the first legal moment",()=>{
  const game=newGame([0],{...opts(map),spawnRandom:rand(413)});
  const h=game.ghost,start=key(h);
  for(let i=0;i<400;i++)step(game,{0:{yaw:0,pitch:0,forward:0,right:0,light:false}},.025);
  assert.equal(key(h),start);assert(!osmanState(game).channel);
  for(let i=0;i<60;i++)step(game,{0:{yaw:0,pitch:0,forward:0,right:0,light:false}},.025);
  assert(osmanState(game).world);assert(Math.abs(osmanState(game).world.opened-11.5)<1e-7);
 });
 test(map+" practice stays immediately unlocked",()=>{
  const game=createPracticeGame({map,side:"ghost",ghostType:"osman",count:1});
  assert.equal(game.ghost.recharge,0);assert.equal(game.ghost.skillLock,0);
 });
}

test("Vesper has a random authored shadow-ready start in each map scope and both hunter seats, with ordinary safe separation",async()=>{
 const {shadowReadySpawnPads}=await import("../src/round-spawn.js");
 const {inShadowZone,findShadowEntry}=await import("../src/shadow-zone.js");
 const {useShadow,shadowActive}=await import("../src/shadow-skill.js");
 for(const map of ["dorm","hospital"])for(const scope of ["compact","standard","large","full"]){
  const locations=new Set();
  for(let seed=1;seed<=12;seed++)for(const mode of ["single","primary","secondary"]){
   const pair=mode!=="single",secondary=mode==="secondary";
   const n=(seed-1)%8+1,slots=Array.from({length:n+1+Number(pair)},(_,i)=>i);
   const g=newGame(slots,{...(map==="hospital"?{map:"hospital"}:{dormV2:true}),mapScope:scope,questEnabled:true,
    ghostSlot:0,ghostType:secondary?"osman":"shadow",secondGhost:pair?{slot:1,type:secondary?"shadow":"osman"}:null,spawnRandom:rand(seed)});
   const h=secondary?g.partner:g.ghost;assert.equal(h.type,"shadow");
   assert(roundSpawnClear(g,h));assert(shadowReadySpawnPads(g).some(p=>p.floor===h.floor&&p.x===h.x&&p.z===h.z));
   assert(inShadowZone(g,h)||findShadowEntry(g,h));locations.add(key(h));
   for(const p of Object.values(g.players)){assert(roundSpawnClear(g,p));assert(spawnDistance(h,p)>=ROUND_HUNTER_GAP);}
   if(pair)assert(spawnDistance(g.ghost,g.partner)>=8);
   Object.assign(h,{active:true,wakeRemaining:0,skillLock:30,delay:0,stun:0,recharge:0});
   assert(useShadow(g,h));assert(shadowActive(h));assert.equal(h.recharge,0);
  }
  assert(locations.size>1,map+" "+scope+" random starts");
 }
});
