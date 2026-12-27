import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer,RULES,beamCanStun} from "../src/game.js";
import {activeLight,lightRange,remainingLightStuns,flashlightStunLimit} from "../src/inventory.js";
import {tickBeamStop,LIGHT_RESIST_SECONDS,beamQuotaAllows} from "../src/light-rules.js";
import {scoreSnapshot} from "../src/score-system.js";
import {asHunter} from "../src/hunters.js";
import {beginDown,finishDown} from "../src/rescue.js";
const input=(light=true,yaw=0)=>({yaw,pitch:0,forward:0,right:0,run:false,light});
const ticks=(n,fn)=>{for(let i=0;i<n;i++)fn()};
const near=(g,a,b)=>{Object.assign(g.ghost,{active:true,skillLock:0,delay:0,stun:0,x:a.x,z:a.z-1,floor:a.floor,yaw:0});if(b)Object.assign(b,{x:a.x+.1,z:a.z,floor:a.floor,yaw:0});};
test("starting roster fixes 5/4/3/3/2/2/2/2/2 credits for each real or AI survivor",()=>{
 const expected=[5,4,3,3,2,2,2,2,2];
 for(const map of ["dorm","hospital"])for(let n=1;n<=9;n++){
  const g=newGame(Array.from({length:n+1},(_,i)=>i),{map,dormV2:map==="dorm",ghostSlot:n,botSlots:[1,3,5,7],spawnRandom:()=>.5});
  assert.equal(g.flashlightStunLimit,expected[n-1]);
  assert.equal(flashlightStunLimit(n),expected[n-1]);
  for(const p of Object.values(g.players)){assert.equal(p.lightStunsTotal,expected[n-1]);assert.equal(remainingLightStuns(p),expected[n-1]);}
  if(n>1){removePlayer(g,1);assert.equal(g.players[0].lightStunsTotal,expected[n-1]);}
 }
});
test("one paid credit only after two seconds; interrupted aim and eight-second resistance never spend a credit",()=>{
 const g=newGame([0,1,2],{ghostSlot:2}),p=g.players[0],ghost=g.ghost;
 p.lightStunsLeft=1;near(g,p,g.players[1]);
 const tick=(on=true)=>step(g,{0:input(on),1:input(false),2:input(false,Math.PI)},.025);
 ticks(79,()=>tick());assert.equal(p.lightStunsLeft,1);assert(!ghost.frozen);
 tick(false);assert.deepEqual(scoreSnapshot(g,p),{});assert.equal(p.lightStunsLeft,1);assert.equal(ghost.beamCharge,0);
 ticks(80,()=>tick());assert(ghost.frozen);assert.equal(p.lightStunsLeft,0);assert(beamQuotaAllows(g,p));
 ticks(47,()=>tick());assert(ghost.frozen,"paid last credit holds full original duration");
 tick();assert(!ghost.frozen);assert.equal(ghost.beamRest,LIGHT_RESIST_SECONDS);assert(!beamQuotaAllows(g,p));
 ticks(320,()=>tick());assert.equal(ghost.beamCharge,0);assert.equal(p.lightStunsLeft,0);
 ticks(100,()=>tick());assert(!ghost.frozen);assert.equal(ghost.beamCharge,0);assert(p.light);assert(activeLight(p).battery>0);
 assert.deepEqual(scoreSnapshot(g,p),{stop:1});
});
test("two simultaneous charging survivors pay just one deterministic credit for one stop",()=>{
 const g=newGame([0,1,2],{ghostSlot:2}),[a,b]=Object.values(g.players);
 near(g,a,b);
 const tick=()=>step(g,{0:input(),1:input(),2:input(false,Math.PI)},.025);
 ticks(80,tick);assert(g.ghost.frozen);assert.deepEqual([a.lightStunsLeft,b.lightStunsLeft],[3,4]);
 ticks(48,tick);assert.deepEqual([scoreSnapshot(g,a),scoreSnapshot(g,b)],[{stop:1},{}]);assert(!g.ghost.frozen);assert.deepEqual([a.lightStunsLeft,b.lightStunsLeft],[3,4]);
});
test("same last credit cannot freeze two hunters even if both cross threshold together",()=>{
 const g=newGame([0,1,2,3],{map:"hospital",ghostSlot:2,secondGhost:{slot:3,type:"warden"},spawnRandom:()=>.5}),p=g.players[0];
 p.lightStunsLeft=1;
 for(let i=0;i<80;i++)for(const hunter of [g.ghost,g.partner])asHunter(g,hunter,()=>tickBeamStop(g,.025,q=>q===p));
 assert.equal(p.lightStunsLeft,0);assert.equal(g.ghost.frozen,true);assert.equal(g.partner.frozen,false);
 assert.equal(g.partner.beamCharge,0);assert.deepEqual(scoreSnapshot(g,p),{stop:1});
});
test("credits survive a real down and rescue, forged input cannot refill, new round starts fresh",()=>{
 const g=newGame([0,1,2],{ghostSlot:2,rescuePilot:true}),p=g.players[0];
 p.lightStunsLeft=1;assert(beginDown(g,p,{x:p.x,z:p.z,floor:p.floor}));assert(finishDown(g,p));
 assert.equal(p.lightStunsLeft,1);
 step(g,{0:{...input(),lightStunsLeft:999,lightStunsTotal:999,lightLife:p.lightEpoch}},.1);
 assert.equal(p.lightStunsLeft,1);assert.equal(p.lightStunsTotal,4);
 assert.equal(stateFor(g,0).players[0].lightStunsLeft,1);
 const fresh=newGame([0,1,2],{ghostSlot:2});assert.equal(fresh.players[0].lightStunsLeft,4);
});
test("zero battery remains toggleable for three metre emergency beam but cannot charge, stun or consume a credit",()=>{
 const g=newGame([0,1],{ghostSlot:1}),p=g.players[0];near(g,p);activeLight(p).battery=0;
 const before=p.lightStunsLeft;
 ticks(100,()=>step(g,{0:input(),1:input(false,Math.PI)},.025));
 assert(p.light);assert.equal(lightRange(p),3);assert.deepEqual(scoreSnapshot(g,p),{});assert.equal(activeLight(p).battery,0);assert(!beamCanStun(g,p));assert(!g.ghost.frozen);assert.equal(p.lightStunsLeft,before);
 step(g,{0:input(false)},.05);assert(!p.light);step(g,{0:input()},.05);assert(p.light);
});
