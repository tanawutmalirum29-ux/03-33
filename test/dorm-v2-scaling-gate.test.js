import test from "node:test";
import assert from "node:assert/strict";
import { newGame, removePlayer, step } from "../src/game.js";
import { activeAudits, available, complete, completedWork, done, EARLIEST_ESCAPE, escapeReady, finishDormEscape, objectives, pendingEvidence, plannedWork, routes, target } from "../src/dorm-quests.js";
import { atWork, dormAction, dormUse } from "../src/dorm-play.js";
import { dormClear, dormRoute } from "../src/dorm-path.js";
import { sight } from "../src/floor.js";

const round=(n=1,options={})=>newGame(Array.from({length:n},(_,i)=>i),{dormV2:true,spawnRandom:()=>.41,...options});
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
test("initial human count freezes a work graph of 18-60 distinct units, including initial survivor bots",()=>{
  for(let n=1;n<=8;n++){
    const g=round(n),ids=activeAudits(g);
    assert.equal(g.dorm.humanCount,n);
    assert.equal(g.dorm.requiredTasks,18+6*(n-1));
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
      assert.equal(g.dorm.requiredTasks,18+6*(n-1));
    }
  }
  const bots=round(5,{botSlots:[1,2,3,4]});
  assert.equal(bots.dorm.humanCount,5);
  assert.equal(plannedWork(bots),42);
  assert.equal(round(3,{ghostSlot:2}).dorm.humanCount,2);
});
test("every scaled evidence unit must be finished before report, and extra work isn't fake progress",()=>{
  for(let n=1;n<=8;n++){
    const g=round(n);
    caseBeforeReport(g);
    const extra=activeAudits(g);
    for(const id of extra){
      assert.equal(available(g,"report"),false);
      assert.ok(pendingEvidence(g).includes(id));
      finish(g,id);
    }
    assert.ok(available(g,"report"));
    finish(g,"report");
    finish(g,"frontKey");
    finish(g,"front");
    assert.equal(completedWork(g),plannedWork(g));
    assert.equal(g.dorm.done.length,plannedWork(g));
    assert.equal(complete(g,"front"),false);
    assert.equal(g.result,"");
  }
});
for(const id of routes)test(id+" unlocks before 09:17 but can't escape via penalties, forged input, or range",()=>{
  const g=round(),p=g.players[0];
  caseBeforeReport(g);finish(g,"report");finish(g,id+"Key");
  // This fixture exercises host state transitions, not a full timed match.
  // A countdown reduced by hits must not make the host permit early escape.
  g.seconds=90;g.team.time=EARLIEST_ESCAPE-.001;
  assert.equal(escapeReady(g),false);
  relocateForInteraction(g,id);
  assert.ok(available(g,id));assert.equal(complete(g,id,null,p),true);
  assert.ok(done(g,id));
  assert.equal(g.result,"");assert.equal(p.escaped,undefined);
  assert.equal(dormAction(g,p).kind,"locked");
  assert.equal(finishDormEscape(g,p,id),false);
  dormUse(g,p,{kind:"dormEscape",idTask:id,time:9999});assert.equal(g.result,"");
  g.team.time=EARLIEST_ESCAPE;
  assert.ok(escapeReady(g));assert.ok(objectives(g).includes(id));
  Object.assign(p,{x:0,z:13,floor:1});
  assert.equal(finishDormEscape(g,p,id),false);
  dormUse(g,p,{kind:"dormEscape",idTask:id});assert.equal(g.result,"");
  relocateForInteraction(g,id);
  p.downed={remaining:20};
  assert.equal(finishDormEscape(g,p,id),false);delete p.downed;
  assert.equal(dormAction(g,p).kind,"dormEscape");
  dormUse(g,p,{kind:"dormEscape",idTask:id});
  assert.equal(p.escaped,true);
  assert.equal(p.escapeRoute,id);
  assert.deepEqual(g.dorm.escapedSlots,["0"]);
  assert.equal(g.result,"won");
});
test("opening a gate does not teleport teammates; separate survivors escape or disconnect",()=>{
  const g=round(3);
  caseBeforeReport(g);
  for(const id of activeAudits(g))finish(g,id);
  finish(g,"report");finish(g,"frontKey");
  g.team.time=EARLIEST_ESCAPE;
  const p=relocateForInteraction(g,"front",0);
  assert.equal(complete(g,"front",null,p),true);
  assert.equal(p.escaped,true);
  assert.equal(g.players[1].escaped,undefined);
  assert.equal(g.result,"");
  relocateForInteraction(g,"front",1);
  dormUse(g,g.players[1],{kind:"dormEscape",idTask:"front"});
  assert.equal(g.players[1].escaped,true);
  assert.equal(g.result,"");
  removePlayer(g,0);removePlayer(g,2);
  assert.equal(g.result,"won");
  assert.deepEqual(g.dorm.escapedSlots,["0","1"]);
  assert.equal(g.dorm.requiredTasks,30);
});
