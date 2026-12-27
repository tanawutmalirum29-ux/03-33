import test from "node:test";
import assert from "node:assert/strict";
import { createTraceGesture } from "../src/trace-perk-ui.js";
import { logicalDelta } from "../src/landscape.js";
import { skillPresentation } from "../src/skill-ui.js";
test("own pointer drags camera incrementally; second touch cannot steer or release it",()=>{
 const changes=[],finishes=[],motions=[],g=createTraceGesture({onStart:()=>true,onMove:(x,y)=>motions.push([x,y]),onChange:q=>changes.push(q),onFinish:(cancel,q)=>finishes.push([cancel,q.id])});
 assert(g.begin("pointer",1,100,100));assert.equal(g.pointer,1);assert(!g.begin("pointer",2,100,100));assert(!g.move(2,100,20));assert(!g.finish("pointer",2));assert(g.active);
 assert(g.move(1,100,30));assert(g.move(1,140,45));assert(g.move(1,90,150));assert.deepEqual(motions,[[0,-70],[40,15],[-50,105]]);
 assert(g.finish("pointer",1));assert.deepEqual(finishes,[[false,1]]);assert(!g.active);assert(!g.finish("pointer",1));assert.equal(changes.length,2);
});
test("upward drag rotates rather than cancelling; lost pointer and Escape cancel once",()=>{
 const finishes=[],deltas=[],g=createTraceGesture({onStart:()=>true,onMove:(x,y)=>deltas.push(logicalDelta(x,y,true)),onFinish:x=>finishes.push(x)});
 assert(g.begin("pointer",7,120,120));g.move(7,210,120);assert(g.active);assert.deepEqual(deltas,[logicalDelta(90,0,true)]);g.finish("pointer",7,true);assert.deepEqual(finishes,[true]);
 assert(g.begin("key"));assert(g.cancel());assert(!g.finish("key"));assert.deepEqual(finishes,[true,true]);
});
test("30-second active ghost skill lock is rendered with actual seconds; passive ability stays passive",()=>{
 const g={type:"warden",skillLock:29.5,recharge:0};
 const info=skillPresentation(g);assert(info.disabled);assert.equal(info.state,"cooldown");assert.equal(info.seconds,30);
 const doll=skillPresentation({type:"doll",skillLock:30,recharge:0});assert(doll.disabled);assert.equal(doll.state,"passive");
 const available=skillPresentation({type:"warden",skillLock:0,recharge:0});assert.equal(available.state,"ready");assert(!available.disabled);
});
