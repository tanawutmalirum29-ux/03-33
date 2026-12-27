import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,removePlayer,stateFor} from "../src/game.js";
import {hospitalCaseComplete,hospitalCaseProgress,hospitalQuestSpecs,hospitalEscapePlans,hospitalDependencyTasks,hospitalInteract,escapeTasks,hospitalTaskId} from "../src/hospital.js";
import {hospitalEscapeGates,hospitalEmergencyExitObstacles,hospitalClear,closedDoors,F1} from "../src/hospital-plan.js";
import {questBotRequest,questView} from "../src/quest-work.js";
import {exitOpeningState,exitIsOpen,EXIT_OPEN_SECONDS} from "../src/exit-opening.js";
import {completePrereqFixture} from "./hospital-case-fixture.js";
import {actionAt} from "../src/story.js";

const dt=.05;
const idle=extra=>({yaw:0,pitch:0,forward:0,right:0,light:false,run:false,...extra});
const put=(p,q)=>Object.assign(p,{floor:q.floor,x:q.x,z:q.z});
const clock=(g,n,inputs={})=>{for(let i=0;i<n;i++)step(g,Object.fromEntries(Object.keys(g.players).map(slot=>[slot,idle(inputs[slot]||{})])),dt);};
function play(n=3){
  const random=Math.random;let seed=13579;
  try{
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    return newGame(Array.from({length:n},(_,i)=>i),{map:"hospital",ghostSlot:8,questEnabled:true,spawnRandom:()=>.35});
  }finally{Math.random=random;}
}
const main=g=>{
  completePrereqFixture(g.hospital,["hospital:chapter:9:0"]);
  assert.equal(g.hospital.log.length,22);assert(hospitalCaseComplete(g.hospital));g.installed=2;
};
function solve(g,slot,q){
  const p=g.players[slot];put(p,q);clock(g,1,{[slot]:{use:true}});
  assert.equal(questView(g,p)?.id,hospitalTaskId(g,q));
  for(let i=0;i<2000&&questView(g,p);i++)clock(g,1,{[slot]:{use:questBotRequest(g,p)}});
  assert.equal(questView(g,p),null);
}
function prepare(g,slot,route){const plan=hospitalEscapePlans(g.hospital)[route];for(const t of plan.prep)solve(g,slot,t);return plan.exit;}

test("22 core events are sufficient with all 42 extra evidence stations still optional, optional completion never resets a partially opened route",()=>{
  const g=play(8),h=g.hospital,p=g.players[0];
  assert.equal(hospitalDependencyTasks(h).filter(n=>n.required).length,22);
  assert.equal(hospitalQuestSpecs(g).filter(q=>q.optional).length,42);
  main(g);
  assert.deepEqual(hospitalCaseProgress(h),{done:22,total:22});
  assert.equal(escapeTasks(h).length,4);
  // Force the real randomized alternative whose counter also hosts an
  // optional evidence task (the user's route search can select it).
  const shared=hospitalDependencyTasks(h).find(n=>!n.required&&n.task.name==="อุปกรณ์ 4");
  assert(shared,"authored optional evidence on the route search counter");
  h.routeSearchRooms[0]=shared.task.id;
  const exit=prepare(g,0,0);put(p,exit);clock(g,1,{0:{use:true}});clock(g,100);
  clock(g,1,{0:{use:"exit:cancel"}});
  const partial=exitOpeningState(g,0).elapsed;
  const optional=hospitalDependencyTasks(h).find(n=>!n.required&&n.task.questType==="documents");
  assert(optional);solve(g,0,optional.task);
  assert.equal(h.log.length,23);assert(hospitalCaseComplete(h));assert.equal(exitOpeningState(g,0).elapsed,partial);
  assert.equal(h.routeProgress[0],2);
});

test("a real 50-second route retains exact committed progress through disconnect and blocks competing workers; escaping individually preserves other survivors",()=>{
  const g=play(3),h=g.hospital,[a,b,c]=Object.values(g.players);main(g);
  const exit=prepare(g,0,2),separate=prepare(g,0,3);
  put(a,exit);put(b,exit);put(c,separate);
  clock(g,1,{0:{use:true},1:{use:true},2:{use:true}});
  assert.equal(exitOpeningState(g,2).owner,0);assert.equal(exitOpeningState(g,3).owner,2);
  assert.equal(actionAt(g,b).kind,"locked");
  clock(g,400);
  const committed=exitOpeningState(g,2).elapsed;assert(committed>19.9&&committed<20.1);
  removePlayer(g,0);assert.equal(exitOpeningState(g,2).owner,null);
  clock(g,200);assert.equal(exitOpeningState(g,2).elapsed,committed);
  clock(g,1,{1:{use:true}});assert.equal(exitOpeningState(g,2).owner,1);
  clock(g,Math.ceil((EXIT_OPEN_SECONDS-committed)/dt)+1);
  assert(exitIsOpen(g,2));assert(exitIsOpen(g,3));assert.equal(g.result,"");
  assert.equal(exitOpeningState(g,2).elapsed,EXIT_OPEN_SECONDS);
  clock(g,1,{1:{use:true}});assert.equal(g.result,"");assert.deepEqual(h.escapedSlots,[1]);assert.equal(b.escapeRoute,2);
  assert.deepEqual(stateFor(g,2).hospital.escapedSlots,[1]);
  clock(g,1,{2:{use:true}});assert.equal(g.result,"won");assert.deepEqual(h.escapedSlots,[1,2]);assert.equal(c.escapeRoute,3);
});

test("ground gate apertures have persistent real collision before completion and the emergency obstacles are moved by committed progress",()=>{
  const g=play(2),h=g.hospital,[p,q]=Object.values(g.players);main(g);
  for(const gate of hospitalEscapeGates){
    assert.ok(closedDoors(g,gate.floor).includes(gate));
    assert.equal(hospitalClear(gate.x,gate.z,gate.floor,g),false);
    const exit=prepare(g,0,gate.route);put(p,exit);
    clock(g,1,{0:{use:true}});clock(g,500);
    assert(!exitIsOpen(g,gate.route));assert(closedDoors(g,gate.floor).includes(gate));
    clock(g,1,{0:{use:"exit:cancel"}});const saved=hospitalEmergencyExitObstacles(h);
    clock(g,20);assert.deepEqual(hospitalEmergencyExitObstacles(h),saved);
    put(q,exit);clock(g,1,{1:{use:true}});clock(g,501);
    assert(exitIsOpen(g,gate.route));assert(!closedDoors(g,gate.floor).includes(gate));
    assert.equal(g.result,"");
  }
  assert(hospitalEmergencyExitObstacles(h).every(v=>Math.abs(v.z+10)>3));
});
