import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { makeHuman,poseHuman,firstPersonQuestArms } from "../src/human-models.js";
import { visualHuman } from "../src/actor-motion.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};

test("psychologist is an original articulated, mobile-budget cream knit / brown trouser survivor",()=>{
 const root=makeHuman(mats,"psychologist"),r=root.userData.rig;
 assert.equal(r.job,"psychologist");assert.equal(root.name,"psychologist");
 assert.equal(r.p.shirt,0xc8bda6);assert.equal(r.p.lower,0x855535);
 assert.equal(r.p.hair,0x2d241f);assert.equal(r.p.stature,1.68);
 assert.equal(r.limbs.length,2);assert.equal(r.hair.parent,r.head);
 assert.equal(root.children.at(-1),r.lamp);
 const parts=[];let triangles=0,vertices=0;
 root.traverse(o=>{if(!o.isMesh)return;parts.push(o.geometry);triangles+=o.geometry.index.count/3;vertices+=o.geometry.attributes.position.count;
   for(const attr of ["position","normal","tint"])assert(o.geometry.attributes[attr].array.every(Number.isFinite));
 });
 assert(parts.length<=24&&triangles<30000&&vertices<20000);
 const bounds=new T.Box3().setFromObject(root,true);assert(bounds.max.y>1.6&&bounds.max.y<1.85);
 for(const state of [{moving:2.5},{moving:4,running:true},{moving:0,action:"panel",actionProgress:.5},{moving:0,skill:true},{moving:0,downed:true}]){
  for(let i=0;i<20;i++)poseHuman(root,state,.04,i*.04);
  root.updateMatrixWorld(true);assert(Number.isFinite(r.spine.rotation.x));assert(root.position.length()===0);
 }
 const after=[];root.traverse(o=>{if(o.isMesh)after.push(o.geometry)});assert.deepEqual(after,parts);
});
test("host cast power gives a distinct reassurance gesture, then restores relaxed arms; first person hides only body",()=>{
 const root=makeHuman(mats,"psychologist"),r=root.userData.rig;
 for(let i=0;i<20;i++)poseHuman(root,{},.04,i*.04);
 const before=r.limbs.map(l=>l.elbow.rotation.x);
 const hostCue=visualHuman({job:"psychologist",power:4.1,animation:{kind:"skill",remaining:.3,duration:.75}});
 for(let i=0;i<20;i++)poseHuman(root,hostCue,.04,i*.04);
 assert(r.limbs.some((l,i)=>Math.abs(l.elbow.rotation.x-before[i])>.45));
 assert(r.motion.therapy>.9);
 firstPersonQuestArms(root,true);assert(!r.head.children.find(o=>o.isMesh).visible);
 assert(r.limbs.every(l=>l.upper.children.find(o=>o.isMesh).visible));
 firstPersonQuestArms(root,false);assert(r.head.children.find(o=>o.isMesh).visible);
 for(let i=0;i<20;i++)poseHuman(root,visualHuman({job:"psychologist",therapyRemaining:4.1}),.04,i*.04);
 assert(r.motion.therapy<.01,"a recipient of therapy does not show caster pose");
 assert(r.limbs.every((l,i)=>Math.abs(l.elbow.rotation.x-before[i])<.15));
});
