import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {osmanState} from "../src/osman-world.js";
import {observeDormOscillation} from "../src/dorm-ai.js";
import {sight,clear} from "../src/floor.js";
import {scoreSnapshot} from "../src/score-system.js";
test("no net motion for full-speed alternation triggers a local replan, ordinary travel does not",()=>{
 const stalled={},moving={};
 let observed=false;
 for(let n=0;n<40;n++){
   observed ||= observeDormOscillation(stalled,{x:12.65+(n%2)*.11,z:-9.5,floor:1,motion:4.5},n*.025,"1");
   assert(!observeDormOscillation(moving,{x:n*.1125,z:0,floor:1,motion:4.5},n*.025,"1"));
 }
 assert(observed);
 assert(!observeDormOscillation(stalled,{x:12.65,z:-9.5,floor:2,motion:4.5},1.1,"1"));
});
for(const level of ["hard","expert"])test("actual Dorm Osman and Roman leave the recorded two-point chase loop: "+level,()=>{
 const original=Math.random;let seed=31006;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 try{
 const g=createBotArena({map:"dorm",mapScope:"auto",survivorCount:4,hunterCount:1,huntersLevel:"expert",survivorsLevel:level,survivors:[{role:"journalist"},{role:"roman"},{role:"runner"},{role:"novice"}],hunters:[{role:"osman",perk:"hearing"}]});
 const h=g.ghost,p=g.players[1];
 Object.assign(h,{x:12.6525996,z:-9.4961474,floor:1,yaw:1.54555,active:true,wakeRemaining:0,skillLock:300,delay:0});
 Object.assign(p,{x:17.5000940,z:-11.5002669,floor:1,yaw:0,lives:2,shield:0,items:[]});
 for(const [id,q] of Object.entries(g.players))if(id!=="1")q.eliminated=true;
 osmanState(g).cooldownUntil=300;
 assert(clear(h.x,h.z,h.floor,true,true,g)&&clear(p.x,p.z,p.floor,true,true,g)&&sight(h,p,g));
 let hunterMoved=false,survivorMoved=false;
 for(let n=0;n<800&&!g.result;n++){
   advanceRound(g,{},.025);
   hunterMoved ||= Math.hypot(h.x-12.6525996,h.z+9.4961474)>2;
   survivorMoved ||= Math.hypot(p.x-17.5000940,p.z+11.5002669)>2;
 }
 assert(hunterMoved&&survivorMoved);
 assert(scoreSnapshot(g,h).heartsHit>0,"actual legal melee resumes instead of endless oscillation");
 }finally{Math.random=original;}
});

test("recorded Compact solo Engineer resumes the report after a sight-edge oscillation (real seed 137517)",async()=>{
 const {arenaOptions}=await import("../src/arena-config.js");
 const {recommendedBotPerk}=await import("../src/bot-loadout.js");
 const {recommendedMinorPerks}=await import("../src/minor-perks.js");
 const {completedWork}=await import("../src/dorm-quests.js");
 const original=Math.random;let seed=137517;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 Math.random=random;
 try{
  const ctx={map:"dorm",scope:"compact",survivors:1,hunters:1};
  const build=(side,role,level)=>({role,perk:recommendedBotPerk(side,role,{...ctx,level}),minorPerks:recommendedMinorPerks(side,role,{...ctx,level})});
  const config=arenaOptions({map:"dorm",mapScope:"auto",survivorCount:1,hunterCount:1,survivorsLevel:"expert",huntersLevel:"hard",
    survivors:[build("survivors","engineer","expert")],hunters:[build("hunters","osman","hard")]});
  const game=createBotArena(config,random),p=game.players[0];
  assert.equal(game.dorm.profileId,"compact");
  assert.deepEqual([p.x,p.z,p.floor],[-9,4,2]);
  for(let i=0;i<240&&!game.result&&completedWork(game)<8;i++)advanceRound(game,{},1);
  assert(completedWork(game)>=8,"actual report must advance after the previously endless corner oscillation");
  assert.equal(p.eliminated,false);
 }finally{Math.random=original;}
});
