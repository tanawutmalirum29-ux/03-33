import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeHuman,poseHuman,firstPersonQuestArms} from "../src/human-models.js";
import {sampleQuestMotion,questPresentation,questAudioBand,questAudioCue} from "../src/quest-motion.js";
import {hospitalPlans,F1} from "../src/hospital-plan.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
const kinds=["fuse","wires","bell","cctv","documents","safe","generator","radio","valve","computer","move","mechanism","flare","pickup"];
const v=()=>new T.Vector3();
test("every quest choreography preserves the real arm and leg lengths, finite transforms and natural elbow bend",()=>{
 for(const job of ["runner","medic","blind","guard"]){
  const obj=makeHuman(mats,job),r=obj.userData.rig;
  for(const type of kinds){
   for(const progress of [.15,.28,.5,.79,.99]){
    const q={type,progress,phase:"working",contact:{x:0,y:1.15,z:.48},near:true};
    poseHuman(obj,{moving:0,questPose:q},1/60,progress*10);
    obj.updateMatrixWorld(true);
    for(const l of r.limbs){
      assert(Math.abs(l.shoulder.getWorldPosition(v()).distanceTo(l.elbow.getWorldPosition(v()))-r.p.upperArm)<1e-6);
      assert(Math.abs(l.elbow.getWorldPosition(v()).distanceTo(l.wrist.getWorldPosition(v()))-r.p.foreArm)<1e-6);
      assert(l.wrist.getWorldPosition(v()).toArray().every(Number.isFinite),type);
      const a=l.shoulder.getWorldPosition(v()).sub(l.elbow.getWorldPosition(v())).normalize();
      const b=l.wrist.getWorldPosition(v()).sub(l.elbow.getWorldPosition(v())).normalize();
      assert(a.dot(b)<.70,"arm never doubles onto the upper segment");
    }
    const bounds=new T.Box3().setFromObject(obj,true);
    assert(bounds.min.y>-.09&&bounds.max.y<2.1,`${job} ${type} ${progress} ${bounds.min.y} ${bounds.max.y}`);
   }
  }
 }
});
test("contact resolver uses the real reception front edge and rejects private/invalid state",()=>{
 const plan=hospitalPlans[F1],room=plan.rooms.find(r=>r.style==="lobby");
 const p={x:room.station.x,z:room.station.z+.55,yaw:0,floor:F1,questPose:{type:"documents",phase:"working",progress:.45,...room.station}};
 const work=questPresentation({hospital:{}},p);
 assert(work&&work.near);assert(Math.abs(work.contact.z-.305)<.15);assert(work.contact.y>1);
 assert.equal(questPresentation({hospital:{}},{...p,hidden:true}),null);
 assert.equal(questPresentation({hospital:{}},{...p,questPose:{...p.questPose,floor:F1+1}}),null);
 assert.equal(questPresentation({hospital:{}},{...p,questPose:{...p.questPose,type:"invented"}}),null);
});
test("first person exposes only articulated arms and held prop, then restores the same avatar; repeated work reuses geometry",()=>{
 const model=makeHuman(mats,"runner"),r=model.userData.rig;
 const task={type:"fuse",progress:.45,contact:{x:0,y:1.25,z:.44},phase:"working",near:true};
 poseHuman(model,{questPose:task},1/60,0);
 const prop=r.questProps.get("fuse");assert(prop?.visible);
 const children=prop.children.slice(),body=r.pelvis.children.find(o=>o.isMesh);assert(body.visible);
 firstPersonQuestArms(model,true);assert(!body.visible);assert(prop.visible);
 for(let i=0;i<20;i++)poseHuman(model,{questPose:task},1/60,i/60);
 assert.equal(r.questProps.get("fuse"),prop);assert.deepEqual(prop.children,children);
 firstPersonQuestArms(model,false);poseHuman(model,{},1/60,1);
 assert(body.visible);assert(!prop.visible);
});
test("quest audio cues follow host progress and do not repeat on unchanged snapshots",()=>{
 for(const type of kinds){
  const start=questAudioBand({type,phase:"working",progress:0,stage:0}),later=questAudioBand({type,phase:"working",progress:.35,stage:0});
  assert.equal(questAudioCue(null,start),null);
  assert(questAudioCue(start,later));assert.equal(questAudioCue(later,later),null);
  assert(questAudioCue(later,questAudioBand({type,phase:"working",progress:.4,stage:1})));
 }
});
test("hospital checkpoint motion drives distinct stage-specific presentations and leaves dorm unchanged",async()=>{
 const {hospitalWorkPhase}=await import("../src/quest-motion.js");
 const q={type:"fuse",motion:"drawer",hospital:true,progress:.075,stage:0,steps:6,phase:"working",contact:{x:0,y:1.49,z:.49},near:true};
 assert.equal(hospitalWorkPhase(q).motion,"drawer");
 assert.equal(sampleQuestMotion(q).prop,null);
 assert.equal(sampleQuestMotion({...q,hospital:false}).prop,"fuse");
 assert.equal(sampleQuestMotion({...q,motion:"fuse-slot",progress:.48,stage:2}).prop,"fuse");
 assert.equal(hospitalWorkPhase({...q,motion:"answer:123"}),null);
});
test("landing boarding pose is restricted to a real roof actor and reaches the cabin step without mutating actor",async()=>{
 const {hospitalBoardingPose,helicopterLanding}=await import("../src/quest-motion.js");
 const {pad,ROOF}=await import("../src/hospital-plan.js");
 const actor={x:pad.x,z:pad.z,floor:ROOF,job:"runner"},original={...actor};
 const start=hospitalBoardingPose(actor,0),step=hospitalBoardingPose(actor,.55),finish=hospitalBoardingPose(actor,.88);
 assert.equal(start.x,actor.x);assert.equal(start.y,0);
 assert.ok(Math.abs(step.x-(helicopterLanding.x+1.48))<1e-8);assert.ok(step.y>.30&&step.y<.36);
 assert.ok(Math.abs(finish.x-(helicopterLanding.x+.37))<1e-8);assert.ok(finish.y>.65&&finish.y<.69);
 assert.equal(hospitalBoardingPose(actor,1).visible,false);
 assert.equal(hospitalBoardingPose({...actor,floor:F1},.5),null);
 assert.deepEqual(actor,original);
});
test("trolley reach follows the actual parked and unparked physical handle without visual teleport",async()=>{
 const {hospitalPlans,F1,devicePose}=await import("../src/hospital-plan.js");
 const cart=hospitalPlans[F1].devices.find(q=>q.kind==="push"&&q.x<0),x=cart.x+cart.dir*1.125,z=.66;
 for(const moved of [false,true]){
  const h={closed:{[cart.id]:moved}},p={x,z,floor:F1,questPose:{type:"move",phase:"working",motion:"direction",progress:.55,stage:2,steps:5,x,z,floor:F1}};
  const visual=questPresentation({hospital:h},p);
  assert.equal(visual.near,true);assert.ok(visual.contact.z>.25&&visual.contact.z<.70);
  assert.equal(visual.contact.y,1.04);
  assert.equal(p.x,x);assert.equal(p.z,z);
 }
});
test("hospital screwdriver shaft aims at trim screw, uses wrist pivot and returns to ordinary grip",()=>{
 const obj=makeHuman(mats,"runner"),r=obj.userData.rig;
 const task={...{type:"generator",hospital:true,motion:"pressure",progress:.4,stage:2,steps:7,phase:"working"},contact:{x:0,y:1.30,z:.485},near:true};
 poseHuman(obj,{questPose:task},.016,1);obj.updateMatrixWorld(true);
 const prop=r.questProps.get("tool");assert.ok(prop?.visible);
 const aim=sampleQuestMotion(task).toolAim,world=obj.localToWorld(new T.Vector3(aim.x,aim.y,aim.z));
 const direction=new T.Vector3(1,0,0).applyQuaternion(prop.getWorldQuaternion(new T.Quaternion()));
 const desired=world.sub(prop.getWorldPosition(v())).normalize();
 assert.ok(direction.dot(desired)>.999);
 poseHuman(obj,{questPose:{...task,hospital:false}},.016,1.1);
 assert.ok(prop.quaternion.angleTo(new T.Quaternion())<1e-7);
});
