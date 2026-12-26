import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,RULES,stateFor} from "../src/game.js";
import {beginAttack,attackYaw} from "../src/ghost-combat.js";
import {beginDown,finishDown,rescueDuration,RESCUE_RULES,downCount} from "../src/rescue.js";
import {boost} from "../src/abilities.js";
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
test("confirmed first heart damage preserves position, torch, inventory and motion control; boost disappears at two seconds",()=>{
 const game=newGame([0,1,2],{ghostSlot:2,rescuePilot:true}),p=game.players[0];
 p.light=true;const battery=activeLight(p).battery,ids=p.items.map(i=>i.id);
 near(game);assert.equal(p.lives,1);assert.equal(p.hits,1);assert.equal(p.z,-7);assert(!p.downed&&!p.eliminated);assert(!p.impactCue);assert.equal(downCount(p),0);
 assert.equal(p.animation.kind,"injured");assert(!visualHuman(p).downed);
 assert.equal(p.injuryTime,RULES.injuryTime);assert.equal(boost(p),RULES.injuryBoost);
 assert.equal(p.light,true);assert.deepEqual(p.items.map(i=>i.id),ids);assert(activeLight(p).battery<battery);
 game.ghost.active=false;const z=p.z;
 step(game,{0:{...idle,forward:1,run:true}},.1);
 assert(Math.abs(p.z-z+RULES.sprint*RULES.injuryBoost*.1)<1e-8);
 for(let n=0;n<76;n++)step(game,{},.025);
 assert(!p.injuryTime);assert.equal(boost(p),1);
});
test("final-heart contact sends a private confirmed scare to just the victim and uses a continuous stable camera",()=>{
 for(const type of ["warden","doll","blackout"]){
  const game=newGame([0,1,2],{ghostSlot:2,rescuePilot:true,ghostType:type}),p=game.players[0];
  Object.assign(p,{hits:1,lives:1});near(game);
  assert(p.downed);assert.equal(p.lives,1);assert.equal(p.impactCue.type,type);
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
 for(const [hp,gp,expected] of [[null,null,[50,30,20]],["endurance",null,[50,30,20]],[null,"doom",[37.5,22.5,15]],["teamspirit","doom",[37.5,22.5,15]]]){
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
  assert.equal(game.ghost.catches,4);assert.ok(Math.abs(game.seconds-(before-RULES.penalty-.025))<1e-8);
  assert.ok(items.every(id=>game.drops.some(q=>q.item.id===id)));assert(!game.drops.some(q=>q.item.id===torch));assert.deepEqual(p.items,[]);
  assert.equal(finishDown(game,p),false);assert.equal(beginDown(game,p,{}),false);
 }
});
