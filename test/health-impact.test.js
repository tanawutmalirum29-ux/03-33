import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,RULES,stateFor} from "../src/game.js";
import {beginAttack,attackYaw} from "../src/ghost-combat.js";
import {finishDown,rescueDuration} from "../src/rescue.js";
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
 near(game);assert.equal(p.lives,1);assert.equal(p.hits,1);assert.equal(p.z,-7);assert(!p.downed&&!p.eliminated);assert(!p.impactCue);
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
test("repeat rescue time shrinks only after successful help; endurance and doom compose with a fair 4-second floor",()=>{
 for(const [hp,gp,expected] of [[null,null,[12,9,6,4,4]],["endurance",null,[16,13,10,7,4]],[null,"doom",[9,6.75,4.5,4,4]],["endurance","doom",[12,9.75,7.5,5.25,4]]]){
  const game=newGame([0,1,2],{ghostSlot:2,rescuePilot:true,ghostPerk:gp,humanPerks:{0:hp}}),p=game.players[0];
  Object.assign(p,{hits:1,lives:1});
  for(const duration of expected){
   near(game);assert(p.downed);assert.equal(p.downed.remaining,duration-.025);assert.equal(rescueDuration(game,p),duration);assert.equal(p.lives,1);
   finishDown(game,p);assert(!p.downed);assert.equal(p.lives,1);assert.equal(p.hits,1);
  }
  assert.equal(p.rescuesReceived,expected.length);assert.equal(game.rescueStats.saved,expected.length);
 }
});
