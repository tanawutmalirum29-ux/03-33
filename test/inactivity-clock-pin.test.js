import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {createQuestCompletionMarkers} from "../src/quest-completion-visual.js";
import {createInactivityClock} from "../src/inactivity-clock.js";
test("the through-wall locator stays below the unobscured overhead clock even at long range",()=>{
 const scene=new T.Scene(),clock=createInactivityClock(scene),pin=createQuestCompletionMarkers(scene);
 const camera=new T.PerspectiveCamera();camera.position.set(0,8,45);
 const viewer={floor:11,type:"warden",active:true,hearts:4};
 const g={hospital:{},inactivityMarks:[{seq:1,x:0,z:0,floor:11,ttl:3,inactive:true}]};
 clock.update(g,viewer,1,true,camera);pin.update(g,viewer,camera);
 const mark=scene.children.find(q=>q.name==="questCompletionPin"&&q.visible);
 const face=clock.groups[0].root;assert(mark&&face.visible);
 assert(face.position.y-mark.position.y>1.1);
 assert(mark.scale.x<=1.35);
 assert(face.children[0].children[0].material.depthTest);
 assert.equal(mark.children[0].material.depthTest,false);
});

test("failed task and inactivity pins have distinct silhouettes even without color; pool reuse and expiry preserve audience",()=>{
 const scene=new T.Scene(),pin=createQuestCompletionMarkers(scene);
 const camera=new T.PerspectiveCamera();camera.position.set(0,8,20);
 const viewer={floor:11,type:"warden",active:true,hearts:4};
 const g={hospital:{},inactivityMarks:[{seq:1,x:0,z:0,floor:11,ttl:3,inactive:true}],questFailures:[{seq:2,x:2,z:0,floor:11,ttl:3}],questCompletionNotices:[{seq:3,x:4,z:0,floor:11,ttl:3}]};
 const at=x=>scene.children.find(q=>q.name==="questCompletionPin"&&q.visible&&q.position.x===x);
 pin.update(g,viewer,camera);
 const active=at(0),failed=at(2),completed=at(4);assert(active&&failed&&completed);
 assert.deepEqual(active.children.map(q=>q.visible),[false,false,false,false,false,true,true,true]);
 assert.deepEqual(failed.children.map(q=>q.visible),[true,false,false,true,true,false,false,false]);
 assert.deepEqual(completed.children.map(q=>q.visible),[true,true,true,false,false,false,false,false]);
 assert.equal(active.children[5].geometry.parameters.thetaSegments,4);
 assert.equal(failed.children[0].geometry.parameters.thetaSegments,20);
 assert(active.children.filter(q=>q.visible).every(q=>!q.material.depthTest&&!q.material.depthWrite));
 g.inactivityMarks[0].ttl=0;pin.update(g,viewer,camera);
 assert.equal(at(0),undefined);assert(at(2));assert(at(4));
 assert.deepEqual(at(2).children.map(q=>q.visible),[true,false,false,true,true,false,false,false]);
 pin.update(g,{...viewer,floor:12},camera);assert(!at(2)&&!at(4));
});
