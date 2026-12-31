import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {osmanState, cameraControl, osmanBotGoal, osmanCaptureReady, advanceOsmanWorld} from "../src/osman-world.js";
import {step} from "../src/game.js";
for(const map of ["dorm","hospital"]){
 test(map+" Osman waits for the first ten-second shutter, then honors the host-approved exception",()=>{
  const g=createBotArena({map,mapScope:"auto",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role:"osman"}]});
  const h=g.ghost,s=osmanState(g),c=s.cameras[0];
  Object.assign(h,cameraControl(c),{active:true,wakeRemaining:0,delay:0,skillLock:30});
  assert.equal(osmanBotGoal(g,h,[])?.waitAtCamera,true);assert.equal(osmanCaptureReady(g,h,c.id),false);
  advanceOsmanWorld(g,10);
  assert.equal(osmanBotGoal(g,h,[])?.capture,c.id);assert.equal(osmanCaptureReady(g,h,c.id),true);
 });
 test(map+" expert respawn skill lock keeps Osman patrolling despite a completed photo cooldown",()=>{
  for(const level of ["easy","normal","hard","expert"]){
   const g=createBotArena({map,mapScope:"auto",survivorCount:4,hunterCount:1,huntersLevel:level,hunters:[{role:"osman"}]});
   const h=g.ghost,s=osmanState(g),c=s.cameras[0];
   Object.assign(h,cameraControl(c),{active:true,wakeRemaining:0,delay:0,skillLock:21,respawnSeq:1});
   s.seq=3;s.clock=499;s.cooldownUntil=479;
   assert.equal(osmanCaptureReady(g,h,c.id),false);
   if(level==="expert"||level==="normal"&&map==="hospital")assert.equal(osmanBotGoal(g,h,[]),null);
   else assert.equal(osmanBotGoal(g,h,[])?.capture,c.id,"lower tier retains existing approach intention; host still refuses");
   // Host remains the sole authority; no cooldown/lock reset by AI.
   assert.equal(h.skillLock,21);assert.equal(s.cooldownUntil,479);
   h.skillLock=0;
   assert.equal(osmanBotGoal(g,h,[])?.capture,c.id);
   assert.equal(osmanCaptureReady(g,h,c.id),true);
  }
 });
}

test("Normal hospital Osman leaves its actual camera pad under the remaining respawn lock",()=>{
 const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"normal",hunters:[{role:"osman"}]});
 const h=game.ghost,s=osmanState(game),c=s.cameras.find(c=>c.id==="hospital-11-3");
 Object.assign(h,cameraControl(c),{active:true,wakeRemaining:0,delay:0,skillLock:22,respawnSeq:1,roam:{x:0,z:56,floor:11},roamClock:0});
 s.seq=3;s.clock=478;s.cooldownUntil=474.175;
 assert(!osmanCaptureReady(game,h,c.id));assert.equal(osmanBotGoal(game,h,[]),null);
 assert.equal(h.skillLock,22);assert.equal(s.cooldownUntil,474.175);
 s.seq=0;s.clock=0;s.initialReadyAt=10;s.cooldownUntil=10;h.respawnSeq=0;h.skillLock=30;
 assert(osmanBotGoal(game,h,[])?.waitAtCamera);assert(!osmanCaptureReady(game,h,c.id));
 advanceOsmanWorld(game,10);assert.equal(osmanBotGoal(game,h,[])?.capture,c.id);assert(osmanCaptureReady(game,h,c.id));
});
