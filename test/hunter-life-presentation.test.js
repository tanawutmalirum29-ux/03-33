import test from "node:test";
import assert from "node:assert/strict";
import { hunterLife, hunterRespawning, smoothRoundActor } from "../src/hunter-life-presentation.js";
test("hunter health renders four hearts including half-heart damage",()=>{
 assert.deepEqual(hunterLife({hearts:4}).fill,[1,1,1,1]);
 assert.deepEqual(hunterLife({hearts:3.5}).fill,[1,1,1,.5]);
 assert.deepEqual(hunterLife({hearts:.5}).fill,[.5,0,0,0]);
 assert.equal(hunterLife({hearts:0,respawnRemaining:9.1}).seconds,10);
 assert.equal(hunterRespawning({hearts:4,active:false,wakeRemaining:5}),false);
 assert.equal(hunterRespawning({hearts:0,respawnRemaining:.05}),true);
});
test("respawn serial changes snap even within smoothing threshold and preserve ordinary actor interpolation",()=>{
 const a={x:0,z:0,floor:3,hearts:4,respawnSeq:0},b={...a,x:.8};
 assert.equal(smoothRoundActor(a,b,.5).x,.4);
 const respawn={...b,respawnSeq:1};
 assert.equal(smoothRoundActor(a,respawn,.5).x,.8);
 assert.equal(smoothRoundActor({...a,hearts:0},b,.5).x,.8);
 assert.equal(smoothRoundActor(a,{...b,hearts:0},.5).x,.8);
 assert.equal(smoothRoundActor(a,{...b,floor:2},.5).x,.8);
});
