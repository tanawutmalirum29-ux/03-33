import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeHuman,poseHuman,firstPersonQuestArms} from "../src/human-models.js";
import {exitChoreography,exitActorPresentation,sampleExitMotion} from "../src/exit-motion.js";
import {questPresentation,hospitalAircraftPose,hospitalFlarePose,parkingShutter} from "../src/quest-motion.js";
import {sites} from "../src/dorm-plan.js";
import {hospitalPlans,F1,B,ROOF,pad} from "../src/hospital-plan.js";
const cases=[["front",false,sites["ประตูหน้า"]],["rear",false,sites["รั้วหลัง"]],["fire",false,sites["หนีไฟ"]],
 [0,true,{...hospitalPlans[F1].props.find(p=>p.route===0),floor:F1}],[1,true,{...hospitalPlans[F1].props.find(p=>p.route===1),floor:F1}],
 [2,true,{...hospitalPlans[B].props.find(p=>p.route===2),floor:B}],[3,true,pad]];
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()},v=()=>new T.Vector3();
test("all seven staged work rigs have distinct choreography, held tools, finite joint transforms and fixed bone lengths",()=>{
 const root=makeHuman(mats,"runner"),rig=root.userData.rig;
 const signatures=new Set();
 for(const [id,hospital,site] of cases){
  const p={x:site.x,z:site.z-.55,floor:site.floor,yaw:0,job:"runner"};
  const g=hospital?{hospital:{}}:{dorm:{}};
  let moves=[];
  for(const elapsed of [1,6.2,12.49,12.51,18.5,24.99,25.01,31.2,37.49,37.51,44.1,49.99]){
   p.exitPose={id,elapsed,total:50,point:{x:p.x,z:p.z,floor:p.floor}};
   const q=questPresentation(g,p);assert(q&&q.type==="exit-opening");
   const s=sampleExitMotion(q);moves.push([s.prop,s.L.y,s.R.y,s.L.x,s.R.x,s.bend].join(","));
   poseHuman(root,{questPose:q},.016,elapsed);root.updateMatrixWorld(true);
   for(const l of rig.limbs){
    assert(Math.abs(l.upper.getWorldPosition(v()).distanceTo(l.elbow.getWorldPosition(v()))-rig.p.upperArm)<1e-6);
    assert(Math.abs(l.elbow.getWorldPosition(v()).distanceTo(l.wrist.getWorldPosition(v()))-rig.p.foreArm)<1e-6);
    assert(l.wrist.getWorldPosition(v()).toArray().every(Number.isFinite));
   }
   if(s.prop){assert(rig.questProps.get(s.prop)?.visible);firstPersonQuestArms(root,true);assert(rig.questProps.get(s.prop).visible);firstPersonQuestArms(root,false);}
  }
  signatures.add(moves.join("|"));assert.equal(exitActorPresentation(g,{...p,downed:true}),null);
 }
 assert.equal(signatures.size,7);
 poseHuman(root,{},.016,51);for(const p of rig.questProps.values())assert(!p.visible);
});
test("gate geometry uses saved progress, does not rewind on interrupt, and parking shutter has exact stage fractions",()=>{
 for(const [id,hospital] of cases){
  const g=hospital?{hospital:{},exitOpenings:{}}:{dorm:{},exitOpenings:{}};
  let prev=0;
  for(let seconds=0;seconds<=50;seconds+=2.5){
   g.exitOpenings[id]={elapsed:seconds,open:seconds===50,owner:0};const active=exitChoreography(g,id);
   g.exitOpenings[id].owner=null;const paused=exitChoreography(g,id);
   assert.deepEqual(active,paused);assert(paused.leaf>=prev);prev=paused.leaf;
  }
  assert.equal(prev,1);
 }
 for(const [seconds,lift] of [[0,0],[12.5,0],[25,.30],[37.5,.60],[50,1]])assert.equal(parkingShutter({exitOpenings:{2:{elapsed:seconds,open:seconds===50}}},15,2),lift);
});
test("helicopter approaches only final quarter, remains at saved progress and parks after open",()=>{
 const h={liftClock:100,exitOpenings:{3:{elapsed:35,owner:0}}};
 assert.equal(hospitalAircraftPose(h),null);assert.equal(hospitalFlarePose(h),null);
 h.exitOpenings[3].elapsed=37.5;assert(hospitalAircraftPose(h).y>10);assert(hospitalFlarePose(h));
 h.exitOpenings[3].elapsed=44;const a=hospitalAircraftPose(h);h.exitOpenings[3].owner=null;h.liftClock+=12;assert.deepEqual(hospitalAircraftPose(h),a);
 h.exitOpenings[3].elapsed=50;h.exitOpenings[3].open=true;assert.equal(hospitalAircraftPose(h).door,1);assert.equal(hospitalAircraftPose(h).y,0);
});
