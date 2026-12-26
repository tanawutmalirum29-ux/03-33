import test from "node:test";
import assert from "node:assert/strict";
import { newGame } from "../src/game.js";
import { makeDormIdleMetrics } from "../scripts/dorm-v2-idle-metrics.mjs";
const dt=.08;
test("Hospital-compatible idle counts standing/unassigned/stationary only; detailed work is separate",()=>{
  const g=newGame([0,1,2,3],{dormV2:true,rescuePilot:true});
  const [a,b,c,d]=Object.values(g.players);
  a.motion=0;b.motion=0;b.work={id:"roll",step:1};c.downed={remaining:12};d.eliminated=true;
  const observer=makeDormIdleMetrics(g,dt,(_g,p)=>({objective:p===b,kind:p===b?"work":null}));
  const pre=observer.before(),before=JSON.stringify(g);
  observer.after(pre);
  const o=observer.finish();
  assert.equal(JSON.stringify(g),before);
  assert.equal(o.standingPersonSeconds,.16);assert.equal(o.idleNoTaskPersonSeconds,.08);
  assert.equal(o.idleNoTaskFraction,.5);assert.equal(o.categories["quest-occupied"],.08);
  assert.equal(o.categories.stationary,.08);assert.equal(o.downedPersonSeconds,.08);assert.equal(o.eliminatedPersonSeconds,.08);
  assert.equal(o.categoryBalanceError,0);assert.equal(o.stationaryBalanceError,0);
});
test("hidden/support idle ratio remains compatible but not credited as stationary guard/watch",()=>{
  const g=newGame([0,1],{dormV2:true,rescuePilot:true});
  const [a,b]=Object.values(g.players);a.hidden=201;a.motion=0;b.motion=0;
  const observer=makeDormIdleMetrics(g,dt,()=>({objective:false,kind:"standby"}));
  observer.after(observer.before());
  const o=observer.finish();
  assert.equal(o.idleNoTaskPersonSeconds,.16);assert.equal(o.categories.hiding,.08);
  assert.equal(o.stationaryReasons["guard-watch"],.08);assert.equal(o.categories.stationary,.08);
});
test("phase and gate-only reason are separated before the 09:17 threshold",()=>{
  const g=newGame([0],{dormV2:true});g.dorm.done.push("report","frontKey","rearKey","fireKey","front","rear","fire");
  const observer=makeDormIdleMetrics(g,dt,()=>({objective:false,kind:"standby"}));
  observer.after(observer.before());
  const o=observer.finish();
  assert.equal(o.phases["main-case"].standingPersonSeconds,0);
  assert.equal(o.phases["escape-phase"].standingPersonSeconds,.08);
  assert.equal(o.stationaryReasons["gate-only"],.08);
  assert.equal(o.categoryBalanceError,0);
});
