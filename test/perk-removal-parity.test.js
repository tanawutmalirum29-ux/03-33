import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step, stateFor } from "../src/game.js";
import { PERKS, eligiblePerks, resolvePerk } from "../src/ghost-perks.js";
import { HUMAN_PERKS, eligibleHumanPerks, resolveHumanPerk } from "../src/survivor-perks.js";
import { createRoom, syncMembers, chooseRole, chooseHumanPerk, chooseGhostPerk, roomFor, resolveHumanPerks, roundHunters } from "../src/room.js";
import { practiceOptions } from "../src/practice.js";
import { complete, target } from "../src/dorm-quests.js";
import { solveDormView } from "../src/dorm-ai.js";
import { actionAt } from "../src/story.js";
import { jobs } from "../src/abilities.js";
import { addItem } from "../src/inventory.js";
import { panel, north } from "../src/floor.js";

test("26 registered perks, random pools and stale lobby choices exclude retired IDs",()=>{
 assert.equal(Object.keys(PERKS).length,14);assert.equal(Object.keys(HUMAN_PERKS).length,12);
 assert(!Object.hasOwn(PERKS,"machine"));for(const id of ["mechanic","lastchance","endurance","recovery","bond"])assert(!Object.hasOwn(HUMAN_PERKS,id));assert(Object.hasOwn(HUMAN_PERKS,"teamspirit"));
 for(const type of ["warden","doll","blackout","cursedDoll","shadow"])for(const rescue of [false,true]){
   const allowed=eligiblePerks(type,rescue);
   for(let i=0;i<allowed.length;i++)assert.equal(resolvePerk("random",type,rescue,()=>i/allowed.length+1e-9),allowed[i]);
   assert.equal(resolvePerk("machine",type,rescue),"lightborn");
 }
 for(const passive of [false,true]){
   const allowed=eligibleHumanPerks({passive});
   for(let i=0;i<allowed.length;i++)assert.equal(resolveHumanPerk("random",{passive},()=>i/allowed.length+1e-9),allowed[i]);
 }
 const room=createRoom("normal","Host",true);syncMembers(room,[1,2,3]);assert(chooseRole(room,3,"ghost"));
 room.humanPerks[0]="mechanic";room.ghostPerk="machine";room.second.ghostPerk="machine";
 assert(!chooseHumanPerk(room,0,"mechanic"));assert(!chooseGhostPerk(room,3,"machine"));
 assert.equal(roomFor(room,0).humanPerks[0],"composure");assert.equal(roomFor(room,3).ghostPerk,"lightborn");
 assert.equal(room.second.ghostPerk,"lightborn");assert.equal(resolveHumanPerks(room)[0],"composure");
 assert.equal(roundHunters(room).ghostPerk,"lightborn");
 assert(!("ghostPerk" in roomFor(room,0)));assert(!("humanPerks" in roomFor(room,3)));
 const training=practiceOptions({side:"human",humanPerk:"mechanic",opponentPerk:"machine"});
 assert.equal(training.humanPerk,"composure");assert.equal(training.opponentPerk,"random");
 assert.equal(practiceOptions({side:"ghost",perk:"machine",opponentPerk:"mechanic"}).perk,"lightborn");
});

const idle=p=>({yaw:p.yaw,pitch:p.pitch,forward:0,right:0,run:false,light:false});
const tick=(g,p,input={})=>step(g,{0:{...idle(p),...input}},.025);
const careers=Object.keys(jobs);
assert.deepEqual([...careers].sort(),["blind","electrician","engineer","guard","journalist","kairos","magician","medic","novice","psychologist","raven","roman","runner"]);
test("classic actual installation lasts exactly two seconds across all careers and perks, including stale IDs",()=>{
 for(const job of careers)for(const humanPerk of ["mechanic",...Object.keys(HUMAN_PERKS)]){
  const g=newGame([0,1],{ghostSlot:1,ghostPerk:"machine",careers:{0:job},humanPerks:{0:humanPerk}});
  const p=g.players[0];g.ghost.wakeRemaining=5000;
  Object.assign(p,{x:panel.x,z:north,floor:3});assert(addItem(g,"fuse",p));
  assert.equal(actionAt(g,p).kind,"panel");tick(g,p,{use:true});
  assert.equal(p.repair.total,2);
  // Even malformed old host actor IDs cannot restore the deleted modifier.
  p.perk=humanPerk;g.ghost.perk="machine";
  for(let i=0;i<79;i++)tick(g,p);assert.equal(g.installed,0);assert(p.items.some(i=>i.type==="fuse"));
  tick(g,p);assert.equal(g.installed,1);assert(!p.items.some(i=>i.type==="fuse"));
 }
});

function simulateBreaker(job,humanPerk,ghostPerk,power){
 const original=Math.random;let seed=37629;
 Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 try{
   const g=newGame([0,8,9],{dormV2:true,ghostSlot:8,ghostPerk,secondGhost:{slot:9,type:"doll",perk:ghostPerk},careers:{0:job},humanPerks:{0:humanPerk},spawnRandom:()=>.37});
   g.ghost.wakeRemaining=g.partner.wakeRemaining=5000;
   assert(complete(g,"tools")); // prior supply prerequisite fixture only; actual breaker board below.
   const p=g.players[0],q=target(g,"breaker");
   Object.assign(p,q.stand,{yaw:Math.atan2(q.dx,q.dz),pitch:0,power});
   assert.equal(actionAt(g,p).idTask,"breaker");
   tick(g,p,{use:true});assert.equal(p.work.id,"breaker");
   const client={},steps=[];let previous=-1,elapsed=0;
   while(p.work&&elapsed<20000){
      const state=JSON.parse(JSON.stringify(stateFor(g,0)));client.work=state.players[0].work;
      const view=client.work;
      if(view.step!==previous){steps.push([elapsed,view.phaseIndex,view.step,view.type,view.phaseTotal,view.total]);previous=view.step;}
      const packet=view.type==="circuit"&&!view.turns&&!view.busy?{session:view.session,step:view.step,button:0}:solveDormView(state,client,.025);
      tick(g,p,packet?{work:packet}:{});elapsed++;
   }
   assert(!p.work);assert(g.dorm.done.includes("zone0"));return {elapsed,steps};
 }finally{Math.random=original;}
}
test("actual Dorm V2 breaker board from serialized inputs has identical stages and host acceptance timing for every career, active ability and perk",()=>{
 const baseline=simulateBreaker("runner","composure","lightborn",0);
 assert(baseline.steps.length>15);assert(new Set(baseline.steps.map(s=>s[1])).size===3);
 for(const job of careers)for(const [i,perk] of ["mechanic",...Object.keys(HUMAN_PERKS)].entries()){
   const ghostPerk=["machine",...Object.keys(PERKS)][i%(Object.keys(PERKS).length+1)];
   assert.deepEqual(simulateBreaker(job,perk,ghostPerk,5),baseline,job+" "+perk+" / "+ghostPerk);
 }
});
