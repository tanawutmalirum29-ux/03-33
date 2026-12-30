import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {RAVEN,pressRaven,tickRavenMovement,finishRavenSlice,ravenView,ravenCanPress} from "../src/raven.js";
import {beginAttack,attackYaw,tickAttack} from "../src/ghost-combat.js";
import {jobs} from "../src/abilities.js";
import {scoreSnapshot} from "../src/score-system.js";
import {skillPresentation} from "../src/skill-ui.js";
import {splitSurvivor,restoreSurvivor} from "../src/shared-frame.js";
const input={yaw:0,pitch:0,forward:0,right:1,light:false};
function fixture(){
 const g=newGame([0,1,2],{ghostSlot:2,careers:{0:"raven"},rescuePilot:true,spawnRandom:()=>.5}),p=g.players[0],h=g.ghost;
 Object.assign(p,{x:0,z:-8,floor:3,yaw:0,lives:2});
 Object.assign(g.players[1],{x:14.2,z:-8,floor:3});
 Object.assign(h,{active:false,wakeRemaining:1000});
 return {g,p,h};
}
function strike(g,p,h,{x=p.x,z=p.z-.5}={}){
 Object.assign(h,{active:true,delay:0,stun:0,wakeRemaining:0,attack:null,x,z,floor:p.floor,yaw:0,hearts:4});h.yaw=attackYaw(h,p);assert(beginAttack(h));h.attack.remaining=.01;
}
test("Raven physical dodge, two serial charges, cooldown and miss stagger",()=>{
 const {g,p}=fixture();assert.equal(jobs.raven.name,"เรเวน");assert.equal(p.job,"raven");
  p.x=-.5;const x=p.x;step(g,{0:{...input,skill:true}},.25);
 assert(Math.abs(p.x-x-RAVEN.distance)<1e-7, p.x+" vs "+x);
 assert.equal(p.lives,2);assert.equal(ravenView(g,p).own.charges,1);assert.equal(p.ravenStagger,.65);
 assert(!ravenCanPress(g,p));assert.equal(ravenView(g,p).own.active,false);
 const pos=p.x;step(g,{0:{...input}},.5);assert.equal(p.x,pos);
 step(g,{},2.5);assert(ravenCanPress(g,p));step(g,{0:{...input,skill:true}},.25);
 assert.equal(ravenView(g,p).own.charges,0);assert(!ravenCanPress(g,p));
 g.team.time+=35;finishRavenSlice(g,p);assert.equal(ravenView(g,p).own.charges,1);
 g.team.time+=35;finishRavenSlice(g,p);assert.equal(ravenView(g,p).own.charges,2);
});
test("real contact in perfect window avoids damage and gives one credit, actual recovery reward",()=>{
 const {g,p,h}=fixture();strike(g,p,h);
 step(g,{0:{...input,skill:true}},.025);
 assert.equal(p.lives,2);assert.equal(h.catches,0);assert.equal(h.attack.outcome,"miss");
 assert.equal(scoreSnapshot(g,p).skill,1);assert(ravenView(g,p).own.recovery<27.1);assert.equal(ravenView(g,p).effects.length,1);
 step(g,{},.225);assert(!p.ravenStagger);assert.equal(scoreSnapshot(g,p).skill,1);
});
test("late strike, blocked activation, and empty action not awarded",()=>{
 const {g,p,h}=fixture();assert(pressRaven(g,p,input));tickRavenMovement(g,p,.20);
 strike(g,p,h);step(g,{},.025);assert.equal(p.lives,1);assert.equal(scoreSnapshot(g,p).skill,undefined);
 for(const key of ["downed","vault","transit","firstAidPose","guardDaze","rescuing","stun"]){const f=fixture();f.p[key]=key==="rescuing"?0:true;assert(!pressRaven(f.g,f.p,input),key);}
 const f=fixture();assert(pressRaven(f.g,f.p,input));tickRavenMovement(f.g,f.p,.25);finishRavenSlice(f.g,f.p);assert.equal(scoreSnapshot(f.g,f.p).skill,undefined);assert.equal(ravenView(f.g,f.p).effects.length,0);
});
test("private charge state survives recipient frame and own HUD does not lock on recharge alone",()=>{
 const {g,p}=fixture();step(g,{0:{...input,skill:true}},.025);
 const view=stateFor(g,0),other=stateFor(g,1);assert.equal(view.raven.own.charges,1);assert(!other.raven?.own);
 const info=skillPresentation({...p,ravenCharges:1,ravenRecovery:34,ravenGap:0});assert(!info.disabled);assert.equal(info.remaining,1);
});
test("walls shorten dodge but never permit traversal; no credit for moving into wall",()=>{
 const {g,p}=fixture();p.x=1.44;step(g,{0:{...input,skill:true}},.25);
 assert(p.x>1.44&&p.x<=1.57);assert.equal(p.ravenStagger,.65);assert.equal(scoreSnapshot(g,p).skill,undefined);
});
test("perfect physical afterimage remains private from other-floor observers; no extra hit or shield",()=>{
 const {g,p,h}=fixture();strike(g,p,h);step(g,{0:{...input,skill:true}},.025);
 assert.equal(p.shield,0);assert.equal(h.attack.outcome,"miss");
 const spectator=g.players[1];spectator.floor=2;assert(!stateFor(g,1).raven?.effects.length);
 assert.equal(stateFor(g,0).raven.effects.length,1);
});
