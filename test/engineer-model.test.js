import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeHuman,poseHuman,firstPersonQuestArms} from "../src/human-models.js";
import {animate,tickAnimation,visualHuman} from "../src/actor-motion.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
const blend=(root,state)=>{for(let i=0;i<16;i++)poseHuman(root,state,.035,i*.035);root.updateMatrixWorld(true);};
const meshes=root=>{const list=[];root.traverse(o=>{if(o.isMesh)list.push(o);});return list;};
test("engineer is a distinct rig with a grounded articulated full body and a wrist-mounted reader",()=>{
 const root=makeHuman(mats,"engineer"),r=root.userData.rig,other=makeHuman(mats,"electrician");
 assert.equal(root.name,"engineer");assert.equal(r.engineerReader.parent,r.limbs[1].wrist);
 assert.notEqual(r.p.shirt,other.userData.rig.p.shirt);assert.notEqual(r.p.lower,other.userData.rig.p.lower);
 const model=meshes(root),buffers=model.map(o=>o.geometry);
 const tris=buffers.reduce((n,g)=>n+g.index.count/3,0);
 assert(model.length<=26&&tris<32000,{draws:model.length,triangles:tris});
 for(const g of buffers)for(const a of ["position","normal","tint"])assert(g.attributes[a].array.every(Number.isFinite));
 for(const state of [{moving:0},{moving:2},{moving:4,running:true},{moving:1,crouch:true},{moving:.3,downed:true},{action:"panel",actionProgress:.5},{action:"caught",actionProgress:.5,hurt:.7}]){
  blend(root,state);const b=new T.Box3().setFromObject(root,true);assert(b.min.y>-.14&&b.max.y<2.1,JSON.stringify({state,bounds:b}));
  assert.equal(root.position.length(),0);assert.deepEqual(meshes(root).map(o=>o.geometry),buffers);
  assert.equal(r.engineerReader.parent,r.limbs[1].wrist);
  assert.equal(r.engineerLinkGlow.visible,false);
 }
});
test("host taskLink animation raises engineer wrist reader, presses it and restores the body",()=>{
 const root=makeHuman(mats,"engineer"),r=root.userData.rig;
 const actor={job:"engineer",motion:0,taskLinkShock:0};
 const before=JSON.stringify(actor);animate(actor,"taskLink");assert.equal(actor.animation.duration,.85);
 tickAnimation(actor,.425);const state=visualHuman(actor);assert.equal(state.action,"taskLink");assert.equal(state.actionProgress,.5);
 poseHuman(root,state,0,.5);root.updateMatrixWorld(true);assert(r.engineerLinkGlow.visible);
 const surface=r.engineerReader.localToWorld(new T.Vector3(0,0,-.019));
 const press=new T.Box3().setFromObject(r.limbs[0].fingers,true);
 assert(press.distanceToPoint(surface)<.025,"pressing hand approaches the reader surface");
 firstPersonQuestArms(root,true);assert(r.engineerReader.children.some(o=>o.isMesh&&o.visible));
 assert(r.head.children.filter(o=>o.isMesh).every(o=>!o.visible));
 firstPersonQuestArms(root,false);assert(r.head.children.some(o=>o.isMesh&&o.visible));
 tickAnimation(actor,.425);assert.equal(actor.animation,null);blend(root,visualHuman(actor));assert(!r.engineerLinkGlow.visible);
 assert.deepEqual(JSON.parse(before),{job:actor.job,motion:actor.motion,taskLinkShock:actor.taskLinkShock});
});
test("shock cue animates any survivor without translating the actor and yields to downed/quest state",()=>{
 for(const job of ["engineer","runner","blind"]){
  const root=makeHuman(mats,job),r=root.userData.rig,actor={job,motion:1.2,taskLinkShock:5};
  const unchanged=JSON.stringify(actor);
  const normal=visualHuman({...actor,taskLinkShock:0});
  blend(root,normal);const before=r.spine.quaternion.clone();
  blend(root,visualHuman(actor));assert(before.angleTo(r.spine.quaternion)>.02);
  assert.equal(root.position.length(),0);assert.equal(JSON.stringify(actor),unchanged);
  blend(root,{...visualHuman(actor),downed:true});const down=r.spine.quaternion.clone();
  poseHuman(root,{...visualHuman(actor),downed:true},0,.56);assert(r.motion.taskLinkShock===0);
  assert(Number.isFinite(down.x));
  poseHuman(root,{...visualHuman(actor),hidden:true},0,.6);assert(r.motion.taskLinkShock===0);
  poseHuman(root,normal,0,.7);assert(r.motion.taskLinkShock===0);
 }
});
