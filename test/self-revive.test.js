import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {beginDown,finishDown,downCount,startRescue,tickRescue,canStartSelfRevive,selfReviveUsesLeft,rescueFraction,RESCUE_RULES} from "../src/rescue.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {rescueDisplay} from "../src/rescue-ui.js";
const idle={yaw:0,pitch:0,forward:0,right:0,light:false};
const tick=(game,n,inputs={})=>{for(let i=0;i<n;i++)step(game,structuredClone(inputs),.025);};
const approx=(a,b)=>assert(Math.abs(a-b)<1e-6,a+" vs "+b);
function fixture(solo=false){
 const game=newGame(solo?[0,2]:[0,1,2],{map:"dorm",dormV2:true,mapScope:"full",ghostSlot:2,rescuePilot:true,selfRevive:true,spawnRandom:()=>.5});
 const p=game.players[0],q=game.players[1];
 Object.assign(p,{x:-5,z:-19,floor:1,lives:1,hits:1});
 if(q)Object.assign(q,{x:-3.8,z:-19,floor:1,lives:1,hits:1});
 Object.assign(game.ghost,{active:false,wakeRemaining:300,x:999,z:999});
 assert(beginDown(game,p,{x:p.x,z:p.z,floor:p.floor}));
 return {game,p,q};
}
test("self revival takes exactly 15s, pauses bleed, and consumes its first charge only on successful completion",()=>{
 const {game,p}=fixture(true);
 assert(game.selfRevive&&game.rescuePilot);assert.equal(selfReviveUsesLeft(p),2);
 const remaining=p.downed.remaining;
 const payload=sanitizeRemoteInput({...idle,use:"self:toggle",progress:5,selfRevives:-99});
 assert.equal(payload.use,"self:toggle");assert(!("selfRevives" in payload));
 tick(game,1,{0:payload});tick(game,598);
 assert(p.downed);assert(p.downed.self);approx(p.downed.remaining,remaining);assert.equal(selfReviveUsesLeft(p),2);
 const view=rescueDisplay(stateFor(game,0),0);assert.equal(view.mode,"self");assert.equal(view.percent,99);
 tick(game,1);assert(!p.downed);assert.equal(p.lives,1);assert.equal(p.hits,1);assert.equal(selfReviveUsesLeft(p),1);assert.equal(game.rescueStats.selfSaved,1);assert.equal(downCount(p),1);
});
test("self and friend share exact progress, no double rate, and moving cancels without losing percent",()=>{
 const {game,p,q}=fixture();
 const initial=p.downed.remaining;
 tick(game,1,{0:{...idle,use:"self:toggle"}});tick(game,299);
 approx(rescueFraction(p.downed),.5);approx(p.downed.remaining,initial);
 tick(game,1,{0:{...idle,forward:1}});
 assert(!p.downed.self);approx(rescueFraction(p.downed),.5);approx(p.downed.remaining,initial-.025);
 // Friend alone completes the remaining 50% in ordinary 2.5 seconds.
 tick(game,1);assert(startRescue(game,q,"0"));tick(game,99);assert(p.downed);tick(game,1);
 assert(!p.downed);assert.equal(selfReviveUsesLeft(p),2);assert.equal(game.rescueStats.selfSaved,undefined);
});
test("minimum one full second of friend assistance when self progress is near complete",()=>{
 const {game,p,q}=fixture();
 p.downed.progress=RESCUE_RULES.help*.99;
 q.perk="solidarity";
 assert(startRescue(game,q,"0"));
 for(let n=0;n<39;n++)tickRescue(game,.025,()=>assert.fail("expired"));
 assert(p.downed);assert(rescueFraction(p.downed)>.99);
 tickRescue(game,.025,()=>assert.fail("expired"));assert(!p.downed);
 assert.equal(selfReviveUsesLeft(p),2);
});
test("two self-revives across any of first three downs, later needs friend, fourth is terminal",()=>{
 const {game,p,q}=fixture();
 for(let n=1;n<=2;n++){
   p.downed.self=true;tickRescue(game,15,()=>assert.fail("expired"));
   assert(!p.downed);assert.equal(selfReviveUsesLeft(p),2-n);assert.equal(p.lives,1);
   p.shield=0;assert(beginDown(game,p,{x:p.x,z:p.z,floor:p.floor}));
 }
 assert.equal(downCount(p),3);assert(!canStartSelfRevive(game,p));
 tick(game,1,{0:{...idle,use:"self:toggle"}});assert(!p.downed.self);
 assert(startRescue(game,q,"0"));tickRescue(game,5,()=>assert.fail("expired"));
 assert(!p.downed);assert.equal(downCount(p),3);assert(!beginDown(game,p,{x:p.x,z:p.z,floor:p.floor}));
});
test("all down no longer ends the round while an eligible self-rescuer remains; exhausted credits do not keep the round alive",()=>{
 const {game,p,q}=fixture();
 assert(beginDown(game,q,{x:q.x,z:q.z,floor:q.floor}));
 tickRescue(game,.025,()=>assert.fail("must allow self rescue"));
 p.selfRevives=q.selfRevives=2;
 const expired=[];tickRescue(game,.025,q=>expired.push(q));
 assert.equal(expired.length,2);
});
