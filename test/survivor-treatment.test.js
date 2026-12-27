import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeHuman,poseHuman,firstPersonQuestArms} from "../src/human-models.js";
import {treatmentPair} from "../src/survivors/first-aid-motion.js";
import {FIRST_AID} from "../src/first-aid.js";
import {sampleStep} from "../src/survivors/gait.js";
import {visualHuman} from "../src/actor-motion.js";

const jobs=["novice","journalist","psychologist","runner","blind","guard","electrician","medic","engineer"];
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
const point=(node,x=0,y=0,z=0)=>node.localToWorld(new T.Vector3(x,y,z));
const close=(a,b,epsilon=1e-6)=>assert(Math.abs(a-b)<epsilon,a+" vs "+b);
function checkBones(r){
  for(const l of r.limbs){
    for(const [a,b,length] of [[l.thigh,l.knee,r.p.thigh],[l.knee,l.ankle,r.p.shin],
      [l.upper,l.elbow,r.p.upperArm],[l.elbow,l.wrist,r.p.foreArm]])close(point(a).distanceTo(point(b)),length);
    assert(l.elbow.rotation.x<0&&l.elbow.rotation.x>=-2.381);
  }
}

test("both treatment hands meet participating wrist rigs at overlapping, ordinary and maximum range",()=>{
  const medic=makeHuman(mats,"medic"),m=medic.userData.rig,kit=m.firstAidGear;
  for(const job of jobs){
    const patient=makeHuman(mats,job),r=patient.userData.rig;
    for(const distance of [0,.7,FIRST_AID.reach]){
      const p={x:4,z:-7,firstAidPose:{role:"medic",target:"1",item:12}};
      const q={x:p.x+distance*.6,z:p.z+distance*.8,firstAidPose:{role:"patient",medic:"0",item:12}};
      for(const progress of [12,39,58]){
        for(const [model,actor,peer] of [[medic,p,q],[patient,q,p]]){
          actor.firstAidPose.progress=progress;
          const pair=treatmentPair(actor,peer);
          close(pair.distance,distance);
          model.position.set(actor.x,3.8,actor.z);
          model.rotation.y=pair.yaw;
          poseHuman(model,{...visualHuman(actor),aidDistance:pair.distance},0,progress);
          assert(model.position.equals(new T.Vector3(actor.x,3.8,actor.z)));
          close(model.rotation.y,pair.yaw);
          checkBones(model.userData.rig);
        }
        const arm=r.limbs[1],support=point(m.limbs[0].wrist,0,-.065,.015);
        const pad=point(kit.supplies,0,-.028);
        assert(support.distanceTo(point(arm.wrist))<.061,job+" supporting palm");
        const forearm=new T.Line3(point(arm.elbow),point(arm.wrist));
        assert(forearm.closestPointToPoint(pad,true,new T.Vector3()).distanceTo(pad)<.084,job+" dressing");
        assert.equal(!!r.dressing?.visible,progress>30);
        if(progress>30)assert.equal(r.dressing.parent,arm.elbow);
        if(r.cane)close(point(r.cane,0,-1.087).y,3.818);
        if(r.limbs[0].can)assert(!r.limbs[0].can.visible);
        if(r.firstAidGear)assert(!r.firstAidGear.root.parent);
        assert(new T.Box3().setFromObject(patient,true).min.y>3.775,job+" stays above floor");
      }
    }
    poseHuman(patient,{},0,0);
    if(r.limbs[0].can)assert(r.limbs[0].can.visible);
    assert(!r.dressing.visible);
  }
});

