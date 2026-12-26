import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,RULES} from "../src/game.js";
import {attackYaw,beginAttack} from "../src/ghost-combat.js";
import {humanSpeedMultiplier,publicHuman} from "../src/survivor-perks.js";
import {beginDown,downCount,finishDown} from "../src/rescue.js";
import {finishDormEscape} from "../src/dorm-quests.js";
import {sight} from "../src/floor.js";

const idle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
function hit(game,p,g=game.ghost){
 const x=game.dorm?8:0;
 Object.assign(p,{x,z:-7,floor:3,shield:0,...game.dorm&&{v2:true}});
 Object.assign(g,{x,z:-8,floor:3,active:true,wakeRemaining:0,delay:0,stun:0,attack:null,frozen:false,power:0,yaw:0,...game.dorm&&{v2:true}});
 g.yaw=attackYaw(g,p);assert(beginAttack(g));g.attack.remaining=.01;
 step(game,{},.025);
}
function deactivate(g){if(g){g.active=false;g.wakeRemaining=5000;}}
function ticks(g,n){for(let i=0;i<n;i++)step(g,{},.025);}
function finalHeart(p){Object.assign(p,{hits:1,lives:1});}
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
for(const dormV2 of [false,true]){
 test(`actual ${dormV2?"V2":"classic"} final strike charges once and collapses in exactly four seconds`,()=>{
 const g=newGame(dormV2?[0,1,2,3]:[0,1,2],{dormV2,ghostSlot:2,ghostPerk:"silent",secondGhost:{slot:3,type:"doll",perk:"silent"},humanPerks:{0:"adrenaline"},rescuePilot:true});
 const p=g.players[0];deactivate(g.partner);finalHeart(p);const seconds=g.seconds;
 hit(g,p);assert(p.adrenalinePending);assert.equal(p.adrenalineTime,4);assert.equal(p.adrenalineWait,60);
 assert.equal(g.ghost.catches,1);assert.equal(g.ghost.delay,2.8);near(g.seconds,seconds-RULES.penalty-.025);
 assert(!p.downed&&!p.impactCue);assert.equal(downCount(p),0);
 assert.equal(humanSpeedMultiplier(p,true),1.5);assert.equal(humanSpeedMultiplier(p,false),1);
 assert.equal(stateFor(g,0).players[0].adrenalineTime,4);
 for(const k of ["perk","adrenalineTime","adrenalinePending","adrenalineWait"])assert(!(k in publicHuman(p)));
 deactivate(g.ghost);
 ticks(g,159);assert(p.adrenalinePending);near(p.adrenalineTime,.025);assert(!p.downed);
 ticks(g,1);assert(!p.adrenalinePending);assert(p.downed);assert.equal(p.downed.remaining,50);assert.equal(downCount(p),1);
 assert.equal(g.ghost.catches,1);near(g.seconds,seconds-RULES.penalty-4.025);near(p.adrenalineWait,56);
 finishDown(g,p);hit(g,p);assert(p.downed);assert(!p.adrenalinePending);assert.equal(downCount(p),2);assert.equal(g.ghost.catches,2);
 });
}
test("second actual hunter hit shortens pending collapse without duplicate penalty or extension",()=>{
 const g=newGame([0,1,2,3],{dormV2:true,ghostSlot:2,ghostPerk:"silent",secondGhost:{slot:3,type:"doll",perk:"silent"},humanPerks:{0:"adrenaline"},rescuePilot:true});
 const p=g.players[0];deactivate(g.partner);finalHeart(p);hit(g,p);deactivate(g.ghost);
 const seconds=g.seconds;hit(g,p,g.partner);assert(p.downed);assert(!p.adrenalinePending);
 assert.equal(g.ghost.catches,1);assert.equal(g.partner.catches,0);assert.equal(downCount(p),1);near(g.seconds,seconds-.025);
});
test("solo final strike permits four seconds but cannot avert mandatory death; fourth down cap is immediate",()=>{
 const g=newGame([0,1],{ghostSlot:1,ghostPerk:"silent",humanPerks:{0:"adrenaline"}}),p=g.players[0];finalHeart(p);hit(g,p);
 assert(p.adrenalinePending);deactivate(g.ghost);ticks(g,159);assert(!p.eliminated);ticks(g,1);assert(p.eliminated);assert.equal(g.result,"lost");
 const q=newGame([0,1,2],{ghostSlot:2,ghostPerk:"silent",humanPerks:{0:"adrenaline"},rescuePilot:true}),r=q.players[0];
 finalHeart(r);r.downCount=3;hit(q,r);assert(r.eliminated);assert(!r.adrenalinePending);
});
test("team spirit genuine down grants other living teammates one running-only timed boost",()=>{
 const g=newGame([0,1,2,3,4],{dormV2:true,ghostSlot:4,ghostPerk:"silent",humanPerks:{0:"teamspirit",1:"teamspirit",2:"composure"},rescuePilot:true});
 const [p,q,r,s]=Object.values(g.players);s.eliminated=true;finalHeart(p);hit(g,p);deactivate(g.ghost);
 assert(p.downed);assert(!p.teamspiritTime);assert.equal(q.teamspiritTime,4);assert.equal(r.teamspiritTime,4);assert(!s.teamspiritTime);
 assert.equal(humanSpeedMultiplier(r,true),1.15);assert.equal(humanSpeedMultiplier(r,false),1);
 r.recoveryTime=3;r.perk="recovery";assert.equal(humanSpeedMultiplier(r,true),1.15);assert(!("teamspiritTime" in publicHuman(r)));
 ticks(g,80);near(r.teamspiritTime,2);assert(beginDown(g,q,{...q}));assert.equal(r.teamspiritTime,4);assert.equal(humanSpeedMultiplier(r,true),1.15);
 ticks(g,159);near(r.teamspiritTime,.025);ticks(g,1);assert.equal(r.teamspiritTime,0);assert.equal(humanSpeedMultiplier(r,true),1);
});
test("continuous instinct senses active cloaked same-floor hunter through walls, never across floors",()=>{
 const g=newGame([0,1,2,3],{dormV2:true,ghostSlot:2,ghostPerk:"silent",secondGhost:{slot:3,type:"blackout",perk:"silent"},humanPerks:{0:"instinct"},rescuePilot:true});
 const p=g.players[0];deactivate(g.ghost);
 Object.assign(p,{x:0,z:-7,floor:3,v2:true});
 Object.assign(g.partner,{x:12,z:-7,floor:2,active:true,wakeRemaining:0,power:6,v2:true});
 ticks(g,1);assert.equal(p.instinctTime,0,"no opposite-floor warning");g.partner.floor=3;assert.equal(sight(p,g.partner,g),false,"physical wall obstructs sight");ticks(g,1);assert.equal(p.instinctTime,1,"same-floor cloak is sensed");assert(!("instinctTime" in publicHuman(p)));
 g.partner.floor=2;ticks(g,1);assert.equal(p.instinctTime,0,"floor transition clears warning immediately");g.partner.floor=3;ticks(g,1);assert.equal(p.instinctTime,1);g.partner.x=22;ticks(g,1);assert.equal(p.instinctTime,0);g.partner.x=12;ticks(g,1);assert.equal(p.instinctTime,1);
 deactivate(g.partner);ticks(g,1);assert.equal(p.instinctTime,0);
});
