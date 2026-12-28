import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {animate, tickAnimation, visualHuman, lengths} from "../src/actor-motion.js";
import {makeHuman, poseHuman} from "../src/human-models.js";
import {newGame, step} from "../src/game.js";

const jobs=["runner","medic","blind","guard"];
const actions=["dormCable","dormTurn","dormArrange","dormScan"];
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
test("Dorm V2 host cues survive survivor rig replacement and move all four careers",()=>{
 const expected={dormCable:.74,dormTurn:.7,dormArrange:.63,dormScan:.61};
 for(const job of jobs){
  const root=makeHuman(mats,job);
  const r=root.userData.rig;
  const geometries=[];root.traverse(o=>{if(o.isMesh)geometries.push(o.geometry);});
  for(const action of actions){
   const p={job,motion:0,yaw:0,pitch:0};
   poseHuman(root,visualHuman(p),0,0);
   const idle=r.limbs.map(l=>[l.upper.rotation.x,l.elbow.rotation.x]);
   assert.equal(lengths[action],expected[action]);
   animate(p,action);tickAnimation(p,expected[action]*.45);
   const cue=visualHuman(p);
   assert.equal(cue.action,action);
   poseHuman(root,cue,0,0);
   // All jobs must show the right-side interaction; the blind left hand
   // retains its grounded cane, the runner left hand retains its can.
   const l=r.limbs[1];
   assert(l.upper.rotation.x<idle[1][0]-.35,job+" "+action+" reaches");
   assert(Number.isFinite(l.elbow.rotation.x)&&l.elbow.rotation.x<=0);
   if(action!=="dormScan"&&job!=="blind"){
    assert(r.limbs[0].upper.rotation.x<idle[0][0]-.25,job+" "+action+" bilateral");
   }
   root.updateMatrixWorld(true);
   const b=new T.Box3().setFromObject(root,true);
   assert(b.min.y>-.14&&b.max.y<2.2,job+" "+action+" floor/height");
   tickAnimation(p,expected[action]);assert.equal(p.animation,null);
   poseHuman(root,visualHuman(p),0,0);
   assert(Math.abs(r.limbs[1].upper.rotation.x-idle[1][0])<.02,job+" returns to idle");
  }
  const still=[];root.traverse(o=>{if(o.isMesh)still.push(o.geometry);});
  assert.deepEqual(still,geometries,"animations do not recreate geometry");
 }
});

test("host movement vectors are finite, match actual motion, and clear when input stops",()=>{
 for(const dormV2 of [false,true]){
  const g=newGame([0],{dormV2,careers:{0:"runner"},spawnRandom:()=>.5});
  const p=g.players[0];const start={x:p.x,z:p.z};
  step(g,{0:{yaw:0,pitch:0,forward:1,right:0,run:false}},.05);
  assert(Number.isFinite(p.motionX)&&Number.isFinite(p.motionZ));
  assert(Math.abs(p.motionX-(p.x-start.x)/.05)<1e-7);
  assert(Math.abs(p.motionZ-(p.z-start.z)/.05)<1e-7);
  step(g,{},.05);
  assert.equal(p.motionX,0);assert.equal(p.motionZ,0);assert.equal(p.motion,0);
 }
});

test("rescue pose lowers the body, reaches with the free hand and releases when assistance stops",()=>{
 for(const job of jobs){
  const root=makeHuman(mats,job),r=root.userData.rig;
  const p={job,motion:0,yaw:0,pitch:0};
  poseHuman(root,visualHuman(p),0,0);
  const height=r.pelvis.position.y,arm=r.limbs[1].upper.rotation.x;
  p.rescuing="1";poseHuman(root,visualHuman(p),0,.25);
  assert(r.pelvis.position.y<height-.2,job);
  assert(r.limbs[1].upper.rotation.x<arm-.3,job);
  root.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(root,true);
  assert(box.min.y>-.15&&box.max.y<2.2,job);
  delete p.rescuing;poseHuman(root,visualHuman(p),0,0);
  assert(Math.abs(r.pelvis.position.y-height)<.02,job);
 }
});
