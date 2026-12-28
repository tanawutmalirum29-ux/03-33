import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,RULES,stateFor} from "../src/game.js";
import {beginAttack,attackYaw} from "../src/ghost-combat.js";
import {beginDown,finishDown,rescueDuration,RESCUE_RULES,downCount} from "../src/rescue.js";
import {boost,jobs} from "../src/abilities.js";
import {visualHuman} from "../src/actor-motion.js";
import {impactFrame,IMPACT_SECONDS} from "../src/impact.js";
import {activeLight} from "../src/inventory.js";
const idle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
const near=(game,slot=0)=>{
 const p=game.players[slot],g=game.ghost;
 Object.assign(p,{x:0,z:-7,floor:3,shield:0});
 Object.assign(g,{x:0,z:-8,floor:3,active:true,delay:0,stun:0,attack:null,frozen:false,power:0,yaw:0});
 g.yaw=attackYaw(g,p);assert(beginAttack(g));g.attack.remaining=.01;step(game,{},.025);
 return p;
};
test("non-lethal damage preserves position, torch and inventory and grants a three-second sprint",()=>{
 const game=newGame([0,1,2],{ghostSlot:2,rescuePilot:true}),p=game.players[0];
 p.light=true;const battery=activeLight(p).battery,ids=p.items.map(i=>i.id);
 near(game);assert.equal(p.lives,1);assert.equal(p.hits,1);assert.equal(p.z,-7);assert(!p.downed&&!p.eliminated);assert(!p.impactCue);assert.equal(downCount(p),0);
 assert.equal(p.animation.kind,"injured");assert(!visualHuman(p).downed);
 assert.equal(p.injuryTime,3);assert.equal(boost(p),1.6);assert.equal(p.shield,2);
 assert.equal(p.light,true);assert.deepEqual(p.items.map(i=>i.id),ids);assert(activeLight(p).battery<battery);
 game.ghost.active=false;
 // Start at the south end so all 18.24 metres fit in the test corridor.
 p.z=0;const z=p.z;
 const escape={0:{...idle,forward:1}};
 for(let n=0;n<119;n++)step(game,escape,.025);
 assert(p.running&&visualHuman(p).running&&stateFor(game,0).players[0].running);
 assert(Math.abs(p.motion-RULES.walk*1.6)<1e-8);
 assert.equal(p.shield,0);
 // Cross the deadline mid-tick. Only the final 25 ms are a walk.
 step(game,escape,.05);
 assert(Math.abs(z-p.z-RULES.walk*(3*1.6+.025))<1e-8);
 assert(!p.injuryTime&&!p.running);assert.equal(boost(p),1);
});
test("all survivor bots sprint after a real hit and send the run pose to teammates",()=>{
 for(const job of Object.keys(jobs)){
  const game=newGame([0,1,2],{ghostSlot:2,botSlots:[0],careers:{0:job},spawnRandom:()=>.5});
  // Keep wards and class powers out of the measured escape.
  Object.assign(game.players[0],{items:[],recharge:20});
  const p=near(game);
  step(game,{},.025);
  assert.equal(p.job,job);assert.equal(p.lives,1);
  assert(p.bot&&p.running&&stateFor(game,1).players[0].running,job);
  assert(Math.abs(p.motion-RULES.walk*1.6)<1e-8,job);
 }
});
test("the escape clock continues at rest and while sneaking, and a knockdown clears the sprint",()=>{
 const game=newGame([0,1,2],{ghostSlot:2,rescuePilot:true}),p=near(game);
 step(game,{0:{...idle}},.25);
 assert(!p.running);assert.equal(p.injuryTime,2.75);
 step(game,{0:{...idle,crouch:true,forward:1}},.25);
 assert(!p.running);assert(Math.abs(p.motion-1.008)<1e-8);
 step(game,{0:{...idle,forward:1}},.1);assert(p.running);
 near(game);
 assert(p.downed&&!p.injuryTime&&!p.running);
 assert.equal(boost(p),1);
 finishDown(game,p);
 step(game,{0:{...idle,forward:1}},.025);
 assert(!p.running);assert(Math.abs(p.motion-RULES.walk)<1e-8);
});
test("final-heart contact sends a private confirmed scare to just the victim and uses a continuous stable camera",()=>{
 for(const type of ["warden","doll","blackout"]){
  const game=newGame([0,1,2],{ghostSlot:2,rescuePilot:true,ghostType:type}),p=game.players[0];
  Object.assign(p,{hits:1,lives:1});near(game);
  assert(p.downed);assert(!p.injuryTime&&!p.running);assert.equal(p.lives,1);assert.equal(p.impactCue.type,type);
  const receiver=stateFor(game,0),friend=stateFor(game,1),ghost=stateFor(game,2);
  assert.deepEqual(receiver.players[0].impactCue,p.impactCue);assert(!friend.players[0].impactCue);assert(!ghost.players[0].impactCue);
  const frames=[0,.2,.5,.87].map(t=>impactFrame(receiver,p.impactCue,t));
  assert(frames.every(f=>f?.action==="localImpact"&&f.impactType===type));
  assert(frames.every(f=>JSON.stringify(f.lens)===JSON.stringify(frames[0].lens)));
  assert.equal(impactFrame(receiver,p.impactCue,IMPACT_SECONDS),null);
  assert.equal(impactFrame(receiver,null,.1),null);
 }
});
test("three rescue episodes shrink time and compose perks; fourth valid final-heart hit is immediate death",()=>{
 for(const [hp,gp,expected] of [[null,null,[50,30,20]],["endurance",null,[50,30,20]],[null,"doom",[50,30,20]],["teamspirit","doom",[50,30,20]]]){
  const game=newGame([0,1,2],{ghostSlot:2,rescuePilot:true,ghostPerk:gp,humanPerks:{0:hp}}),p=game.players[0];
  Object.assign(p,{hits:1,lives:1});
  for(const duration of expected){
   near(game);assert(p.downed);assert.equal(p.downed.remaining,duration-.025);assert.equal(rescueDuration(game,p),duration);assert.equal(p.lives,1);
   assert.equal(downCount(p),game.rescueStats.downs);
   finishDown(game,p);assert(!p.downed);assert.equal(p.lives,1);assert.equal(p.hits,1);
  }
  assert.equal(p.rescuesReceived,RESCUE_RULES.maxDowns);assert.equal(game.rescueStats.saved,RESCUE_RULES.maxDowns);
  const before=game.seconds,torch=p.items.find(q=>q.type==="light").id,items=p.items.filter(q=>q.type!=="light").map(q=>q.id);
  near(game);assert(p.eliminated);assert.equal(p.lives,0);assert.equal(p.hits,2);assert(!p.downed);
  assert.equal(downCount(p),RESCUE_RULES.maxDowns);assert.equal(game.rescueStats.downs,3);assert.equal(game.rescueStats.expired,0);
  assert.equal(game.ghost.catches,4);assert.ok(Math.abs(game.seconds-(before-.025))<1e-8);
  assert.ok(items.every(id=>game.drops.some(q=>q.item.id===id)));assert(!game.drops.some(q=>q.item.id===torch));assert.deepEqual(p.items,[]);
  assert.equal(finishDown(game,p),false);assert.equal(beginDown(game,p,{}),false);
 }
});

test("a second nonlethal contact refreshes one host clock, never stacks the escape multiplier",()=>{
 const game=newGame([0,1,2],{ghostSlot:2,rescuePilot:true}),p=near(game);
 // Model a healed survivor with part of the first burst still active.
 Object.assign(p,{lives:2,injuryTime:.6,shield:0});
 Object.assign(game.ghost,{delay:0,attack:null});
 near(game);
 assert.equal(p.injuryTime,3);
 assert.equal(RULES.walk*boost(p),6.08);
 assert.equal(stateFor(game,1).players[0].injuryTime,3);
});
