import test from "node:test";
import assert from "node:assert/strict";
import { newGame, removePlayer, step } from "../src/game.js";
import { activeAudits, available, complete, completedWork, done, EARLIEST_ESCAPE, escapeReady, finishDormEscape, objectives, pendingEvidence, plannedWork, routes, target } from "../src/dorm-quests.js";
import { atWork, dormAction, dormUse } from "../src/dorm-play.js";
import { dormClear, dormRoute } from "../src/dorm-path.js";
import { sight } from "../src/floor.js";
import { exitOpeningState,EXIT_OPEN_SECONDS } from "../src/exit-opening.js";
import { interact } from "../src/story.js";

const round=(n=1,options={})=>{const g=newGame(Array.from({length:n},(_,i)=>i),{dormV2:true,spawnRandom:()=>.41,...options});g.ghost.wakeRemaining=5000;return g;};
function finish(g,id,zone){
  assert.equal(complete(g,id,zone),true,id);
}
function caseBeforeReport(g){
  finish(g,"tools");finish(g,"breaker",0);
  finish(g,"roll");finish(g,"footage");finish(g,"photo");
  finish(g,"breaker",4);finish(g,"spare");finish(g,"breaker",2);
  // The bells are valid parallel work, not sequential client taps.
  for(const id of ["bell1","bell2","bell3"])assert.ok(available(g,id),id);
  finish(g,"bell3");assert.equal(available(g,"safe"),false);
  finish(g,"bell1");assert.equal(available(g,"safe"),false);
  finish(g,"bell2");assert.ok(available(g,"safe"));
  finish(g,"safe");finish(g,"unlock");finish(g,"tape");finish(g,"roofRelay");
}
function relocateForInteraction(g,id,slot=0){
  const p=g.players[slot],q=target(g,id);
  Object.assign(p,q.stand,{yaw:Math.atan2(q.dx,q.dz),pitch:0});
  assert.ok(atWork(g,p,id),id+" physical fixture");
  return p;
}
test("initial human count keeps 18 needed units and up to 42 optional distinct audits, including initial bots",()=>{
  for(let n=1;n<=8;n++){
    const g=round(n),ids=activeAudits(g);
    assert.equal(g.dorm.humanCount,n);
    assert.equal(g.dorm.requiredTasks,18);
    assert.equal(plannedWork(g),g.dorm.requiredTasks);
    assert.equal(ids.length,6*(n-1));
    assert.equal(new Set(ids.map(id=>target(g,id).id)).size,ids.length);
    assert.ok(g.dorm.wardCaches.length<=4);
    assert.ok(g.dorm.wardCaches.every(i=>g.dorm.supplies.includes(i)));
    // Test station reachability once the ordinary 312/C locks are released.
    g.dorm.done.push("unlock","fireKey");
    for(const id of ids){
      const at=target(g,id);
      assert.ok(dormClear(g,at.stand.x,at.stand.z,at.stand.floor),id);
      assert.ok(sight(at.stand,at,g),id);
      assert.ok(dormRoute(g,g.players[0],at.stand).length,id);
    }
    if(n>1){
      removePlayer(g,n-1);
      assert.equal(activeAudits(g).length,6*(n-1));
      assert.equal(g.dorm.requiredTasks,18);
    }
  }
  const bots=round(5,{botSlots:[1,2,3,4]});
  assert.equal(bots.dorm.humanCount,5);
  assert.equal(plannedWork(bots),18);
  assert.equal(round(3,{ghostSlot:2}).dorm.humanCount,2);
});
const idle=(g,slot=0,extra={})=>({[slot]:{yaw:g.players[slot].yaw,pitch:0,forward:0,right:0,...extra}});
function accumulate(g,slot,seconds){
 for(let elapsed=0;elapsed<seconds-1e-8;){
   const dt=Math.min(.1,seconds-elapsed);
   step(g,idle(g,slot),dt);elapsed+=dt;
 }
}
function open(g,id,slot=0){
 const p=relocateForInteraction(g,id,slot);
 assert.equal(dormAction(g,p).kind,"dormOpen");
 assert.equal(interact(g,p)?.kind,"dormOpen");
 assert.equal(p.exitPose?.id,id);
 accumulate(g,slot,EXIT_OPEN_SECONDS);
 assert.ok(done(g,id));
 return p;
}
test("supplemental evidence remains completable but no longer gates report or counts as required work",()=>{
  for(let n=1;n<=8;n++){
    const g=round(n);
    caseBeforeReport(g);
    const extra=activeAudits(g);
    const base=completedWork(g);
    assert.ok(available(g,"report"));
    for(const id of extra){
      assert.ok(available(g,"report"));
      assert.ok(pendingEvidence(g).includes(id));
      finish(g,id);
      assert.equal(completedWork(g),base);
    }
    finish(g,"report");finish(g,"frontKey");
    open(g,"front");
    assert.equal(completedWork(g),plannedWork(g));
    assert.equal(complete(g,"front"),false);
    assert.equal(g.result,"");
  }
});
for(const id of routes)test(id+" unlocks normally before half-time only after real 50s opening; no forged input or range bypass",()=>{
  const g=round(),p=g.players[0];
  caseBeforeReport(g);finish(g,"report");finish(g,id+"Key");
  assert.ok(escapeReady(g));assert.ok(objectives(g).includes(id));
  g.seconds=90;
  relocateForInteraction(g,id);
  assert.equal(complete(g,id,null,p),false);
  assert.equal(finishDormEscape(g,p,id),false);
  dormUse(g,p,{kind:"dormEscape",idTask:id,time:9999});assert.equal(g.result,"");
  assert.equal(dormAction(g,p).kind,"dormOpen");
  assert.equal(interact(g,p)?.kind,"dormOpen");
  accumulate(g,0,49.9);
  assert.equal(done(g,id),false);
  assert.equal(finishDormEscape(g,p,id),false);
  accumulate(g,0,.1);
  assert.equal(exitOpeningState(g,id).elapsed,50);
  assert.ok(done(g,id));assert.equal(p.escaped,undefined);
  assert.equal(g.team.time<557,true);
  assert.ok(dormClear(g,target(g,id).x,target(g,id).z,target(g,id).floor));
  Object.assign(p,{x:0,z:13,floor:1});
  assert.equal(finishDormEscape(g,p,id),false);
  relocateForInteraction(g,id);
  p.downed={remaining:20};
  assert.equal(finishDormEscape(g,p,id),false);delete p.downed;
  assert.equal(dormAction(g,p).kind,"dormEscape");
  assert.equal(interact(g,p)?.kind,"dormEscape");
  assert.equal(p.escaped,true);
  assert.equal(p.escapeRoute,id);
  assert.deepEqual(g.dorm.escapedSlots,["0"]);
  assert.equal(g.result,"won");
});
test("opening stays at exact shared progress when canceled, ally continues; each escapes separately",()=>{
  const g=round(3);
  caseBeforeReport(g);finish(g,"report");finish(g,"frontKey");
  const p=relocateForInteraction(g,"front",0);
  assert.equal(interact(g,p)?.kind,"dormOpen");
  accumulate(g,0,24);
  assert.ok(Math.abs(exitOpeningState(g,"front").elapsed-24)<1e-6);
  assert.equal(exitOpeningState(g,"front").owner,0);
  const q=relocateForInteraction(g,"front",1);
  assert.equal(dormAction(g,q).kind,"locked");
  step(g,idle(g,0,{use:"exit:cancel"}),.025);
  assert.equal(exitOpeningState(g,"front").owner,null);
  assert.ok(Math.abs(exitOpeningState(g,"front").elapsed-24)<1e-6);
  assert.equal(interact(g,q)?.kind,"dormOpen");
  accumulate(g,1,26);
  assert.ok(done(g,"front"));
  assert.equal(p.escaped,undefined);assert.equal(q.escaped,undefined);
  assert.equal(g.result,"");
  dormUse(g,p,{kind:"dormEscape",idTask:"front"});
  assert.equal(p.escaped,true);assert.equal(g.result,"");
  dormUse(g,q,{kind:"dormEscape",idTask:"front"});
  assert.equal(q.escaped,true);assert.equal(g.result,"");
  removePlayer(g,2);
  assert.equal(g.result,"won");
  assert.deepEqual(g.dorm.escapedSlots,["0","1"]);
  assert.equal(g.dorm.requiredTasks,18);
});
test("prepared exits work concurrently; a teammate cannot join an occupied gate to accelerate it",()=>{
  const g=round(3);
  caseBeforeReport(g);finish(g,"report");finish(g,"frontKey");finish(g,"rearKey");
  assert.equal(available(g,"fire"),false,"unprepared third exit not required");
  const a=relocateForInteraction(g,"front",0),b=relocateForInteraction(g,"rear",1),c=relocateForInteraction(g,"front",2);
  assert.equal(interact(g,a)?.kind,"dormOpen");
  assert.equal(interact(g,b)?.kind,"dormOpen");
  assert.equal(dormAction(g,c).kind,"locked");
  for(let i=0;i<100;i++){
    const inputs={...idle(g,0,{use:true}),...idle(g,1,{use:true}),...idle(g,2,{use:true})};
    step(g,inputs,.1);
  }
  assert.ok(Math.abs(exitOpeningState(g,"front").elapsed-10)<1e-6);
  assert.ok(Math.abs(exitOpeningState(g,"rear").elapsed-10)<1e-6);
  assert.equal(c.exitPose,undefined);
  assert.equal(g.result,"");
});