test("a timing hold stays still, a missed beat recoils and cancelling or going down clears equipment",()=>{
  const actor=makeHuman(mats,"medic"),r=actor.userData.rig,kit=r.firstAidGear;
  const pose={role:"self",progress:42,challenge:{elapsed:.1}};
  const play=(dt,time)=>poseHuman(actor,{firstAidPose:pose},dt,time);
  const start=r.pelvis.position.y;
  play(.05,0);
  assert(r.pelvis.position.y<start&&r.pelvis.position.y>start-.12);
  for(let i=0;i<25;i++)play(.025,i/40);
  const rest=point(kit.gauze),wrap=r.dressing;
  assert.equal(wrap.parent,r.limbs[0].elbow);
  assert(rest.distanceTo(point(wrap))<.11);
  pose.challenge.elapsed=1.6;play(.05,50);
  close(rest.distanceTo(point(kit.gauze)),0,.001);
  pose.challenge=null;pose.penalty=.75;play(.05,51);
  assert(point(kit.gauze).y>rest.y+.045);
  firstPersonQuestArms(actor,true);
  assert(!r.head.children.find(c=>c.isMesh).visible);
  assert(kit.root.children.find(c=>c.isMesh).visible);
  firstPersonQuestArms(actor,false);
  poseHuman(actor,{moving:2},.016,52);
  assert(!wrap.visible&&!kit.root.parent&&!kit.supplies.parent);
  assert(r.pelvis.position.y<start-.25,"rises gradually on cancel");
  for(let i=0;i<18;i++)poseHuman(actor,{},.03,53+i*.03);
  close(start,r.pelvis.position.y,.01);
  play(0,54);
  assert.equal(r.dressing,wrap);
  poseHuman(actor,{firstAidPose:pose,questPropsVisible:false},0,54);
  assert(!wrap.visible&&!kit.root.parent&&!kit.supplies.parent);
  poseHuman(actor,{firstAidPose:pose,downed:true},.02,55);
  assert(!r.motion.treatment&&!wrap.visible&&!kit.root.parent);
});

test("sidestep depth is continuous at both contacts and resting feet stay planted",()=>{
  for(const phase of [.53,1]){
    const step=t=>sampleStep(t,1.65,.53,0,0);
    close(step(phase-1e-6).swing,step(phase+1e-6).swing,.0001);
  }
  for(const job of jobs){
    const root=makeHuman(mats,job),r=root.userData.rig;
    poseHuman(root,{},0,.1);
    const feet=r.limbs.map(l=>point(l.ankle)),hand=point(r.limbs[1].wrist);
    poseHuman(root,{},0,1.4);
    for(const [i,l] of r.limbs.entries())close(feet[i].distanceTo(point(l.ankle)),0);
    assert(hand.distanceTo(point(r.limbs[1].wrist))>.001,job+" idle motion");
  }
});

test("prayer, camera and reassurance gestures keep contact and fit the mobile model budget",()=>{
  for(const job of jobs.slice(0,3)){
    const root=makeHuman(mats,job),r=root.userData.rig;
    let parts=0,vertices=0,triangles=0;
    root.traverse(node=>{
      if(!node.isMesh)return;
      const g=node.geometry;
      parts++;vertices+=g.attributes.position.count;triangles+=g.index.count/3;
      for(const attr of ["position","normal","tint"])assert(g.attributes[attr].array.every(Number.isFinite));
    });
    assert(parts<=24&&vertices<20000&&triangles<30000,job+" geometry budget");
    const [right,left]=r.limbs;
    for(const pitch of [-.5,0,.45]){
      poseHuman(root,{action:"skill",actionProgress:.5,skill:true,photoAiming:true,pitch},0,.5);
      checkBones(r);
      if(job==="novice")close(point(right.wrist).distanceTo(point(left.wrist)),.046);
      if(job==="journalist"){
        const camera=r.photoCamera;
        assert(point(camera,-.06,.05,0).distanceTo(point(right.wrist,0,-.108,.02))<.055);
        assert(point(camera,0,-.045,.055).distanceTo(point(left.wrist,0,-.082,.02))<.04);
      }
      if(job==="psychologist")assert(point(left.wrist).z>point(right.wrist).z+.15);
    }
  }
});
