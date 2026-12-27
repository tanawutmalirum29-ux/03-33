import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {BASE_SPEED} from "../src/hunt-tuning.js";
test("shadow has its own budgeted rig, gait, ground form, strike, stun, fall and recovery",()=>{
 const m={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
 const root=makeGhostModel(m,"shadow"),r=root.userData.rig;
 assert.equal(root.name,"shadow");assert.equal(r.type,"shadow");assert.equal(r.arms.length,2);assert.equal(r.legs.length,2);assert.equal(r.tails.length,6);
 const geometry=[];let tris=0;root.traverse(o=>{if(o.isMesh){geometry.push(o.geometry);tris+=o.geometry.index.count/3;assert(o.geometry.attributes.position.array.every(Number.isFinite));}});
 assert(tris<40000);const base={active:true,hearts:4,respawnSeq:0};
 poseGhost(root,base,.1,0);const gait=r.legs[0].hip.rotation.x;
 poseGhost(root,{...base,moving:4},.1,.1);assert.notEqual(r.legs[0].hip.rotation.x,gait);
 for(let i=0;i<10;i++)poseGhost(root,{...base,shadowActive:true},.025,.2+i*.025);assert(r.shadow.visible&&!r.motion.visible);
 const z=r.shadow.scale.z;poseGhost(root,{...base,shadowActive:true,shadowRush:{}},.1,.5);assert(r.shadow.scale.z>z);
 for(let i=0;i<12;i++)poseGhost(root,{...base,shadowReform:Math.max(0,.25-i*.025)},.025,.6+i*.025);assert(r.motion.visible);
 poseGhost(root,{...base,attack:{phase:"windup",remaining:.01}},.1,1);assert(r.arms[1].shoulder.rotation.x<-1);
 poseGhost(root,{...base,stun:1},.1,1.1);assert(r.spine.rotation.x>.4);
 poseGhost(root,{...base,hearts:0,respawnRemaining:9.5},.1,1.2);assert(r.motion.rotation.x>1);
 poseGhost(root,{...base,respawnSeq:1},.1,1.3);assert(r.revive<1);
 const after=[];root.traverse(o=>{if(o.isMesh)after.push(o.geometry);});assert.deepEqual(after,geometry);
});

function crawler(){
 const root=makeGhostModel({plain:new T.MeshBasicMaterial()},"shadow");
 return {root,r:root.userData.rig};
}

test("the same head follows the dive, wall rush and timed reform without moving the collision root",()=>{
 const {root,r}=crawler(),{head}=r;
 const standing=head.position.clone(),face=r.face.tint.array.slice();
 assert(standing.y>1.65&&standing.y<1.85);
 poseGhost(root,{shadowReform:.25,shadowReason:"no-near-wall"},.025,0);
 assert(!r.shadow.visible);
 for(let i=0;i<6;i++){
  poseGhost(root,{shadowActive:true,shadowRush:{entry:true,remaining:.15-i*.025}},.025,i*.025);
  assert.equal(head.parent,root);
  assert.equal(head.scale.y,1);
  if(i===2)assert(r.shadow.visible&&r.motion.visible&&head.position.y<standing.y);
 }
 const rush=head.position.clone();
 poseGhost(root,{shadowActive:true},0,.2);
 assert(!r.motion.visible&&r.shadow.visible);
 assert(head.position.y>.8&&head.position.y<.92&&rush.z>head.position.z);
 assert.notDeepEqual(r.face.tint.array,face);
 const floor=new T.Box3().setFromObject(r.cloak,true).min.y;
 assert(floor>=0&&floor<.01);
 poseGhost(root,{shadowReform:.125},.025,.3);
 assert(r.motion.visible&&r.shadow.visible);
 poseGhost(root,{attack:{phase:"windup",remaining:.3}},.025,.425);
 assert(!r.shadow.visible&&r.motion.visible);
 assert.deepEqual(r.face.tint.array,face);
 assert.deepEqual(root.position.toArray(),[0,0,0]);
});

test("a late hit continues the slash and the wiping hand cleans the stained fingers",()=>{
 const {root,r}=crawler(),[free,hit]=r.arms;
 const {tint,base}=r.blood;
 const pose=attack=>poseGhost(root,{attack},0,.4);
 const wrist=arm=>arm.wrist.getWorldPosition(new T.Vector3());
 const contact={phase:"recovery",outcome:"hit",duration:2.8,remaining:2.8,strikeElapsed:.09};
 pose({phase:"strike",remaining:.06});
 const before=wrist(hit);
 pose(contact);
 assert(before.distanceTo(wrist(hit))<1e-6);
 const stain=()=>tint.array.reduce((sum,v,i)=>sum+Math.abs(v-base[i]),0);
 const full=stain();
 assert(full>0);
 pose({...contact,remaining:1.68});
 const start=wrist(free);
 pose({...contact,remaining:1.32});
 assert(stain()>0&&stain()<full);
 pose({...contact,remaining:.9});
 assert(wrist(free).x<start.x-.095);
 assert.equal(stain(),0);
 const miss={phase:"recovery",duration:1.44,remaining:1.06,outcome:"miss"};
 pose(miss);
 assert(r.spine.rotation.x>.5&&stain()===0);
 pose({...miss,outcome:"blocked",strikeElapsed:.15});
 assert(r.spine.rotation.x<0&&stain()===0);
});

test("walking keeps a tall posture, narrow foot placement and a small relaxed arm swing",()=>{
 const {root,r}=crawler();
 const state={moving:BASE_SPEED,motionZ:BASE_SPEED};
 const swing=new T.Box3();
 poseGhost(root,state,0,0);
 for(let i=1;i<=60;i++){
  poseGhost(root,state,1/60,i/60);
  const [left,right]=r.legs.map(l=>l.foot.getWorldPosition(new T.Vector3()));
  const width=right.x-left.x;
  assert(width>.13&&width<.17);
  assert(r.pelvis.position.y>.9&&Math.abs(r.spine.rotation.x)<.05);
  for(const arm of r.arms){
   const wrist=arm.wrist.getWorldPosition(new T.Vector3());
   assert(Math.abs(wrist.x)<.30);
   if(arm.side<0)swing.expandByPoint(wrist);
  }
 }
 assert(swing.min.z<-.08&&swing.max.z>.08);
 assert(swing.max.z-swing.min.z<.32);
});

test("side steps keep boots apart and frozen poses hold the cloth and gait",()=>{
 const {root,r}=crawler();
 const step={moving:5.8,motionX:5.8,motionZ:0};
 poseGhost(root,step,0,0);
 for(let i=0;i<25;i++){
  poseGhost(root,step,.02,i*.02);
  const [left,right]=r.legs.map(l=>l.foot.getWorldPosition(new T.Vector3()));
  assert(right.x-left.x>.13);
 }
 const phase=r.phase,hem=r.cloth[0].attr.array.slice();
 poseGhost(root,{frozen:true},.1,1);
 assert.equal(r.phase,phase);
 assert.deepEqual(r.cloth[0].attr.array,hem);
});
