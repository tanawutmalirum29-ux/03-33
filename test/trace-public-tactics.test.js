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
const advance=({g},dt)=>{tickQuestCompletions(g,dt);g.team.time+=dt;};
for(const map of ["dorm","hospital"]){
 test(map+" expert never spends on an isolated completion or failure, and can act on corroborated fresh failures without private data",()=>{
   const a=setup(map),b=setup(map);
   for(const q of [a,b]){
     const {g,h,row}=q;assert.equal(h.trail,null);
     assert(publishQuestCompletion(g,row));assert.equal(botTrace(g,h,false),false);
     advance(q,.5);assert(publishQuestFailure(g,row,0));assert.equal(botTrace(g,h,false),false);
     advance(q,.5);assert.equal(botTrace(g,h,false),false,"single alert is insufficient");
     advance(q,.5);assert(publishQuestFailure(g,row,0));assert.equal(botTrace(g,h,false),false,"reaction delay");
     advance(q,.5);
   }
   for(const p of Object.values(b.g.players))Object.assign(p,{x:31,z:28,floor:b.h.floor,hidden:1});
   assert.equal(botTrace(a.g,a.h,true),false,"visible pursuit beats warp");
   assert(botTrace(a.g,a.h,false));assert(botTrace(b.g,b.h,false));
   assert.equal(a.h.traceChannel.id,b.h.traceChannel.id);
   assert.equal(a.h.traceChannel.remaining,TRACE.windup);assert.equal(a.h.perkRecharge,0);
   tickTrace(a.g,a.h,TRACE.windup-.025);assert(a.h.traceChannel);
   tickTrace(a.g,a.h,.025);assert.equal(a.h.traceArrivalSeq,1);assert.equal(a.h.perkRecharge,150);
 });
 test(map+" hard requires corroborated failure after delay; easy/normal and stale evidence do not spend",()=>{
   const a=setup(map,"hard"),{g,h,row}=a;
   publishQuestFailure(g,row,0);assert.equal(botTrace(g,h,false),false);
   advance(a,1);assert.equal(botTrace(g,h,false),false);
   publishQuestFailure(g,row,0);advance(a,.5);assert.equal(botTrace(g,h,false),false);
   advance(a,.5);assert(botTrace(g,h,false));
   for(const level of ["normal","easy","expert"]){
     const b=setup(map,level);publishQuestFailure(b.g,b.row,0);assert.equal(botTrace(b.g,b.h,false),false);
     advance(b,1);publishQuestFailure(b.g,b.row,0);advance(b,level==="expert"?4:1);
     assert.equal(botTrace(b.g,b.h,false),false);
   }
 });
}
