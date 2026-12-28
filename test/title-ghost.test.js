import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {chooseTitleGhost,titleGhostPortrait,titleCameraYaw,TITLE_GHOSTS} from "../src/title-ghost.js";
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

function portrait(type){
  const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
  const root=makeGhostModel(mats,type),r=root.userData.rig,p=titleGhostPortrait(type);
  root.position.set(p.x,0,p.z);
  root.rotation.y=p.yaw;
  const state={...p,modelYaw:p.yaw,type,active:true,portrait:true,moving:0};
  const frame=t=>{
    poseGhost(root,state,.05,t);
    root.updateMatrixWorld(true);
  };
  frame(0);
  return {root,r,p,frame};
}

test("title pose uses the original rigs and cannot replace the explicitly selected hunter",()=>{
  for(const type of TITLE_GHOSTS){
    const {r}=portrait(type);
    assert.equal(r.type,type);
    if(type==="blackout")assert.equal(r.legs.length,0);
    const selected=type==="warden"?"doll":"warden";
    assert.equal(newGame([0],{ghostType:selected}).ghost.type,selected);
  }
});

test("the nurse keeps her original framing, head tilt and syringe grip",()=>{
  const {p,r}=portrait("doll");
  assert.deepEqual(p,{x:.39,z:-1.22,yaw:1.91,cameraY:1.05,lookYaw:-1.18,lookPitch:.22});
  const angles=bone=>bone.rotation.toArray().slice(0,3);
  assert.deepEqual(angles(r.spine),[.045,-.18,-.035]);
  assert.deepEqual(angles(r.neck),[.0876,-.3894,-.051]);
  assert.deepEqual(angles(r.head),[.1684,-.7906,-.13]);
  assert.deepEqual(angles(r.arms[0].wrist),[.385,-.25,.61]);
  assert.deepEqual(angles(r.arms[1].shoulder),[.085,.05,.261]);
});

test("each hunter shows their back on the same mark and looks over the shoulder without tipping the face",()=>{
  const mark=titleGhostPortrait("doll");
  for(const type of TITLE_GHOSTS){
    const {root,r,p,frame}=portrait(type);
    const first=r.head.getWorldQuaternion(new T.Quaternion());
    let maxAngle=0;
    for(let i=1;i<=88;i++){
      frame(i*.05);
      assert.deepEqual(root.position.toArray(),[mark.x,0,mark.z]);
      assert.deepEqual(root.scale.toArray(),[1,1,1]);
      assert(r.spine.getWorldDirection(new T.Vector3()).z<-.1,type+" back");
      assert(r.head.getWorldDirection(new T.Vector3()).z>.82,type+" gaze");
      const head=r.head.getWorldQuaternion(new T.Quaternion());
      if(type!=="doll"){
        const roll=new T.Euler().setFromQuaternion(head,"YXZ").z;
        assert(Math.abs(roll)<.1,type+" level eyes");
      }
      maxAngle=Math.max(maxAngle,head.angleTo(first));
    }
    assert(maxAngle>.008&&maxAngle<.13,type+" restrained idle");
    const bounds=new T.Box3().setFromObject(r.head,true);
    for(const aspect of [16/9,4/3,760/428,390/844]){
      const camera=new T.PerspectiveCamera(70,aspect,.045,52);
      camera.position.set(.16,p.cameraY,1.09);
      camera.rotation.set(-.012,titleCameraYaw(aspect),0,"YXZ");
      camera.updateMatrixWorld(true);
      const head=bounds.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      assert(head.max.x<1&&head.min.x>(aspect>=1?0:-1)&&head.max.y<1&&head.min.y>-1,type+" head in frame");
    }
  }
});

test("each hunter has a distinct gesture with the original hand and prop sockets",()=>{
  const local=(r,joint)=>r.spine.worldToLocal(joint.getWorldPosition(new T.Vector3()));
  const {r:warden}=portrait("warden");
  for(const a of warden.arms)assert(local(warden,a.wrist).z<-.18,"both hands behind the waist");
  assert(warden.keys.getWorldPosition(new T.Vector3()).y<warden.chain.getWorldPosition(new T.Vector3()).y);
  const {r:osman}=portrait("osman");
  assert(local(osman,osman.slide).y>.2&&local(osman,osman.slide).z>.24,"card held up");
  const {r:puppet,frame:tick}=portrait("cursedDoll");
  const hand=puppet.arms[0].wrist.rotation.x;
  tick(1);
  assert(Math.abs(puppet.arms[0].wrist.rotation.x-hand)>.2,"clockwork wrist");
  assert(local(puppet,puppet.weapon).z>.15,"fork in front");
  const {r:nox,frame:drift}=portrait("blackout");
  const claw=nox.arms[0].fingers.rotation.x;
  drift(2.5);
  assert(Math.abs(nox.arms[0].fingers.rotation.x-claw)>.35,"opening claw");
  const {r}=portrait("shadow");
  assert(local(r,r.arms[0].fingers).distanceTo(new T.Vector3(-.11,.4,.15))<.045,"lapel grip");
  assert(local(r,r.arms[1].wrist).y<0,"trailing arm");
});

test("Vesper keeps his upright form and gameplay head clamp after leaving the menu",()=>{
  const {root,r,p}=portrait("shadow");
  assert(r.motion.visible&&!r.shadow.visible);
  poseGhost(root,{active:true,type:"shadow",moving:0,modelYaw:p.yaw,lookYaw:-1.37},0,0);
  assert(r.head.rotation.y>-.95);
});
