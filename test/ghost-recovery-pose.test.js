import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { makeGhostModel, poseGhost } from "../src/ghost-models.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
test("Warden and Blackout wipes follow the actual prop or claw, keep the rig joined, never alter the collision root",()=>{
 for(const type of ["warden","blackout"]){
  const root=makeGhostModel(mats,type),r=root.userData.rig,geos=[];
  root.traverse(o=>{if(o.isMesh)geos.push(o.geometry);});
  const parent=(r.keys||r.syringe||r.arms[0].fingers).parent;
  const upper=r.arms[1].elbow.position.length(),lower=r.arms[1].wrist.position.length();
  const fixed=root.position.toArray(),p=new T.Vector3();
  let worst=0;
  for(let j=0;j<=100;j++){
   const u=j/100;poseGhost(root,{type,active:true,delay:3.5*(1-u),attack:{phase:"recovery",remaining:3.5*(1-u),duration:3.5,outcome:"hit"}},.035,u*3.5);
   root.updateMatrixWorld(true);
   const bounds=new T.Box3().setFromObject(root,true);
   assert(bounds.min.y>-.008&&bounds.max.y<2.65);
   assert.deepEqual(root.position.toArray(),fixed);
   assert.equal(r.arms[1].elbow.position.length(),upper);assert.equal(r.arms[1].wrist.position.length(),lower);
   assert.equal((r.keys||r.syringe||r.arms[0].fingers).parent,parent);
   if(u>.23&&u<.75){
    assert(r.recoveryIK);const contact=r.spine.localToWorld(r.recoveryIK.contact.clone());
    let d=Infinity;r.arms[1].fingers.traverse(o=>{if(o.isMesh){const attr=o.geometry.attributes.position;for(let i=0;i<attr.count;i++){p.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);d=Math.min(d,p.distanceTo(contact));}}});
    worst=Math.max(worst,d);assert(d<.022,type+" hand should reach the actual prop surface");
   }
  }
  assert(worst>.001);const after=[];root.traverse(o=>{if(o.isMesh)after.push(o.geometry);});assert.deepEqual(after,geos);
 }
});
test("miss has distinct recoil and searching glance, interrupted/stunned attacks do not wipe",()=>{
 for(const type of ["warden","doll","blackout"]){
  const a=makeGhostModel(mats,type),b=makeGhostModel(mats,type);
  const miss={type,active:true,attack:{phase:"recovery",remaining:.9,duration:1.6,outcome:"miss"}};
  poseGhost(a,miss,1/60,.7);poseGhost(b,{type,active:true},1/60,.7);
  assert(Math.abs(a.userData.rig.head.rotation.y-b.userData.rig.head.rotation.y)>.1);
  assert(!a.userData.rig.recoveryIK,"miss never applies wipe targeting");
  const c=makeGhostModel(mats,type);
  poseGhost(c,{...miss,stun:1,attack:{...miss.attack,outcome:"hit"}},1/60,.7);
  assert(!c.userData.rig.recoveryIK,"a stun interrupts the wipe animation");
  if(type==="doll")assert.equal(c.userData.rig.arms[0].link.position.length(),0);
 }
});
