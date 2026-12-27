import test from "node:test";
import assert from "node:assert/strict";
import { createTraceGesture,insideTraceCancel } from "../src/trace-perk-ui.js";
import { logicalDelta } from "../src/landscape.js";
import { canUseHunterPerk } from "../src/hunter-ui.js";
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

test("release on the circular cancel button only, drag off to resume, and ignore a late pointer up",()=>{
 const rect={left:200,top:100,width:64,height:64},ended=[],hover=[],moves=[];
 const gesture=createTraceGesture({onStart:()=>true,onMove:(x,y)=>moves.push([x,y]),
   overCancel:(x,y)=>insideTraceCancel(rect,x,y),onChange:s=>hover.push(s.cancel),onFinish:c=>ended.push(c)});
 assert(!insideTraceCancel(rect,201,101));assert(!insideTraceCancel({...rect,width:0},232,132));
 gesture.begin("pointer",5,320,225);
 gesture.move(5,320,101);assert.deepEqual(moves,[[0,-124]]);
 gesture.move(5,232,132);assert(hover.at(-1));assert(gesture.active);
 gesture.move(5,320,100);assert(!hover.at(-1));gesture.finish("pointer",5);
 gesture.begin("pointer",7,320,225);
 assert(!gesture.move(8,232,132));gesture.move(7,232,132);gesture.finish("pointer",7);
 gesture.begin("pointer",9,320,225);assert(gesture.cancel());
 assert(!gesture.finish("pointer",9));assert.deepEqual(ended,[false,true,true]);
});

test("Trace cannot capture a hold while a vault or wall break owns hunter movement",()=>{
 const hunter={active:true,hearts:4,perk:"trace",type:"warden"};
 assert.ok(canUseHunterPerk(hunter));
 for(const action of ["vault","breakWall"]){
  assert.equal(canUseHunterPerk({...hunter,[action]:{id:1}}),false);
 }
});
