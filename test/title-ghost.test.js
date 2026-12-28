import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {chooseTitleGhost,titleGhostPortrait,titleGhostScale,titleCameraYaw,TITLE_GHOSTS} from "../src/title-ghost.js";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {ghosts} from "../src/abilities.js";
import {newGame} from "../src/game.js";

test("one independent title draw equally weights every centrally registered hunter, including Vesper",()=>{
  const types=Object.keys(ghosts),words=0x100000000;
  assert.deepEqual(TITLE_GHOSTS,types);
  assert(types.includes("shadow"));
  for(const [i,type] of types.entries()){
    const first=Math.ceil(i*words/types.length),last=Math.ceil((i+1)*words/types.length)-1;
    for(const n of [first,last]){
      let calls=0;
      assert.equal(chooseTitleGhost(()=>{calls++;return n;}),type);
      assert.equal(calls,1);
    }
    assert(Math.abs((last-first+1)/words-1/types.length)<1/words);
  }
  assert.equal(chooseTitleGhost(()=>0),chooseTitleGhost(()=>0));
});
test("new registry member automatically changes all probabilities and has safe framing fallback",()=>{
 const original=Object.keys(ghosts).length;
 ghosts.futureTest={name:"future"};
 try{
  const words=0x100000000;
  assert.equal(chooseTitleGhost(()=>Math.ceil(original*words/(original+1))),"futureTest");
  assert.equal(chooseTitleGhost(()=>words-1),"futureTest");
  assert.deepEqual(titleGhostPortrait("futureTest"),titleGhostPortrait("warden"));
 }finally{delete ghosts.futureTest;}
});

test("title pose uses the original rigs and cannot replace the explicitly selected hunter",()=>{
  const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
  for(const type of TITLE_GHOSTS){
    const root=makeGhostModel(mats,type),r=root.userData.rig,portrait=titleGhostPortrait(type);
    root.position.set(portrait.x,0,portrait.z);root.rotation.y=portrait.yaw;
    for(let i=0;i<20;i++)poseGhost(root,{active:true,portrait:true,type,moving:0,
      modelYaw:portrait.yaw,lookYaw:portrait.lookYaw,lookPitch:portrait.lookPitch},1/60,i/60);
    assert.equal(r.type,type);
    assert(r.head.rotation.y<-.45,"face turns towards camera in the original side pose");
    if(type==="blackout")assert.equal(r.legs.length,0);
    const selected=type==="warden"?"doll":"warden";
    assert.equal(newGame([0],{ghostType:selected}).ghost.type,selected);
  }
});

test("Vesper title uses upright normal rig, turns toward the camera, and stays framed at supported aspect ratios",()=>{
 const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()},root=makeGhostModel(mats,"shadow"),r=root.userData.rig,p=titleGhostPortrait("shadow");
 root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;root.scale.setScalar(titleGhostScale("shadow"));
 for(let i=0;i<30;i++)poseGhost(root,{active:true,portrait:true,moving:0,type:"shadow",modelYaw:p.yaw,lookYaw:p.lookYaw,lookPitch:p.lookPitch},1/60,i/60);
 root.updateMatrixWorld(true);
 assert(r.motion.visible&&!r.shadow.visible);assert(r.head.rotation.y<-.9);
 for(const aspect of [16/9,4/3,760/428,390/844]){
  const camera=new T.PerspectiveCamera(70,aspect,.045,52);
  camera.position.set(.16,p.cameraY,1.09);camera.rotation.set(-.012,titleCameraYaw(aspect),0,"YXZ");camera.updateMatrixWorld(true);
  const face=r.head.getWorldPosition(new T.Vector3()).project(camera);
  assert(face.x>-1&&face.x<1&&face.y>-1&&face.y<1,JSON.stringify({aspect,face}));
  const bounds=new T.Box3().setFromObject(r.head);
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
    const q=new T.Vector3(x,y,z).project(camera);assert(Math.abs(q.x)<1&&Math.abs(q.y)<1,JSON.stringify({aspect,q}));
  }
 }
 // Gameplay head clamp and floor form unchanged outside portrait mode.
 poseGhost(root,{active:true,type:"shadow",moving:0,modelYaw:p.yaw,lookYaw:-1.37},0,0);
 assert(r.head.rotation.y>-.95);
});

test("the nurse keeps her title pose and all hunters share her mark, gaze and relaxed arms",()=>{
 const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
 const portrait=titleGhostPortrait("doll");
 assert.deepEqual(portrait,{x:.39,z:-1.22,yaw:1.91,cameraY:1.05,lookYaw:-1.18,lookPitch:.22});
 assert.equal(titleGhostScale("doll"),1);
 const state={...portrait,modelYaw:portrait.yaw,active:true,portrait:true,moving:0};
 const nurse=makeGhostModel(mats,"doll"),ref=nurse.userData.rig;
 nurse.rotation.y=portrait.yaw;
 poseGhost(nurse,state,0,0);
 const face=ref.head.getWorldDirection(new T.Vector3());
 for(const type of TITLE_GHOSTS){
  const root=makeGhostModel(mats,type),r=root.userData.rig,group=new T.Group();
  assert.deepEqual(titleGhostPortrait(type),portrait);
  group.add(root);group.position.set(portrait.x,0,portrait.z);
  group.rotation.y=portrait.yaw;group.scale.setScalar(titleGhostScale(type));
  let first,maxAngle=0;
  for(let i=0;i<=54;i++){
   poseGhost(root,state,.05,i*.05);
   group.updateMatrixWorld(true);
   const gaze=r.head.getWorldDirection(new T.Vector3());
   assert(gaze.angleTo(face)<.11,type+" gaze");
   const head=r.head.getWorldQuaternion(new T.Quaternion());
   first??=head;
   maxAngle=Math.max(maxAngle,head.angleTo(first));
   for(const [index,arm] of r.arms.entries()){
    const match=ref.arms[index];
    assert(arm.shoulder.quaternion.angleTo(match.shoulder.quaternion)<.05,type+" shoulder");
    assert(arm.elbow.quaternion.angleTo(match.elbow.quaternion)<.035,type+" elbow");
   }
   assert.equal(root.position.length(),0);
   assert.deepEqual(root.scale.toArray(),[1,1,1]);
  }
  assert(maxAngle>.008&&maxAngle<.13,type+" restrained idle");
  for(const aspect of [16/9,4/3,390/844]){
   const camera=new T.PerspectiveCamera(70,aspect,.045,52);
   camera.position.set(.16,portrait.cameraY,1.09);
   camera.rotation.set(-.012,titleCameraYaw(aspect),0,"YXZ");
   camera.updateMatrixWorld(true);
   const head=new T.Box3().setFromObject(r.head).applyMatrix4(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   assert(head.max.x<1&&head.min.x>(aspect>=1?0:-1)&&head.max.y<1&&head.min.y>-1,type+" head in frame");
  }
 }
});
