import test from "node:test";
import assert from "node:assert/strict";
import { createTraceGesture } from "../src/trace-perk-ui.js";
import { logicalDelta } from "../src/landscape.js";
import { skillPresentation } from "../src/skill-ui.js";
test("own pointer holds while a second pointer cannot select, cancel or release it",()=>{
 const changes=[],finishes=[],g=createTraceGesture({onStart:()=>true,onChange:q=>changes.push(q),onFinish:(cancel,q)=>finishes.push([cancel,q.id])});
 assert(g.begin("pointer",1,100,100));assert.equal(g.pointer,1);
 assert(!g.begin("pointer",2,100,100));assert(!g.move(2,100,20));assert(!g.finish("pointer",2));assert(g.active);
 assert(g.move(1,100,30));assert(g.cancelling);assert(g.move(1,100,100));assert(!g.cancelling);
 assert(g.finish("pointer",1));assert.deepEqual(finishes,[[false,1]]);assert(!g.active);
 assert(!g.finish("pointer",1));assert.equal(changes.length,4);
});
test("cancel X uses logical upward swipe in landscape and rotated portrait; escape cancels Q once",()=>{
 for(const turned of [false,true]){
  const finishes=[],g=createTraceGesture({toLocalDelta:(x,y)=>logicalDelta(x,y,turned),onStart:()=>true,onFinish:x=>finishes.push(x)});
  assert(g.begin("pointer",7,120,120));let point;
  for(const [x,y] of [[120,30],[30,120],[210,120],[120,210]])if(logicalDelta(x-120,y-120,turned)[1] < -60)point=[x,y];
  assert(point);g.move(7,...point);assert(g.cancelling);g.finish("pointer",7);assert.deepEqual(finishes,[true]);
  assert(g.begin("key"));assert(g.cancel());assert(!g.finish("key"));assert.deepEqual(finishes,[true,true]);
 }
});
test("30-second active ghost skill lock is rendered with actual seconds; passive ability stays passive",()=>{
 const g={type:"warden",skillLock:29.5,recharge:0};
 const info=skillPresentation(g);assert(info.disabled);assert.equal(info.state,"cooldown");assert.equal(info.seconds,30);
 const doll=skillPresentation({type:"doll",skillLock:30,recharge:0});assert(doll.disabled);assert.equal(doll.state,"passive");
 const available=skillPresentation({type:"warden",skillLock:0,recharge:0});assert.equal(available.state,"ready");assert(!available.disabled);
});
