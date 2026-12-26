import assert from "node:assert/strict";
import test from "node:test";
import {newGame,step,stateFor} from "../src/game.js";
import {beginDown,downCount,rescueDuration,RESCUE_RULES} from "../src/rescue.js";
test("host uses 50/30/20 actual elapsed down seconds on both maps and never starts a fourth down",()=>{
 for(const dormV2 of [false,true])for(const episode of [1,2,3]){
  const g=newGame([0,1,2],{dormV2,ghostSlot:2,rescuePilot:true,humanPerks:{0:null},ghostPerk:null});
  const p=g.players[0];
  Object.assign(g.ghost,{active:false,wakeRemaining:10000});
  Object.assign(p,{lives:1,hits:1,downCount:episode-1,rescuesReceived:episode-1,shield:0});
  assert(beginDown(g,p,{x:p.x,z:p.z,floor:p.floor}));
  const duration=[50,30,20][episode-1];
  assert.equal(downCount(p),episode);assert.equal(rescueDuration(g,p),duration);
  assert.equal(p.downed.remaining,duration);
  assert.equal(stateFor(g,0).players[0].downed.remaining,duration);
  assert.equal(stateFor(g,1).players[0].downed.remaining,duration);
  for(let i=0;i<duration*40-1;i++)step(g,{},.025);
  assert(p.downed&&!p.eliminated);assert(Math.abs(p.downed.remaining-.025)<1e-5);
  step(g,{},.025);assert(p.eliminated);assert.equal(p.lives,0);assert.equal(g.rescueStats.expired,1);
 }
 const g=newGame([0,1,2],{ghostSlot:2,rescuePilot:true});g.players[0].downCount=3;
 assert.equal(RESCUE_RULES.maxDowns,3);assert(!beginDown(g,g.players[0],{}));
});
test("retired endurance has no time bonus; doom multiplies by 75% once even with two doom hunters",()=>{
 const g=newGame([0,1,2,3],{dormV2:true,ghostSlot:2,secondGhost:{slot:3,type:"doll",perk:"doom"},ghostPerk:"doom",humanPerks:{0:"endurance"},rescuePilot:true});
 const p=g.players[0];assert.equal(p.perk,"composure");assert.equal(rescueDuration(g,p,1),37.5);assert.equal(rescueDuration(g,p,2),22.5);assert.equal(rescueDuration(g,p,3),15);
 p.perk=null;assert.equal(rescueDuration(g,p,1),37.5);assert.equal(rescueDuration(g,p,2),22.5);assert.equal(rescueDuration(g,p,3),15);
});
