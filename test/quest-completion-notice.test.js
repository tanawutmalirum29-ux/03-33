import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {actionAt} from "../src/story.js";
import {target,activeAudits} from "../src/dorm-quests.js";
import {solveDormView} from "../src/dorm-ai.js";
import {desk,panel,bells} from "../src/floor.js";
import {storageFor,locker} from "../src/storage.js";
import {QUEST_COMPLETION_TTL,questCompletionNotices} from "../src/quest-completion.js";
const dt=.025;
const tick=(g,slot=0,extra={})=>step(g,{[slot]:{yaw:g.players[slot]?.yaw||0,pitch:g.players[slot]?.pitch||0,forward:0,right:0,...extra}},dt);
function solve(g,id,zone){
 const p=g.players[0],at=target(g,id),before=g.questCompletionSeq||0;
 Object.assign(p,at.stand,{yaw:Math.atan2(at.dx,at.dz),pitch:0});
 assert.equal(actionAt(g,p)?.idTask,id);
 tick(g,0,{use:true});assert.equal(p.work?.id,id);assert.equal(g.questCompletionSeq||0,before);
 const visible={};
 for(let i=0;i<4800&&p.work;i++){
  visible.work=stateFor(g,0).players[0].work;const v=visible.work;
  const packet=v.type==="circuit"&&!v.turns&&!v.busy&&zone!=null?{session:v.session,step:v.step,button:zone}:solveDormView(g,visible,dt);
  tick(g,0,packet?{work:packet}:{});
  if(p.work)assert.equal(g.questCompletionSeq||0,before,"intermediate work may not notify");
 }
 assert(!p.work,id);assert.equal(g.questCompletionSeq,before+1,id);
 const notice=questCompletionNotices(g).at(-1);assert.deepEqual(notice,{seq:before+1,x:at.x,z:at.z,floor:at.floor,ttl:QUEST_COMPLETION_TTL});
 assert.deepEqual(stateFor(g,2).questCompletionNotices.at(-1),notice);
 for(const slot of [0,1])assert.equal(stateFor(g,slot).questCompletionNotices,undefined);
}
test("V2 real host board completions emit one anonymous authored marker, not progress, across story and route preparation stations, while final opening is not a positional notification",()=>{
 const g=newGame([0,1,2],{dormV2:true,ghostSlot:2,spawnRandom:()=>.38});g.ghost.wakeRemaining=5000;
 solve(g,"tools");solve(g,"breaker",0);solve(g,"roll");solve(g,"footage");solve(g,"photo");
 solve(g,"spare");solve(g,"breaker",4);solve(g,"breaker",2);
 for(const id of ["bell1","bell2","bell3","safe","unlock","tape","roofRelay"])solve(g,id);
 for(const id of activeAudits(g))solve(g,id);
 solve(g,"report");
 // Branch from the same earned case completion. A real route may now
 // allow this worker to escape, so do not reuse an eliminated actor for
 // the other routes or reset the authoritative game clock.
 for(const [key,route] of [["frontKey","front"],["rearKey","rear"],["fireKey","fire"]]){
  const branch=structuredClone(g);
  solve(branch,key);
  const latest=questCompletionNotices(branch).at(-1),fixed={x:latest.x,z:latest.z,floor:latest.floor};
  Object.assign(branch.players[1],{x:10,z:10,floor:1});
  tick(branch,1);
  assert.deepEqual(({x:questCompletionNotices(branch).at(-1).x,z:questCompletionNotices(branch).at(-1).z,floor:questCompletionNotices(branch).at(-1).floor}),fixed);
  for(let i=0;i<Math.ceil(QUEST_COMPLETION_TTL/dt)+2;i++)tick(branch,1);
  assert.equal(questCompletionNotices(branch).length,0);assert.equal(stateFor(branch,2).questCompletionNotices,undefined);
  const p=branch.players[0],at=target(branch,route);
  Object.assign(p,at.stand,{yaw:Math.atan2(at.dx,at.dz),pitch:0});
  assert.equal(actionAt(branch,p)?.kind,"dormOpen");
  tick(branch,0,{use:true});assert.equal(p.exitPose?.id,route);
  for(let i=0;i<2000;i++)tick(branch,0);
  assert.equal(branch.exitOpenings[route].open,true);
  assert.equal(questCompletionNotices(branch).length,0,"opening does not mark location for ghost");

 }
});
test("short dorm real fuse pickup and correct bell mark authored objects; opening container, wrong bell and stale use do not",()=>{
 const g=newGame([0,1,2],{ghostSlot:2,spawnRandom:()=>.38});g.ghost.wakeRemaining=5000;
 const p=g.players[0],number=g.fuses[0].room,r=desk(number),type=storageFor(number),at=type==="cupboards"?locker(number):r;
 Object.assign(p,{floor:Math.floor(number/100),x:type==="cupboards"?at.x:r.wing+r.side*4.6,z:type==="cupboards"?at.z+1.45:r.z,pitch:type==="lowerDrawers"?-1.15:-.6});
 assert.equal(actionAt(g,p)?.kind,"toggle");
 tick(g,0,{use:true});assert.equal(questCompletionNotices(g).length,0);
 tick(g,0,{use:true});assert(g.fuses[0].taken);const first=questCompletionNotices(g).at(-1);
 assert.deepEqual(first,{seq:1,x:at.x,z:at.z,floor:p.floor,ttl:QUEST_COMPLETION_TTL});
 tick(g,0,{use:true});assert.equal(g.questCompletionSeq,1);
 // Fixture for the isolated bell ordering rule; actual E action decides success.
 g.stage="bells";g.installed=2;
 const wrong=g.order[1],w=desk(wrong);Object.assign(p,{floor:3,x:w.wing+w.side*4.6,z:w.z,pitch:0});
 tick(g,0,{use:true});assert.equal(g.questCompletionSeq,1);
 const right=desk(g.order[0]);Object.assign(p,{floor:3,x:right.wing+right.side*4.6,z:right.z,pitch:0});
 tick(g,0,{use:true});assert.equal(g.rung,1);
 assert.deepEqual(questCompletionNotices(g).at(-1),{seq:2,x:right.x,z:right.z,floor:3,ttl:QUEST_COMPLETION_TTL});
 assert.equal(stateFor(g,0).questCompletionNotices,undefined);assert.equal(stateFor(g,1).questCompletionNotices,undefined);
 assert.equal(Object.keys(stateFor(g,2).questCompletionNotices[0]).sort().join(","),"floor,seq,ttl,x,z");
});
