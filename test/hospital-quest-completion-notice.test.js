import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {actionAt} from "../src/story.js";
import {hospitalDependencyTasks,hospitalTaskId,chapters,hospitalEscapePlans} from "../src/hospital.js";
import {questView,questBotRequest} from "../src/quest-work.js";
import {questCompletionNotices,QUEST_COMPLETION_TTL} from "../src/quest-completion.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import {desk} from "../src/floor.js";
import {storageFor,locker} from "../src/storage.js";
const dt=.05,control=(extra={})=>({yaw:0,pitch:0,forward:0,right:0,light:false,...extra});
const tick=(g,slot=0,extra={})=>step(g,{[slot]:control(extra)},dt);
const node=(g,c,i)=>hospitalDependencyTasks(g.hospital).find(n=>n.chapter===c&&n.index===i).task;
function solve(g,q,slot=0){
 const p=g.players[slot],before=g.questCompletionSeq||0;Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
 tick(g,slot,{use:true});assert.equal(questView(g,p)?.id,hospitalTaskId(g,q));assert.equal(g.questCompletionSeq||0,before);
 for(let i=0;i<1800&&questView(g,p);i++){
  tick(g,slot,{use:questBotRequest(g,p)});
  if(questView(g,p))assert.equal(g.questCompletionSeq||0,before);
 }
 assert.equal(questView(g,p),null);assert.equal(g.questCompletionSeq,before+1);
 const mark={...questCompletionNotices(g).at(-1)};
 assert.deepEqual(mark,{seq:before+1,x:q.x,z:q.z,floor:q.floor,ttl:QUEST_COMPLETION_TTL});
 for(const slot of [8,9])assert.deepEqual(stateFor(g,slot).questCompletionNotices.at(-1),mark);
 for(const slot of [0,1])assert.equal(stateFor(g,slot).questCompletionNotices,undefined);
}
test("hospital real objective, fuse and each install create one fixed anonymous point; both hunter recipients only",()=>{
 const g=newGame([0,1],{map:"hospital",ghostSlot:8,secondGhost:{slot:9},spawnRandom:()=>.5});
 solve(g,node(g,0,1));solve(g,node(g,1,0));solve(g,chapters[2][0]);
 solve(g,node(g,1,1));solve(g,chapters[2][0]);
 assert.equal(g.installed,2);
 const mark={...questCompletionNotices(g).at(-1)};
 Object.assign(g.players[0],{x:0,z:0,floor:11});tick(g);
 assert.deepEqual({...questCompletionNotices(g).at(-1),ttl:QUEST_COMPLETION_TTL},{...mark});
 for(let i=0;i<Math.ceil(QUEST_COMPLETION_TTL/dt)+2;i++)tick(g);
 assert.equal(questCompletionNotices(g).length,0);assert.equal(stateFor(g,8).questCompletionNotices,undefined);assert.equal(stateFor(g,9).questCompletionNotices,undefined);
});
test("hospital route preparation marks the authored station; 50s opening uses sound but never reveals the worker",()=>{
 const g=newGame([0,1],{map:"hospital",ghostSlot:8,secondGhost:{slot:9},spawnRandom:()=>.5});
 completeCaseFixture(g.hospital);g.installed=2;
 const route=hospitalEscapePlans(g.hospital)[3];
 for(const q of route.prep)solve(g,q);
 const p=g.players[0],q=route.exit,before=g.questCompletionSeq;
 Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
 tick(g,0,{use:true});assert(p.exitPose);assert.equal(g.questCompletionSeq,before);
 assert.equal(questView(g,p),null);
 for(let i=0;i<1000;i++){tick(g);assert.equal(g.questCompletionSeq,before);}
 assert.equal(g.exitOpenings[3].open,true);assert.equal(g.exitOpenings[3].elapsed,50);
 tick(g,0,{use:true});assert(p.escaped);assert.equal(g.questCompletionSeq,before);assert.equal(g.result,"");
});
test("legacy dorm real source fuse pickup and correct bell mark authored objects, wrong bell and container toggle do not",()=>{
 const g=newGame([0,1,2],{ghostSlot:2,spawnRandom:()=>.5}),p=g.players[0];
 const n=g.fuses[0].room,r=desk(n),type=storageFor(n),q=type==="cupboards"?locker(n):r;
 Object.assign(p,{x:type==="cupboards"?q.x:r.wing+r.side*4.6,z:type==="cupboards"?q.z+1.45:r.z,floor:Math.floor(n/100)});
 const pitch=type==="lowerDrawers"?-1.15:-.6;
 tick(g,0,{pitch,use:true});assert.equal(questCompletionNotices(g).length,0);
 tick(g,0,{pitch,use:true});assert.equal(g.questCompletionSeq,1);assert.equal(questCompletionNotices(g)[0].x,q.x);
 g.stage="bells";g.installed=2;
 const wrong=desk(g.order[1]);Object.assign(p,{x:wrong.wing+wrong.side*4.6,z:wrong.z,floor:3});
 tick(g,0,{use:true});assert.equal(g.questCompletionSeq,1);
 const right=desk(g.order[0]);Object.assign(p,{x:right.wing+right.side*4.6,z:right.z,floor:3});
 tick(g,0,{use:true});assert.equal(g.questCompletionSeq,2);assert.equal(questCompletionNotices(g).at(-1).z,right.z);
});
