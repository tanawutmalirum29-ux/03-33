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
