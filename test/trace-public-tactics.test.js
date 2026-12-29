import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {botTrace,traceTargets,traceStationLanding,tickTrace,TRACE} from "../src/trace-perk.js";
import {publishQuestCompletion,publishQuestFailure,tickQuestCompletions} from "../src/quest-completion.js";
function setup(map,level="expert"){
 const g=createBotArena({map,mapScope:"full",survivorCount:4,hunterCount:1,huntersLevel:level,survivorsLevel:"hard",hunters:[{role:"warden",perk:"trace"}]},()=>.5);
 const h=g.ghost;Object.assign(h,{active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,perkRecharge:0,perk:"trace"});
 const row=traceTargets(g,{...h,traceAiming:true}).find(q=>q.floor!==h.floor&&traceStationLanding(g,q.id));
 assert(row);return {g,h,row};
}
for(const map of ["dorm","hospital"]){
 test(map+" expert trace uses a fresh public failure or completion but does not reveal or target the worker",()=>{
  for(const failed of [true,false]){
   const a=setup(map),b=setup(map);
   for(const game of [a,b]){
    const {g,h,row}=game;assert.equal(h.trail,null);
    assert(failed?publishQuestFailure(g,row,0):publishQuestCompletion(g,row));
   }
   // Neither check may depend on current private actor coordinates.
   for(const p of Object.values(b.g.players))Object.assign(p,{x:31,z:28,floor:b.h.floor,hidden:1});
   assert.equal(botTrace(a.g,a.h,true),false,"current visible pursuit beats warp");
   assert(botTrace(a.g,a.h,false));assert(botTrace(b.g,b.h,false));
   assert.equal(a.h.traceChannel.id,b.h.traceChannel.id);
   assert.equal(a.h.traceChannel.remaining,TRACE.windup);
   assert.equal(a.h.perkRecharge,0);
   tickTrace(a.g,a.h,TRACE.windup-.025);assert(a.h.traceChannel);
   tickTrace(a.g,a.h,.025);assert.equal(a.h.traceArrivalSeq,1);assert.equal(a.h.perkRecharge,150);
  }
 });
 test(map+" hard reacts to fresh failure after a short delay, easy/normal keep prior behavior, and stale marks do not spend",()=>{
  const {g,h,row}=setup(map,"hard");publishQuestCompletion(g,row);assert.equal(botTrace(g,h,false),false);
  publishQuestFailure(g,row,0);assert.equal(botTrace(g,h,false),false);
  tickQuestCompletions(g,1);g.team.time+=1;assert(botTrace(g,h,false));
  for(const level of ["normal","easy","expert"]){
   const a=setup(map,level);publishQuestFailure(a.g,a.row,0);
   if(level==="expert")tickQuestCompletions(a.g,4);
   assert.equal(botTrace(a.g,a.h,false),false);
  }
 });
}
