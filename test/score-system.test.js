import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,removePlayer,stateFor} from "../src/game.js";
import {beginAttack,attackYaw} from "../src/ghost-combat.js";
import {finishRound} from "../src/round-outcome.js";
import {scoreSnapshot,scoreTotal,scoreBreakdown,scoreQuestUnit,scoreQuestComplete,scoreEvent,tickScoreChase,scoreAwards,initScore,scoreImpact,scoreCollapse} from "../src/score-system.js";
import {tickBeamStop} from "../src/light-rules.js";

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+" vs "+b);
function hit(g,p,h=g.ghost){
 Object.assign(h,{x:p.x,z:p.z-.5,floor:p.floor,active:true,delay:0,stun:0,victim:null,windup:0,attack:null,frozen:false,yaw:0});
 h.yaw=attackYaw(h,p);assert(beginAttack(h));h.attack.remaining=.01;step(g,{},.025);
}
test("score on real hits/down with no team clock penalty on every map",()=>{
 for(const map of ["legacy","dorm","hospital"]){
  const g=newGame([0,1,2],{map:map==="hospital"?"hospital":"dorm",dormV2:map==="dorm",ghostSlot:2,rescuePilot:true});
  const p=g.players[0],s=g.seconds;if(map==="legacy")Object.assign(p,{x:0,z:-8,floor:3});
  hit(g,p);assert.equal(p.lives,1);p.shield=0;hit(g,p);assert(p.downed);
  near(s-g.seconds,.05);assert.deepEqual(scoreSnapshot(g,g.ghost),{heartsHit:2,downs:1});
  finishRound(g,"lost","timeout");assert.equal(g.roundOutcome.hunters[0].score,350);assert.equal(g.roundOutcome.winner,"hunter");
 }
});
test("normal solo final-heart defeat attributes one death and two hits",()=>{
 const g=newGame([0,1],{ghostSlot:1});const p=g.players[0];Object.assign(p,{x:0,z:-8,floor:3});
 hit(g,p);p.shield=0;hit(g,p);assert.equal(g.result,"lost");
 const row=g.roundOutcome.hunters[0];assert.deepEqual(row.performance,{heartsHit:2,deaths:1});assert.equal(row.score,500);
});
test("two hunters have independent capture and defeat facts",()=>{
 const g=newGame([0,1,2],{dormV2:true,ghostSlot:1,secondGhost:{slot:2,type:"doll"}});
 const p=g.players[0];scoreImpact(g,g.ghost,p,1);scoreImpact(g,g.partner,p,2);scoreCollapse(g,p);scoreCollapse(g,p,true);
 assert.deepEqual(scoreSnapshot(g,g.ghost),{heartsHit:1});assert.deepEqual(scoreSnapshot(g,g.partner),{heartsHit:2,downs:1,deaths:1});
});
test("a shielded attack gives no score and advances only the normal clock",()=>{
 const g=newGame([0,1],{ghostSlot:1});const p=g.players[0];Object.assign(p,{x:0,z:-8,floor:3,shield:8});
 const s=g.seconds;hit(g,p);near(s-g.seconds,.025);assert.equal(p.lives,2);assert.deepEqual(scoreSnapshot(g,g.ghost),{});
});
test("shared checkpoint completion bonus follows contribution and duplicate indices cannot farm",()=>{
 const g=newGame([0,1,2],{ghostSlot:2});const [p,q]=Object.values(g.players);
 assert(scoreQuestUnit(g,p,"work",0,4));assert(scoreQuestUnit(g,p,"work",1,4));assert(!scoreQuestUnit(g,q,"work",1,4));
 assert(scoreQuestUnit(g,q,"work",2,4));assert(scoreQuestUnit(g,q,"work",3,4));assert(scoreQuestComplete(g,"work"));assert(!scoreQuestComplete(g,"work"));
 assert.equal(scoreTotal(scoreSnapshot(g,p)),225);assert.equal(scoreTotal(scoreSnapshot(g,q)),225);
});
test("terminating or disconnected seat retains its score and final snapshots are identical to all viewers",()=>{
 const g=newGame([0,1,2],{ghostSlot:2});const [p,q]=Object.values(g.players);
 scoreQuestUnit(g,p,"work",0,2);removePlayer(g,0);scoreQuestUnit(g,q,"work",1,2);scoreQuestComplete(g,"work");
 finishRound(g,"lost","timeout");assert.equal(g.roundOutcome.survivors[0].score,225);assert.equal(g.roundOutcome.survivors[0].status,"disconnected");
 assert.deepEqual(stateFor(g,1).roundOutcome,stateFor(g,2).roundOutcome);
 assert.equal(g.roundOutcome.winner,"hunter");assert(scoreAwards(g.roundOutcome).length>0);
});
test("chase requires pursuit and sight, and two hunters never multiply survivor duration",()=>{
 const p={x:0,z:4,floor:3,motionZ:1,running:true},q={x:9,z:9,floor:2,motionZ:1,running:true};
 const hunt={x:0,z:0,floor:3,yaw:0,motionZ:2,active:true,hearts:4,slot:4};
 const g={players:{0:p,1:q},ghost:hunt,partner:{...hunt,secondary:true,slot:5}};initScore(g);
 for(let i=0;i<12;i++){hunt.z+=.5;g.partner.z+=.5;p.z+=.5;tickScoreChase(g,.25,()=>false);}
 assert.deepEqual(scoreSnapshot(g,p),{});
 for(let i=0;i<12;i++){hunt.z+=.5;g.partner.z+=.5;p.z+=.5;tickScoreChase(g,.25,()=>true);}
 const a=scoreSnapshot(g,hunt),b=scoreSnapshot(g,g.partner),c=scoreSnapshot(g,p);
 assert(a.chaseSeconds>0);near(a.chaseSeconds,b.chaseSeconds);near(a.chaseSeconds,c.delaySeconds);
 assert.deepEqual(scoreSnapshot(g,q),{});
});
test("flashlight success awards once rather than every tick",()=>{
 const g=newGame([0]);const p=g.players[0];
 for(let i=0;i<20;i++)tickBeamStop(g,.1,()=>true);
 assert.equal(scoreSnapshot(g,p).stop,1);
 for(let i=0;i<10;i++)tickBeamStop(g,.1,()=>true);
 assert.equal(scoreSnapshot(g,p).stop,1);
});
test("score totals equal category points and zero-performance awards are omitted",()=>{
 const f={questPercent:33.333,quests:.333,delaySeconds:7.111};
 assert.equal(scoreTotal(f),Object.values(scoreBreakdown(f)).reduce((a,b)=>a+b,0));
 assert.deepEqual(scoreAwards({survivors:[{performance:{}}],hunters:[{performance:{}}]}),[]);
});

test("chase scores reject stationary oscillation with a falsely forward last-frame velocity",()=>{
 const p={x:0,z:4,floor:3,motionZ:1,running:true};
 const h={x:0,z:0,floor:3,yaw:0,motionZ:4.5,active:true,hearts:4,slot:4};
 const g={players:{0:p},ghost:h};initScore(g);
 for(let i=0;i<80;i++){h.z=i%2?.005:0;tickScoreChase(g,.25,()=>true);}
 assert.deepEqual(scoreSnapshot(g,p),{});assert.deepEqual(scoreSnapshot(g,h),{});
 for(let i=0;i<12;i++){h.z+=.5;p.z+=.5;tickScoreChase(g,.25,()=>true);}
 assert(scoreSnapshot(g,p).delaySeconds>0);near(scoreSnapshot(g,p).delaySeconds,scoreSnapshot(g,h).chaseSeconds);
});
