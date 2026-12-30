import {floorNoise} from "../src/dorm-play.js";
import {floorSounds} from "../src/dorm-plan.js";
import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {beginAttack,attackYaw} from "../src/ghost-combat.js";
import {nearMissVaultTime,silentNearMiss,confirmNearMiss,NEAR_MISS} from "../src/near-miss.js";
import {normalizeMinorPerks} from "../src/minor-perks.js";
import {noiseLevel} from "../src/hearing.js";
const idle={yaw:0,pitch:0,right:0,forward:0,light:false};
const fixture=(perks=[],job="runner")=>{
 const g=newGame([0,1,2],{ghostSlot:2,careers:{0:job},humanMinorPerks:{0:perks},rescuePilot:true,spawnRandom:()=>.5}),p=g.players[0],h=g.ghost;
 Object.assign(p,{x:0,z:-8,floor:3,yaw:0,lives:2});
 Object.assign(g.players[1],{x:14.2,z:-8,floor:3});
 Object.assign(h,{type:"warden",active:true,delay:0,stun:0,wakeRemaining:0,attack:null,x:0,z:-10,floor:3,yaw:0,hearts:4});
 return {g,p,h};
};
function arm(h,p){h.attack=null;h.yaw=attackYaw(h,p);assert(beginAttack(h));h.attack.remaining=.01;}
test("ordinary real near-miss confirms only after the actual missed swing, silences footsteps for 3 seconds",()=>{
 const {g,p,h}=fixture(["closeCall"]);arm(h,p);
 step(g,{0:{...idle,forward:-1}},.075);
 assert(p.z>-7.8);assert.equal(p.lives,2);assert(!silentNearMiss(g,p));
 step(g,{},.15);assert.equal(h.attack.outcome,"miss");assert(silentNearMiss(g,p));
 assert.equal(noiseLevel(g,p,"walk"),0);assert(noiseLevel(g,p,"drop")>0);
 g.team.time+=3.01;assert(!silentNearMiss(g,p));assert(noiseLevel(g,p,"walk")>0);
 confirmNearMiss(g,p);assert(!silentNearMiss(g,p),"20s cooldown prevents reactivation");
});
test("idle missed swing and landed hit cannot activate ordinary movement minor perks",()=>{
 for(const far of [true,false]){
  const {g,p,h}=fixture(["closeCall"]);if(far)h.z=-13;
  arm(h,p);step(g,{},.2);assert.equal(p.lives,far?2:1);assert(!silentNearMiss(g,p));
 }
});
test("perfect Raven dodge also triggers transferable minor effect",()=>{
 const {g,p,h}=fixture(["closeCall"],"raven");h.z=p.z-.5;arm(h,p);
 step(g,{0:{...idle,right:1,skill:true}},.025);assert.equal(p.lives,2);assert(silentNearMiss(g,p));
});
test("No Hesitation has 2 second window, only window vault, consumes on start and cooldown 30 seconds",()=>{
 const {g,p}=fixture(["noHesitation"]);assert(confirmNearMiss(g,p));
 assert.equal(nearMissVaultTime(g,p,{pallet:true},1,true),1);
 assert.equal(nearMissVaultTime(g,p,{window:true},1,false),.75);
 assert.equal(nearMissVaultTime(g,p,{window:true},1,true),.75);
 assert.equal(nearMissVaultTime(g,p,{window:true},1,true),1);
 g.team.time+=29;confirmNearMiss(g,p);assert.equal(nearMissVaultTime(g,p,{window:true},1,true),1);
 g.team.time+=1;confirmNearMiss(g,p);assert.equal(nearMissVaultTime(g,p,{window:true},1,false),.75);
 g.team.time+=2.01;assert.equal(nearMissVaultTime(g,p,{window:true},1,true),1);
});
test("Beyond Instinct requires two confirmed evades within 45s and shortens only the current recharge",()=>{
 const {g,p}=fixture(["beyondInstinct"]);p.recharge=40;
 confirmNearMiss(g,p);assert.equal(p.recharge,40);
 g.team.time+=30;confirmNearMiss(g,p);assert.equal(p.recharge,32);
 g.team.time+=1;confirmNearMiss(g,p);g.team.time+=1;confirmNearMiss(g,p);assert.equal(p.recharge,32);
 g.team.time+=60;confirmNearMiss(g,p);assert.equal(p.recharge,32);
 g.team.time+=46;confirmNearMiss(g,p);assert.equal(p.recharge,32);
 g.team.time+=1;confirmNearMiss(g,p);assert.equal(p.recharge,25.6);
 assert.deepEqual(normalizeMinorPerks("survivors",["closeCall","noHesitation","beyondInstinct"]),["closeCall","noHesitation"]);
});

test("Close Call also silences footsteps on authored dorm noisy surfaces",()=>{
 const g=newGame([0,1,2],{map:"dorm",dormV2:true,mapScope:"full",ghostSlot:2,humanMinorPerks:{0:["closeCall"]}}),p=g.players[0];
 Object.assign(p,floorSounds[0]);
 confirmNearMiss(g,p);floorNoise(g,p,0);assert(!g.dorm.sound);
 g.team.time+=3.1;floorNoise(g,p,0);assert(g.dorm.sound);
});
