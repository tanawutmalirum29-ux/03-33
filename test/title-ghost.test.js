import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {chooseTitleGhost,titleGhostPortrait,TITLE_GHOSTS} from "../src/title-ghost.js";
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
 root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;
 for(let i=0;i<30;i++)poseGhost(root,{active:true,portrait:true,moving:0,type:"shadow",modelYaw:p.yaw,lookYaw:p.lookYaw,lookPitch:p.lookPitch},1/60,i/60);
 root.updateMatrixWorld(true);
 assert(r.motion.visible&&!r.shadow.visible);assert(r.head.rotation.y<-.9);
 for(const aspect of [16/9,4/3,760/428,390/844]){
  const camera=new T.PerspectiveCamera(70,aspect,.045,52);
  camera.position.set(.16,p.cameraY,1.09);camera.rotation.set(-.012,Math.min(.39,aspect*(aspect<1?.463:.23)),0,"YXZ");camera.updateMatrixWorld(true);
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
